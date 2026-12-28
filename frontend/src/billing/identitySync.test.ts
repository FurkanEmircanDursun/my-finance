import { describe, expect, it, vi } from 'vitest'
import type { AuthUser } from '../firebase/auth'
import { createBillingIdentityCoordinator } from './identitySync'
import { FREE_ENTITLEMENT } from './entitlements'
import type { EntitlementSnapshot } from './types'

const proSnapshot: EntitlementSnapshot = {
  tier: 'pro',
  active: true,
  entitlementId: 'neta_pro',
  expiresAtMs: Date.now() + 86_400_000,
  isLifetime: false,
  grandfathered: false,
  syncedAtMs: Date.now(),
  source: 'revenuecat_sdk',
}

const user = (uid: string, isAnonymous = false): AuthUser => ({
  uid,
  email: isAnonymous ? null : `${uid}@example.test`,
  displayName: null,
  photoURL: null,
  isAnonymous,
  providers: isAnonymous ? [] : ['google.com'],
})

describe('billing identity sync (auth.ts credential-already-in-use sharp edge)', () => {
  it('automatically restores purchases and syncs server when switching from anonymous to existing UID', async () => {
    const logIn = vi.fn().mockResolvedValue(FREE_ENTITLEMENT)
    const restorePurchases = vi.fn().mockResolvedValue(proSnapshot)
    const syncServerEntitlement = vi.fn().mockResolvedValue({ ...proSnapshot, source: 'revenuecat_v2' })
    const logOut = vi.fn().mockResolvedValue(undefined)
    const clearCache = vi.fn()

    const coordinator = createBillingIdentityCoordinator({
      logIn,
      logOut,
      restorePurchases,
      syncServerEntitlement,
      clearCache,
    })

    await coordinator.handleAuthChange(user('anon_uid', true))
    const result = await coordinator.handleAuthChange(user('existing_uid', false))

    expect(clearCache).toHaveBeenCalledWith('anon_uid')
    expect(logIn).toHaveBeenCalledWith('existing_uid')
    expect(restorePurchases).toHaveBeenCalledOnce()
    expect(syncServerEntitlement).toHaveBeenCalledOnce()
    expect(result.action).toBe('restored_and_synced')
    expect(result.entitlement?.active).toBe(true)
  })

  it('restores purchases when upgrading an anonymous user in place with the same UID', async () => {
    const logIn = vi.fn().mockResolvedValue(FREE_ENTITLEMENT)
    const restorePurchases = vi.fn().mockResolvedValue(proSnapshot)
    const syncServerEntitlement = vi.fn().mockResolvedValue(null)
    const coordinator = createBillingIdentityCoordinator({
      logIn,
      logOut: vi.fn().mockResolvedValue(undefined),
      restorePurchases,
      syncServerEntitlement,
      clearCache: vi.fn(),
    })

    await coordinator.handleAuthChange(user('same_uid', true))
    const result = await coordinator.handleAuthChange(user('same_uid', false))

    expect(logIn).toHaveBeenCalledWith('same_uid')
    expect(restorePurchases).toHaveBeenCalledOnce()
    expect(syncServerEntitlement).toHaveBeenCalledOnce()
    expect(result.entitlement?.active).toBe(true)
  })

  it('restores receipts if a signed-in Pro user switches to another UID without active entitlement', async () => {
    const logIn = vi.fn()
      .mockResolvedValueOnce(proSnapshot)
      .mockResolvedValueOnce(FREE_ENTITLEMENT)
    const restorePurchases = vi.fn().mockResolvedValue(proSnapshot)
    const syncServerEntitlement = vi.fn().mockResolvedValue(null)
    const coordinator = createBillingIdentityCoordinator({
      logIn,
      logOut: vi.fn().mockResolvedValue(undefined),
      restorePurchases,
      syncServerEntitlement,
      clearCache: vi.fn(),
    })

    await coordinator.handleAuthChange(user('uid_a', false))
    const switched = await coordinator.handleAuthChange(user('uid_b', false))

    expect(restorePurchases).toHaveBeenCalledOnce()
    expect(switched.action).toBe('restored_and_synced')
    expect(switched.entitlement?.active).toBe(true)
  })

  it('clears cache and logs out RevenueCat on non-anonymous sign-out', async () => {
    const logOut = vi.fn().mockResolvedValue(undefined)
    const clearCache = vi.fn()
    const coordinator = createBillingIdentityCoordinator({
      logIn: vi.fn().mockResolvedValue(proSnapshot),
      logOut,
      restorePurchases: vi.fn().mockResolvedValue(null),
      syncServerEntitlement: vi.fn().mockResolvedValue(null),
      clearCache,
    })

    await coordinator.handleAuthChange(user('uid_real', false))
    const result = await coordinator.handleAuthChange(null)

    expect(clearCache).toHaveBeenCalledWith('uid_real')
    expect(logOut).toHaveBeenCalledOnce()
    expect(result.action).toBe('signed_out')
  })
})
