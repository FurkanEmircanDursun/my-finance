import {
  clearIndexedDbPersistence, connectFirestoreEmulator, initializeFirestore, memoryLocalCache, terminate,
  persistentLocalCache, persistentSingleTabManager, waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'
import { getFirebaseApp } from './config'
import { UserFacingError } from '../core/errors'
import { isNative } from '../platform'
import { clearAllLocalBucketRevs } from '../sync/buckets'

let dbInstance: Firestore | null = null
let persistOnDevice = false
const cacheOwnerKey = 'mizan:firestore-cache-owner'

/** Whether the active Firestore instance uses persistent on-device cache (Android & iOS). */
export function hasPersistentCache(): boolean {
  return persistOnDevice
}

/**
 * Called after Auth resolves and before any reads for that account.
 * Enables UID-isolated persistent IndexedDB cache on native apps (Android & iOS),
 * while keeping Web on session-scoped memory cache to protect shared browsers.
 */
export async function prepareFirebaseDeviceCache(uid: string | null): Promise<void> {
  if (!isNative()) return
  let owner: string | null
  try { owner = localStorage.getItem(cacheOwnerKey) } catch { return }
  if (owner && owner !== uid) await clearFirebaseDeviceCache()
  if (!uid || typeof indexedDB === 'undefined') return
  try {
    localStorage.setItem(cacheOwnerKey, uid)
  } catch { return }
  persistOnDevice = true
}

export function getFirebaseDb(): Firestore {
  if (dbInstance) return dbInstance

  // `undefined` fields are dropped rather than rejected: a few optional fields
  // on a transaction are `undefined` rather than absent, and Firestore refuses
  // them outright.
  const common = { ignoreUndefinedProperties: true }

  const localCache = persistOnDevice
    ? persistentLocalCache({ tabManager: persistentSingleTabManager({}) })
    : memoryLocalCache()
  dbInstance = initializeFirestore(getFirebaseApp(), { ...common, localCache })
  const address = import.meta.env.DEV ? import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR : undefined
  if (address) {
    const endpoint = new URL(address)
    connectFirestoreEmulator(dbInstance, endpoint.hostname, Number(endpoint.port))
  }
  return dbInstance
}

export async function confirmFirebaseDeviceWrites(): Promise<void> {
  if (!hasPersistentCache()) return
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      waitForPendingWrites(getFirebaseDb()),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new UserFacingError(
          'Bu cihazda eşitlenmeyi bekleyen kayıtlar var. İnternet bağlantısını kontrol edip yeniden dene.',
        )), 10_000)
      }),
    ])
  } finally {
    clearTimeout(timeout)
  }
}

/** Drops only SDK-local cached records, never a Firestore document. */
export async function clearFirebaseDeviceCache(): Promise<void> {
  const db = getFirebaseDb()
  await terminate(db)
  dbInstance = null
  persistOnDevice = false
  clearAllLocalBucketRevs()
  try { await clearIndexedDbPersistence(db) } catch {
    throw new UserFacingError('Cihaz önbelleği temizlenemedi. Diğer Mizan sekmelerini kapatıp yeniden dene; bulut verilerin korunuyor.')
  }
  if (isNative()) {
    try { localStorage.removeItem(cacheOwnerKey) } catch { /* Persistence could not be enabled without this key. */ }
  }
}
