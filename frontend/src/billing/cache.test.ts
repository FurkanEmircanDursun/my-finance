import { describe, expect, it } from 'vitest'
import {
  clearEntitlementCache,
  ENTITLEMENT_CACHE_PREFIX,
  ENTITLEMENT_GRACE_MS,
  readEntitlementCache,
  saveEntitlementCache,
} from './cache'
import type { EntitlementSnapshot } from './types'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

const NOW = 1_800_000_000_000
const snap: EntitlementSnapshot = {
  tier: 'pro',
  active: true,
  entitlementId: 'neta_pro',
  expiresAtMs: NOW + 7 * 86_400_000,
  isLifetime: false,
  grandfathered: false,
  syncedAtMs: NOW,
  source: 'revenuecat_v2',
}

describe('offline entitlement grace cache', () => {
  it('returns cached entitlement within the 72h grace window', async () => {
    const storage = memoryStorage()
    await saveEntitlementCache('uid_1', snap, NOW, storage)
    const loaded = await readEntitlementCache('uid_1', NOW + 24 * 60 * 60 * 1000, storage)
    expect(loaded?.tier).toBe('pro')
    expect(loaded?.source).toBe('offline_cache')
  })

  it('rejects expired grace window, expired subscription, mismatched UID, and tampered payloads', async () => {
    const storage = memoryStorage()
    await saveEntitlementCache('uid_1', snap, NOW, storage)

    expect(await readEntitlementCache('uid_1', NOW + ENTITLEMENT_GRACE_MS + 1, storage)).toBeNull()
    expect(await readEntitlementCache('uid_2', NOW + 1000, storage)).toBeNull()

    // Tamper payload tier without updating digest.
    const raw = JSON.parse(storage.getItem(`${ENTITLEMENT_CACHE_PREFIX}uid_1`)!)
    raw.snapshot.isLifetime = true
    storage.setItem(`${ENTITLEMENT_CACHE_PREFIX}uid_1`, JSON.stringify(raw))
    expect(await readEntitlementCache('uid_1', NOW + 1000, storage)).toBeNull()

    // Expired non-lifetime subscription inside grace window.
    await saveEntitlementCache('uid_1', { ...snap, expiresAtMs: NOW + 500 }, NOW, storage)
    expect(await readEntitlementCache('uid_1', NOW + 1000, storage)).toBeNull()
  })

  it('clears cache for a specific UID without affecting others', async () => {
    const storage = memoryStorage()
    await saveEntitlementCache('uid_1', snap, NOW, storage)
    await saveEntitlementCache('uid_2', snap, NOW, storage)
    clearEntitlementCache('uid_1', storage)
    expect(await readEntitlementCache('uid_1', NOW + 1000, storage)).toBeNull()
    expect(await readEntitlementCache('uid_2', NOW + 1000, storage)).not.toBeNull()
  })
})
