import { collection, deleteDoc, doc, getDocsFromServer, writeBatch } from 'firebase/firestore'
import { storageAvailable } from '../firebase/available'
import { ensureAppCheckReady, getFirebaseApp } from '../firebase/config'
import { getFirebaseDb } from '../firebase/db'
import { clearRecordedFailedStatements, deleteAllRecordedFailedStatements } from '../firebase/failedStatements'
import { SINGLES } from './model'

const BATCH = 400
const FUNCTIONS_REGION = 'europe-west1'
const V3_USER_COLLECTIONS = ['txMonths', 'statementYears', 'pushDevices'] as const
const V3_META_DOCS = [...SINGLES, 'rules', 'syncIndex'] as const

export interface WipeCloudResult {
  /** True when the server Callable Function already deleted the Firebase Auth account. */
  authDeleted: boolean
  /** True when cleanup ran atomically on the server (covers server-only receipts and cross-device Storage). */
  atomicServerCleanup: boolean
}

function isFunctionUnavailableError(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? String((error as { code?: unknown }).code ?? '').toLowerCase() : ''
  return (
    code === 'functions/not-found' ||
    code === 'functions/unimplemented' ||
    code === 'not-found' ||
    code === 'unimplemented'
  )
}

async function tryAtomicServerCleanup(deleteAccount: boolean): Promise<WipeCloudResult | null> {
  // Never attempt a live Callable Function when using local Firestore/Auth emulators without Functions.
  if (import.meta.env.DEV && (import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR || import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)) {
    return null
  }
  try {
    await ensureAppCheckReady()
    const { getFunctions, httpsCallable } = await import('firebase/functions')
    const functions = getFunctions(getFirebaseApp(), FUNCTIONS_REGION)
    const callable = httpsCallable<Record<string, never>, { ok?: boolean; authDeleted?: boolean }>(
      functions,
      deleteAccount ? 'deleteUserAccount' : 'wipeUserCloudData',
      { timeout: 115_000 },
    )
    const response = await callable({})
    if (response.data?.ok) {
      return {
        authDeleted: Boolean(response.data.authDeleted),
        atomicServerCleanup: true,
      }
    }
    return null
  } catch (error) {
    if (isFunctionUnavailableError(error)) return null
    throw error
  }
}

/**
 * Permanently removes everything this account has in Firestore and any
 * failed-statement diagnostic bundles uploaded to Storage.
 *
 * Prefers the atomic server-side Callable Function (`europe-west1`) so server-only
 * `notificationDeliveries` and Storage objects uploaded from other devices are
 * erased cleanly in one step. Falls back to client-side deletion if the Callable
 * Function has not been deployed yet.
 */
export async function wipeCloudData(
  uid: string,
  options: { deleteAccount?: boolean } = {},
): Promise<WipeCloudResult> {
  const deleteAccount = Boolean(options.deleteAccount)
  const serverResult = await tryAtomicServerCleanup(deleteAccount)
  if (serverResult) {
    clearRecordedFailedStatements(uid)
    return serverResult
  }

  await ensureAppCheckReady()
  const db = getFirebaseDb()

  for (const name of V3_USER_COLLECTIONS) {
    const snap = await getDocsFromServer(collection(db, 'users', uid, name))
    for (let i = 0; i < snap.docs.length; i += BATCH) {
      const batch = writeBatch(db)
      for (const d of snap.docs.slice(i, i + BATCH)) batch.delete(d.ref)
      await batch.commit()
    }
  }

  await Promise.all(
    V3_META_DOCS.map((id) => deleteDoc(doc(db, 'users', uid, 'meta', id))),
  )

  if (storageAvailable) {
    await deleteAllRecordedFailedStatements(uid)
  } else {
    clearRecordedFailedStatements(uid)
  }

  return { authDeleted: false, atomicServerCleanup: false }
}
