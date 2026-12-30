import { isAndroid, isIOS, isNative } from '../platform'
import { NETA_PRO_ENTITLEMENT } from './policy'
import type { BillingPackage, BillingPackageKind, EntitlementSnapshot } from './types'

type PurchasesModule = typeof import('@revenuecat/purchases-capacitor')
type CustomerInfo = import('@revenuecat/purchases-capacitor').CustomerInfo
type PurchasesPackage = import('@revenuecat/purchases-capacitor').PurchasesPackage
type PurchasesOffering = import('@revenuecat/purchases-capacitor').PurchasesOffering

let modulePromise: Promise<PurchasesModule> | null = null
let configured = false

export function isBillingNativeSupported(): boolean {
  return isNative() && (isIOS() || isAndroid())
}

function readPublicApiKey(): string | null {
  const key = isIOS()
    ? import.meta.env.VITE_REVENUECAT_IOS_API_KEY?.trim()
    : isAndroid()
      ? import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY?.trim()
      : ''
  if (!key) return null
  // Defense in depth: never configure client SDK with a secret REST API key.
  if (/^sk_/i.test(key)) return null
  return key
}

export function hasConfiguredBillingKey(): boolean {
  return isBillingNativeSupported() && Boolean(readPublicApiKey())
}

async function loadPurchases(): Promise<PurchasesModule | null> {
  if (!isBillingNativeSupported()) return null
  if (!modulePromise) {
    modulePromise = import('@revenuecat/purchases-capacitor')
  }
  return modulePromise
}

export function mapCustomerInfoToEntitlement(
  info: CustomerInfo | null | undefined,
  nowMs = Date.now(),
): EntitlementSnapshot | null {
  if (!info) return null
  const verificationFailed = info.entitlements?.verification === 'FAILED'
  const entry = info.entitlements?.active?.[NETA_PRO_ENTITLEMENT]
  if (verificationFailed) {
    return {
      tier: 'free',
      active: false,
      entitlementId: NETA_PRO_ENTITLEMENT,
      expiresAtMs: null,
      isLifetime: false,
      grandfathered: false,
      syncedAtMs: nowMs,
      source: 'revenuecat_sdk',
      verificationFailed: true,
    }
  }
  if (!entry || !entry.isActive) {
    return {
      tier: 'free',
      active: false,
      entitlementId: NETA_PRO_ENTITLEMENT,
      expiresAtMs: null,
      isLifetime: false,
      grandfathered: false,
      syncedAtMs: nowMs,
      source: 'revenuecat_sdk',
    }
  }
  const expiresAtMs =
    typeof entry.expirationDateMillis === 'number' && Number.isFinite(entry.expirationDateMillis)
      ? entry.expirationDateMillis
      : entry.expirationDate
        ? Date.parse(entry.expirationDate)
        : null
  const validExpiry = typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) ? expiresAtMs : null
  const active = validExpiry === null || validExpiry > nowMs
  return {
    tier: active ? 'pro' : 'free',
    active,
    entitlementId: NETA_PRO_ENTITLEMENT,
    expiresAtMs: active ? validExpiry : null,
    isLifetime: active && validExpiry === null,
    grandfathered: false,
    syncedAtMs: nowMs,
    source: 'revenuecat_sdk',
  }
}

export function classifyPackageKind(pkg: Pick<PurchasesPackage, 'identifier' | 'packageType'>): BillingPackageKind | null {
  const id = String(pkg.identifier ?? '').toLowerCase()
  const type = String(pkg.packageType ?? '').toUpperCase()
  if (type === 'LIFETIME' || id === '$rc_lifetime' || id.includes('lifetime') || id.includes('founder')) return null
  if (type === 'ANNUAL' || id === '$rc_annual' || id.includes('annual') || id.includes('yearly')) return 'annual'
  if (type === 'SIX_MONTH' || id === '$rc_six_month' || id.includes('semiannual') || id.includes('six_month') || id.includes('6_month')) return 'semiannual'
  if (type === 'THREE_MONTH' || id === '$rc_three_month' || id.includes('quarterly') || id.includes('three_month') || id.includes('3_month')) return 'quarterly'
  if (type === 'MONTHLY' || id === '$rc_monthly' || id.includes('monthly')) return 'monthly'
  return null
}

function durationMonthsFor(kind: BillingPackageKind): number {
  if (kind === 'annual') return 12
  if (kind === 'semiannual') return 6
  if (kind === 'quarterly') return 3
  return 1
}

function packageTitle(kind: BillingPackageKind): string {
  if (kind === 'annual') return 'Yıllık Pro'
  if (kind === 'semiannual') return '6 Aylık Pro'
  if (kind === 'quarterly') return '3 Aylık Pro'
  return 'Aylık Pro'
}

function formatMonthlyEquivalent(price: number, months: number, currencyCode: string): string | null {
  if (!Number.isFinite(price) || price <= 0 || months <= 1) return null
  const perMonth = price / months
  try {
    const formatted = new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: currencyCode || 'TRY',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(perMonth)
    return `${formatted}/ay`
  } catch {
    return `${perMonth.toFixed(2)} ${currencyCode || 'TRY'}/ay`
  }
}

function extractTrialLabel(pkg: PurchasesPackage): string | null {
  const intro = pkg.product?.introPrice
  if (!intro || intro.price !== 0) return null
  const units = intro.periodNumberOfUnits
  const unit = String(intro.periodUnit ?? '').toUpperCase()
  if (!Number.isFinite(units) || units <= 0) return null
  if (unit === 'DAY') return `${units} gün ücretsiz deneme`
  if (unit === 'WEEK') return `${units * 7} gün ücretsiz deneme`
  if (unit === 'MONTH') return `${units} ay ücretsiz deneme`
  return null
}

