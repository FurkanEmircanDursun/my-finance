import { UserFacingError } from '../core/errors'
import { ensureAppCheckReady, getFirebaseApp } from '../firebase/config'
import { clearRecordedFailedStatements } from '../firebase/failedStatements'

const FUNCTIONS_REGION = 'europe-west1'
const unavailableMessage = 'Hesap verilerini silme servisine ulaşılamadı. Biraz sonra tekrar dene.'

/**
 * Admin cleanup covers disabled legacy collections, server-only receipts,
 * and Storage objects uploaded by other devices. A client cannot safely
 * substitute only the records and files it can see.
 */
export async function wipeCloudData(
  uid: string,
  options: { deleteAccount?: boolean; nativeIdToken?: string } = {},
): Promise<void> {
  const deleteAccount = Boolean(options.deleteAccount)
  const firestoreEmulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR
  const authEmulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR
  const functionsEmulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR
  const storageEmulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_STORAGE_EMULATOR
  if ((firestoreEmulator || authEmulator || storageEmulator || functionsEmulator) &&
      !(firestoreEmulator && authEmulator && storageEmulator && functionsEmulator)) {
    throw new UserFacingError(unavailableMessage)
  }

  await ensureAppCheckReady()
  const { connectFunctionsEmulator, getFunctions, httpsCallable } = await import('firebase/functions')
  const functions = getFunctions(getFirebaseApp(), FUNCTIONS_REGION)
  if (functionsEmulator) {
    const endpoint = new URL(functionsEmulator)
    connectFunctionsEmulator(functions, endpoint.hostname, Number(endpoint.port))
  }
  const callable = httpsCallable<{ expectedUid: string; nativeIdToken?: string }, { ok?: boolean; authDeleted?: boolean }>(
    functions,
    deleteAccount ? 'deleteUserAccount' : 'wipeUserCloudData',
    { timeout: 115_000 },
  )

  try {
    const nativeIdToken = deleteAccount ? options.nativeIdToken : undefined
    const { data } = await callable({ expectedUid: uid, ...(nativeIdToken ? { nativeIdToken } : {}) })
    if (data?.ok !== true || data.authDeleted !== deleteAccount) throw new UserFacingError(unavailableMessage)
    clearRecordedFailedStatements(uid)
  } catch (error) {
    const code = (error as { code?: string })?.code
    if (code === 'functions/not-found' || code === 'functions/unimplemented') throw new UserFacingError(unavailableMessage)
    throw error
  }
}
