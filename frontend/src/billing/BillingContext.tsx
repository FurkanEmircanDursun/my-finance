import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cloudAvailable } from '../firebase/available'
import { useAuthSync } from '../store/AppStore'
import type { Statement } from '../domain/types'
import { clearEntitlementCache, readEntitlementCache, saveEntitlementCache } from './cache'
import {
  canAddCard as checkCanAddCard,
  canImportStatementThisMonth as checkCanImportStatement,
  FREE_ENTITLEMENT,
  isFeatureUnlocked as checkFeatureUnlocked,
  resolveEffectiveEntitlement,
} from './entitlements'
import { createBillingIdentityCoordinator } from './identitySync'
import {
  DEFAULT_MONETIZATION_POLICY,
  fetchMonetizationPolicy,
  NETA_PRO_ENTITLEMENT,
  readCachedMonetizationPolicy,
} from './policy'
import {
  getRevenueCatOfferings,
  isBillingNativeSupported,
  logInRevenueCat,
  logOutRevenueCat,
  purchaseRevenueCatPackage,
  restoreRevenueCatPurchases,
  subscribeRevenueCatUpdates,
} from './revenuecat'
import type { BillingPackage, EntitlementSnapshot, MonetizationPolicy, ProFeatureKey } from './types'

interface BillingContextValue {
  entitlement: EntitlementSnapshot
  isPro: boolean
  policy: MonetizationPolicy
  offerings: BillingPackage[]
  offeringsLoading: boolean
  nativeBillingAvailable: boolean
  busy: boolean
  error: string | null
  purchase: (pkg: BillingPackage) => Promise<{ ok: boolean; cancelled?: boolean }>
  restore: () => Promise<{ ok: boolean; active: boolean }>
  refreshOfferings: () => Promise<void>
  clearError: () => void
  isFeatureUnlocked: (feature: ProFeatureKey) => boolean
  canAddCard: (activeCardCount: number) => boolean
  canImportStatementThisMonth: (statements: readonly Statement[], monthKey: string) => boolean
}

const BillingContext = createContext<BillingContextValue | null>(null)

async function callServerEntitlementSync(): Promise<EntitlementSnapshot | null> {
  if (!cloudAvailable) return null
  try {
    const [{ ensureAppCheckReady, getFirebaseApp }, { getFunctions, httpsCallable }] = await Promise.all([
      import('../firebase/config'),
      import('firebase/functions'),
    ])
    await ensureAppCheckReady()
    const callable = httpsCallable<undefined, { entitlement?: Partial<EntitlementSnapshot> }>(
      getFunctions(getFirebaseApp(), 'europe-west1'),
      'syncRevenueCatEntitlement',
    )
    const response = await callable()
    const raw = response.data?.entitlement
    if (!raw || typeof raw !== 'object') return null
    return {
      tier: raw.active ? 'pro' : 'free',
      active: raw.active === true,
      entitlementId: typeof raw.entitlementId === 'string' ? raw.entitlementId : NETA_PRO_ENTITLEMENT,
      expiresAtMs: typeof raw.expiresAtMs === 'number' ? raw.expiresAtMs : null,
      isLifetime: raw.isLifetime === true,
      grandfathered: raw.grandfathered === true,
      syncedAtMs: typeof raw.syncedAtMs === 'number' ? raw.syncedAtMs : Date.now(),
      source: raw.grandfathered ? 'grandfathered' : 'revenuecat_v2',
    }
  } catch {
    return null
  }
}

