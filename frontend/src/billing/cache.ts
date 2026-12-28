import type { EntitlementSnapshot } from './types'

export const ENTITLEMENT_CACHE_PREFIX = 'neta:entitlement-cache:v1:'
export const ENTITLEMENT_GRACE_MS = 72 * 60 * 60 * 1000

interface CachedEnvelope {
  v: 1
  uid: string
  savedAtMs: number
  snapshot: EntitlementSnapshot
  digest: string
}

function canonicalPayload(uid: string, savedAtMs: number, snapshot: EntitlementSnapshot): string {
  return JSON.stringify({
    v: 1,
    uid,
    savedAtMs,
    tier: snapshot.tier,
    active: snapshot.active,
    entitlementId: snapshot.entitlementId,
    expiresAtMs: snapshot.expiresAtMs,
    isLifetime: snapshot.isLifetime,
    grandfathered: snapshot.grandfathered,
    syncedAtMs: snapshot.syncedAtMs,
  })
}

async function computeDigest(text: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(`neta-entitlement-v1:${text}`)
    const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Deterministic fallback for restricted non-WebCrypto test runtimes only.
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b)
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

function resolveStorage(storage?: Storage): Storage | undefined {
  return storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
}

export async function saveEntitlementCache(
  uid: string,
  snapshot: EntitlementSnapshot,
  nowMs = Date.now(),
  storage?: Storage,
): Promise<void> {
  const target = resolveStorage(storage)
  if (!target || !uid) return
  const payload = canonicalPayload(uid, nowMs, snapshot)
  const digest = await computeDigest(payload)
  const envelope: CachedEnvelope = { v: 1, uid, savedAtMs: nowMs, snapshot, digest }
  try {
    target.setItem(`${ENTITLEMENT_CACHE_PREFIX}${uid}`, JSON.stringify(envelope))
  } catch { /* Restricted storage mode. */ }
}

/**
 * Reads the cached entitlement strictly within the 72h offline grace window,
 * rejecting mismatched UIDs, tampered digests, or expired subscriptions.
 */
export async function readEntitlementCache(
  uid: string,
  nowMs = Date.now(),
  storage?: Storage,
): Promise<EntitlementSnapshot | null> {
  const target = resolveStorage(storage)
  if (!target || !uid) return null
  let raw: string | null = null
  try {
    raw = target.getItem(`${ENTITLEMENT_CACHE_PREFIX}${uid}`)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const envelope = JSON.parse(raw) as CachedEnvelope
    if (envelope?.v !== 1 || envelope.uid !== uid || !envelope.snapshot) return null
    if (!Number.isFinite(envelope.savedAtMs) || nowMs < envelope.savedAtMs) return null
    if (nowMs - envelope.savedAtMs > ENTITLEMENT_GRACE_MS) return null
    const expected = await computeDigest(canonicalPayload(uid, envelope.savedAtMs, envelope.snapshot))
    if (envelope.digest !== expected) return null
    const snap = envelope.snapshot
    if (!snap.isLifetime && !snap.grandfathered && snap.expiresAtMs !== null && snap.expiresAtMs <= nowMs) {
      return null
    }
    return { ...snap, source: 'offline_cache' }
  } catch {
    return null
  }
}

export function clearEntitlementCache(uid?: string, storage?: Storage): void {
  const target = resolveStorage(storage)
  if (!target) return
  try {
    if (uid) {
      target.removeItem(`${ENTITLEMENT_CACHE_PREFIX}${uid}`)
      return
    }
    const keys: string[] = []
    for (let i = 0; i < target.length; i++) {
      const key = target.key(i)
      if (key?.startsWith(ENTITLEMENT_CACHE_PREFIX)) keys.push(key)
    }
    for (const key of keys) target.removeItem(key)
  } catch { /* Restricted storage mode. */ }
}
