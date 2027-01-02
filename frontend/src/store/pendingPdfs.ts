import { dbDelete, dbGet, dbSet } from './db'

/**
 * Local-only IndexedDB queue of raw PDFs that failed parsing and are waiting
 * for a declarative parser rule update. Raw statement bytes NEVER leave the
 * user's device; only their PII-masked structural skeleton is optionally sent.
 */

const KEY_PREFIX = 'pending-pdfs:'
export const MAX_PENDING_PDFS = 5
export const PENDING_PDF_TTL_MS = 7 * 24 * 60 * 60 * 1000

export interface PendingPdfRecord {
  /** SHA-256 hex digest of the raw file (matches the support request reportId). */
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  bytes: ArrayBuffer
  bankHint: string
  reason: string
  /** Live parser rules version active when the parse failed. */
  rulesVersionAtFailure: number
  createdAtMs: number
}

function keyFor(uid: string): string {
  return `${KEY_PREFIX}${uid}`
}

function isValidRecord(item: unknown, now: number): item is PendingPdfRecord {
  if (!item || typeof item !== 'object') return false
  const rec = item as Partial<PendingPdfRecord>
  return (
    typeof rec.id === 'string' &&
    /^[0-9a-f]{64}$/.test(rec.id) &&
    typeof rec.fileName === 'string' &&
    rec.fileName.length > 0 &&
    typeof rec.mimeType === 'string' &&
    typeof rec.sizeBytes === 'number' &&
    rec.sizeBytes > 0 &&
    rec.bytes instanceof ArrayBuffer &&
    rec.bytes.byteLength === rec.sizeBytes &&
    typeof rec.rulesVersionAtFailure === 'number' &&
    typeof rec.createdAtMs === 'number' &&
    now - rec.createdAtMs <= PENDING_PDF_TTL_MS
  )
}

export async function listPendingPdfs(uid: string, now = Date.now()): Promise<PendingPdfRecord[]> {
  if (!uid) return []
  const raw = await dbGet<unknown>(keyFor(uid))
  if (!Array.isArray(raw)) return []
  const valid = raw.filter((item): item is PendingPdfRecord => isValidRecord(item, now))
  if (valid.length !== raw.length) {
    if (valid.length) await dbSet(keyFor(uid), valid)
    else await dbDelete(keyFor(uid))
  }
  return valid
}

export async function savePendingPdf(
  uid: string,
  entry: Omit<PendingPdfRecord, 'createdAtMs'> & { createdAtMs?: number },
  now = Date.now(),
): Promise<PendingPdfRecord> {
  const existing = (await listPendingPdfs(uid, now)).filter((item) => item.id !== entry.id)
  const record: PendingPdfRecord = {
    ...entry,
    createdAtMs: entry.createdAtMs ?? now,
  }
  const next = [...existing, record].slice(-MAX_PENDING_PDFS)
  await dbSet(keyFor(uid), next)
  return record
}

export async function removePendingPdf(uid: string, id: string): Promise<void> {
  if (!uid || !id) return
  const remaining = (await listPendingPdfs(uid)).filter((item) => item.id !== id)
  if (remaining.length) await dbSet(keyFor(uid), remaining)
  else await dbDelete(keyFor(uid))
}

export async function clearPendingPdfs(uid: string): Promise<void> {
  if (!uid) return
  await dbDelete(keyFor(uid))
}

export function pendingPdfToFile(record: PendingPdfRecord): File {
  return new File([record.bytes], record.fileName, {
    type: record.mimeType || 'application/pdf',
    lastModified: record.createdAtMs,
  })
}
