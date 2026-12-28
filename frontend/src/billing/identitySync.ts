import type { AuthUser } from '../firebase/auth'
import type { EntitlementSnapshot } from './types'

export interface BillingIdentityDeps {
  logIn: (uid: string) => Promise<EntitlementSnapshot | null>
  logOut: () => Promise<void>
  restorePurchases: () => Promise<EntitlementSnapshot | null>
  syncServerEntitlement: () => Promise<EntitlementSnapshot | null>
  clearCache: (uid?: string) => void
}

export interface IdentitySyncResult {
  action: 'noop' | 'signed_out' | 'logged_in' | 'restored_and_synced'
  entitlement: EntitlementSnapshot | null
}

/**
 * Serializes Firebase Auth -> RevenueCat identity transitions.
 *
 * Solves the `auth/credential-already-in-use` sharp edge: when an anonymous user
 * connects an existing Google/Apple account (causing a UID switch) or when a
 * signed-in session changes UID while the previous session held active Pro, we
 * call `logIn(next.uid)`, automatically restore device store receipts if Pro is
 * missing under the new UID, and trigger the server callable sync (since RC
 * does not emit webhooks for anonymous -> identified merges).
 */
export function createBillingIdentityCoordinator(deps: BillingIdentityDeps) {
  let previousUser: AuthUser | null = null
  let previousWasPro = false
  let queue: Promise<IdentitySyncResult> = Promise.resolve({ action: 'noop', entitlement: null })

  const runTransition = async (nextUser: AuthUser | null): Promise<IdentitySyncResult> => {
    const prev = previousUser
    const prevPro = previousWasPro

    if (!nextUser) {
      if (prev) {
        deps.clearCache(prev.uid)
        if (!prev.isAnonymous) {
          await deps.logOut().catch(() => {})
        }
      }
      previousUser = null
      previousWasPro = false
      return { action: 'signed_out', entitlement: null }
    }

    if (nextUser.isAnonymous) {
      previousUser = nextUser
      return { action: 'noop', entitlement: null }
    }

    const upgradedInPlace = Boolean(prev && prev.uid === nextUser.uid && prev.isAnonymous)
    const uidSwitched = Boolean(prev && prev.uid !== nextUser.uid)
    const switchedFromAnonymous = Boolean(uidSwitched && prev?.isAnonymous)
    const unchanged = Boolean(prev && prev.uid === nextUser.uid && !prev.isAnonymous)

    if (unchanged) {
      return { action: 'noop', entitlement: null }
    }

    if (uidSwitched && prev) {
      deps.clearCache(prev.uid)
    }

    let snapshot = await deps.logIn(nextUser.uid)
    let restored = false

    const shouldRestore = !snapshot?.active && (switchedFromAnonymous || upgradedInPlace || (uidSwitched && prevPro))
    if (shouldRestore) {
      const restoredSnapshot = await deps.restorePurchases()
      if (restoredSnapshot) snapshot = restoredSnapshot
      restored = true
    }

    const serverSnapshot = await deps.syncServerEntitlement().catch(() => null)
    const effective = serverSnapshot?.active ? serverSnapshot : snapshot

    previousUser = nextUser
    previousWasPro = Boolean(effective?.active)

    return {
      action: restored ? 'restored_and_synced' : 'logged_in',
      entitlement: effective,
    }
  }

  return {
    handleAuthChange(nextUser: AuthUser | null): Promise<IdentitySyncResult> {
      const next = queue.then(() => runTransition(nextUser), () => runTransition(nextUser))
      queue = next.catch(() => ({ action: 'noop', entitlement: null }))
      return next
    },
    markActivePro(active: boolean): void {
      previousWasPro = active
    },
  }
}