export function mapOfferingPackages(offering: PurchasesOffering | null | undefined): BillingPackage[] {
  const available = offering?.availablePackages ?? []
  const mapped: BillingPackage[] = []
  let monthlyPrice: number | null = null

  for (const pkg of available) {
    const kind = classifyPackageKind(pkg)
    if (!kind) continue
    const durationMonths = durationMonthsFor(kind)
    const price = Number(pkg.product?.price ?? 0)
    const currencyCode = pkg.product?.currencyCode ?? 'TRY'
    if (kind === 'monthly' && price > 0) monthlyPrice = price
    mapped.push({
      identifier: pkg.identifier,
      kind,
      title: packageTitle(kind),
      durationMonths,
      priceString: pkg.product?.priceString ?? '',
      price,
      currencyCode,
      monthlyEquivalentString: formatMonthlyEquivalent(price, durationMonths, currencyCode),
      freeTrialLabel: extractTrialLabel(pkg),
      savingsPercent: null,
      raw: pkg,
    })
  }

  // Dynamically compute multi-month savings strictly from store numeric prices.
  if (monthlyPrice && monthlyPrice > 0) {
    for (const item of mapped) {
      if (item.durationMonths > 1 && item.price > 0) {
        const baseline = monthlyPrice * item.durationMonths
        if (item.price < baseline) {
          const pct = Math.round(((baseline - item.price) / baseline) * 100)
          if (pct > 0) item.savingsPercent = pct
        }
      }
    }
  }

  const order: Record<BillingPackageKind, number> = { annual: 0, semiannual: 1, quarterly: 2, monthly: 3 }
  return mapped.sort((a, b) => order[a.kind] - order[b.kind])
}

export async function configureRevenueCat(): Promise<boolean> {
  if (configured) return true
  const apiKey = readPublicApiKey()
  if (!apiKey) return false
  const mod = await loadPurchases()
  if (!mod) return false
  try {
    await mod.Purchases.configure({
      apiKey,
      entitlementVerificationMode: mod.ENTITLEMENT_VERIFICATION_MODE.INFORMATIONAL,
    })
    configured = true
    return true
  } catch {
    return false
  }
}

export async function logInRevenueCat(uid: string): Promise<EntitlementSnapshot | null> {
  if (!(await configureRevenueCat())) return null
  const mod = await loadPurchases()
  if (!mod) return null
  try {
    const result = await mod.Purchases.logIn({ appUserID: uid })
    return mapCustomerInfoToEntitlement(result.customerInfo)
  } catch {
    return null
  }
}

export async function logOutRevenueCat(): Promise<void> {
  if (!configured) return
  const mod = await loadPurchases()
  if (!mod) return
  try {
    const { isAnonymous } = await mod.Purchases.isAnonymous()
    if (!isAnonymous) {
      await mod.Purchases.logOut()
    }
  } catch { /* Safe no-op on already-anonymous or offline sign-out. */ }
}

export async function restoreRevenueCatPurchases(): Promise<EntitlementSnapshot | null> {
  if (!(await configureRevenueCat())) return null
  const mod = await loadPurchases()
  if (!mod) return null
  const result = await mod.Purchases.restorePurchases()
  return mapCustomerInfoToEntitlement(result.customerInfo)
}

export async function getRevenueCatOfferings(
  offeringId: string,
): Promise<BillingPackage[]> {
  if (!(await configureRevenueCat())) return []
  const mod = await loadPurchases()
  if (!mod) return []
  try {
    const offerings = await mod.Purchases.getOfferings()
    const target =
      (offeringId && offerings.all?.[offeringId]) ||
      offerings.current ||
      null
    return mapOfferingPackages(target)
  } catch {
    return []
  }
}

export async function purchaseRevenueCatPackage(pkg: BillingPackage): Promise<{
  cancelled: boolean
  entitlement: EntitlementSnapshot | null
}> {
  if (!(await configureRevenueCat()) || !pkg.raw) {
    throw new Error('Billing SDK is not configured on this platform.')
  }
  const mod = await loadPurchases()
  if (!mod) throw new Error('Billing SDK unavailable.')
  try {
    const result = await mod.Purchases.purchasePackage({ aPackage: pkg.raw as PurchasesPackage })
    return {
      cancelled: false,
      entitlement: mapCustomerInfoToEntitlement(result.customerInfo),
    }
  } catch (error) {
    const code = (error as { code?: string | number; userCancelled?: boolean })
    if (code?.userCancelled || String(code?.code ?? '') === '1' || String(code?.code ?? '') === 'PURCHASE_CANCELLED_ERROR') {
      return { cancelled: true, entitlement: null }
    }
    throw error
  }
}

export async function subscribeRevenueCatUpdates(
  listener: (entitlement: EntitlementSnapshot | null) => void,
): Promise<() => void> {
  if (!(await configureRevenueCat())) return () => {}
  const mod = await loadPurchases()
  if (!mod) return () => {}
  try {
    const callbackId = await mod.Purchases.addCustomerInfoUpdateListener((info) => {
      listener(mapCustomerInfoToEntitlement(info))
    })
    return () => {
      void mod.Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: callbackId }).catch(() => {})
    }
  } catch {
    return () => {}
  }
}

export function getManageSubscriptionUrl(): string {
  if (isIOS()) return 'https://apps.apple.com/account/subscriptions'
  if (isAndroid()) return 'https://play.google.com/store/account/subscriptions?package=com.faraday.followfinance'
  return 'https://apps.apple.com/account/subscriptions'
}
