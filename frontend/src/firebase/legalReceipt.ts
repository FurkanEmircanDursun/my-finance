import { doc, getDoc, getDocFromCache, runTransaction, serverTimestamp } from 'firebase/firestore'
import { ensureAppCheckReady } from './config'
import { getFirebaseDb } from './db'

// This version identifies the actual terms and notices presented together.
// Keep it in sync with the permitted legalReceipts document in firestore.rules.
export const LEGAL_DOCUMENT_VERSION = '2026-11-28'

function receiptRef(uid: string) {
  return doc(getFirebaseDb(), 'users', uid, 'legalReceipts', LEGAL_DOCUMENT_VERSION)
}

export async function hasLegalReceipt(uid: string): Promise<boolean> {
  const ref = receiptRef(uid)
  const cached = await getDocFromCache(ref).catch(() => null)
  if (cached?.exists() && !cached.metadata.hasPendingWrites) return true
  await ensureAppCheckReady()
  const receipt = await getDoc(ref)
  return receipt.exists() && !receipt.metadata.hasPendingWrites
}

export async function recordLegalReceipt(uid: string): Promise<void> {
  await ensureAppCheckReady()
  const ref = receiptRef(uid)
  await runTransaction(getFirebaseDb(), async transaction => {
    if ((await transaction.get(ref)).exists()) return
    transaction.set(ref, {
      noticeAcknowledged: true,
      termsAccepted: true,
      recordedAt: serverTimestamp(),
    })
  })
}