export function BillingProvider({ children }: { children: ReactNode }) {
  const { authUser } = useAuthSync()
  const [policy, setPolicy] = useState<MonetizationPolicy>(() => readCachedMonetizationPolicy())
  const [sdkEntitlement, setSdkEntitlement] = useState<EntitlementSnapshot | null>(null)
  const [serverEntitlement, setServerEntitlement] = useState<EntitlementSnapshot | null>(null)
  const [cachedEntitlement, setCachedEntitlement] = useState<EntitlementSnapshot | null>(null)
  const [offerings, setOfferings] = useState<BillingPackage[]>([])
  const [offeringsLoading, setOfferingsLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const nativeBillingAvailable = isBillingNativeSupported()
  const coordinatorRef = useRef<ReturnType<typeof createBillingIdentityCoordinator> | null>(null)
  if (!coordinatorRef.current) {
    coordinatorRef.current = createBillingIdentityCoordinator({
      logIn: logInRevenueCat,
      logOut: logOutRevenueCat,
      restorePurchases: restoreRevenueCatPurchases,
      syncServerEntitlement: callServerEntitlementSync,
      clearCache: (uid) => clearEntitlementCache(uid),
    })
  }

  // Load Remote Config monetization policy (non-blocking, defaults fail-safe).
  useEffect(() => {
    let active = true
    void fetchMonetizationPolicy().then((next) => {
      if (active) setPolicy(next)
    }, () => {
      if (active) setPolicy(DEFAULT_MONETIZATION_POLICY)
    })
    return () => { active = false }
  }, [])

  // Subscribe to verified RevenueCat SDK updates on native platforms.
  useEffect(() => {
    if (!nativeBillingAvailable) return
    let active = true
    let unsubscribe: (() => void) | undefined
    void subscribeRevenueCatUpdates((next) => {
      if (active) setSdkEntitlement(next)
    }).then((fn) => {
      if (active) unsubscribe = fn
      else fn()
    })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [nativeBillingAvailable])

  // Load offline grace cache & coordinate Firebase Auth -> RevenueCat identity switch.
  const uid = authUser?.uid ?? null
  useEffect(() => {
    let active = true
    setError(null)
    if (!uid) {
      setSdkEntitlement(null)
      setServerEntitlement(null)
      setCachedEntitlement(null)
      void coordinatorRef.current?.handleAuthChange(null)
      return () => { active = false }
    }

    void readEntitlementCache(uid).then((cached) => {
      if (active) setCachedEntitlement(cached)
    })

    void coordinatorRef.current?.handleAuthChange(authUser).then((result) => {
      if (!active || !result?.entitlement) return
      if (result.entitlement.source === 'revenuecat_v2' || result.entitlement.source === 'grandfathered') {
        setServerEntitlement(result.entitlement)
      } else {
        setSdkEntitlement(result.entitlement)
      }
    })

    return () => { active = false }
  }, [authUser, uid])

  // Listen to authoritative server-written Firestore users/{uid}/meta/entitlement.
  useEffect(() => {
    if (!cloudAvailable || !uid || authUser?.isAnonymous) {
      setServerEntitlement(null)
      return
    }
    let active = true
    let unsubscribe: (() => void) | undefined
    void (async () => {
      try {
        const [{ ensureAppCheckReady }, { getFirebaseDb }, { doc, onSnapshot }] = await Promise.all([
          import('../firebase/config'),
          import('../firebase/db'),
          import('firebase/firestore'),
        ])
        await ensureAppCheckReady()
        if (!active) return
        const ref = doc(getFirebaseDb(), `users/${uid}/meta/entitlement`)
        unsubscribe = onSnapshot(ref, (snap) => {
          if (!active) return
          if (!snap.exists()) {
            setServerEntitlement(null)
            return
          }
          const raw = snap.data() as Record<string, unknown>
          const grandfathered = raw.grandfathered === true
          const activeFlag = grandfathered || raw.active === true
          setServerEntitlement({
            tier: activeFlag ? 'pro' : 'free',
            active: activeFlag,
            entitlementId: typeof raw.entitlementId === 'string' ? raw.entitlementId : NETA_PRO_ENTITLEMENT,
            expiresAtMs: typeof raw.expiresAtMs === 'number' ? raw.expiresAtMs : null,
            isLifetime: raw.isLifetime === true,
            grandfathered,
            syncedAtMs: typeof raw.syncedAtMs === 'number' ? raw.syncedAtMs : Date.now(),
            source: grandfathered ? 'grandfathered' : 'revenuecat_v2',
          })
        }, () => {
          // Offline or permission edge: retain cached grace snapshot safely.
        })
      } catch { /* Non-fatal offline start. */ }
    })()
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [uid, authUser?.isAnonymous])

  const entitlement = useMemo(
    () => resolveEffectiveEntitlement({
      sdk: sdkEntitlement,
      server: serverEntitlement,
      cached: cachedEntitlement,
      policy,
    }),
    [sdkEntitlement, serverEntitlement, cachedEntitlement, policy],
  )

  useEffect(() => {
    coordinatorRef.current?.markActivePro(entitlement.active)
    if (uid && entitlement.source !== 'default' && entitlement.source !== 'offline_cache' && !entitlement.verificationFailed) {
      void saveEntitlementCache(uid, entitlement)
    }
  }, [uid, entitlement])

  const refreshOfferings = useCallback(async () => {
    if (!nativeBillingAvailable) {
      setOfferings([])
      return
    }
    setOfferingsLoading(true)
    try {
      const next = await getRevenueCatOfferings(policy.offeringId, policy.lifetimeEnabled)
      setOfferings(next)
    } finally {
      setOfferingsLoading(false)
    }
  }, [nativeBillingAvailable, policy.offeringId, policy.lifetimeEnabled])

  useEffect(() => {
    if (nativeBillingAvailable) void refreshOfferings()
  }, [nativeBillingAvailable, refreshOfferings])

  const purchase = useCallback(async (pkg: BillingPackage): Promise<{ ok: boolean; cancelled?: boolean }> => {
    setBusy(true)
    setError(null)
    try {
      const outcome = await purchaseRevenueCatPackage(pkg)
      if (outcome.cancelled) return { ok: false, cancelled: true }
      if (outcome.entitlement) setSdkEntitlement(outcome.entitlement)
      const synced = await callServerEntitlementSync()
      if (synced) setServerEntitlement(synced)
      return { ok: Boolean(outcome.entitlement?.active || synced?.active) }
    } catch {
      setError('Satın alma işlemi tamamlanamadı. Bağlantını kontrol edip yeniden dene.')
      return { ok: false }
    } finally {
      setBusy(false)
    }
  }, [])

  const restore = useCallback(async (): Promise<{ ok: boolean; active: boolean }> => {
    setBusy(true)
    setError(null)
    try {
      const restored = await restoreRevenueCatPurchases()
      if (restored) setSdkEntitlement(restored)
      const synced = await callServerEntitlementSync()
      if (synced) setServerEntitlement(synced)
      const active = Boolean(restored?.active || synced?.active)
      if (!active) {
        setError('Bu hesapla eşleşen aktif bir Neta Pro aboneliği bulunamadı.')
      }
      return { ok: true, active }
    } catch {
      setError('Satın alımlar geri yüklenemedi. Bağlantını kontrol edip yeniden dene.')
      return { ok: false, active: false }
    } finally {
      setBusy(false)
    }
  }, [])

  const value = useMemo<BillingContextValue>(() => ({
    entitlement,
    isPro: entitlement.tier === 'pro' && entitlement.active,
    policy,
    offerings,
    offeringsLoading,
    nativeBillingAvailable,
    busy,
    error,
    purchase,
    restore,
    refreshOfferings,
    clearError: () => setError(null),
    isFeatureUnlocked: (feature) => checkFeatureUnlocked(feature, entitlement, policy),
    canAddCard: (count) => checkCanAddCard(count, entitlement, policy),
    canImportStatementThisMonth: (statements, monthKey) => checkCanImportStatement(statements, monthKey, entitlement, policy),
  }), [entitlement, policy, offerings, offeringsLoading, nativeBillingAvailable, busy, error, purchase, restore, refreshOfferings])

  return (
    <BillingContext.Provider value={value}>
      {children}
    </BillingContext.Provider>
  )
}

const FALLBACK_CONTEXT: BillingContextValue = {
  entitlement: FREE_ENTITLEMENT,
  isPro: false,
  policy: DEFAULT_MONETIZATION_POLICY,
  offerings: [],
  offeringsLoading: false,
  nativeBillingAvailable: false,
  busy: false,
  error: null,
  purchase: async () => ({ ok: false }),
  restore: async () => ({ ok: false, active: false }),
  refreshOfferings: async () => {},
  clearError: () => {},
  isFeatureUnlocked: () => true,
  canAddCard: () => true,
  canImportStatementThisMonth: () => true,
}

export function useBilling(): BillingContextValue {
  return useContext(BillingContext) ?? FALLBACK_CONTEXT
}
