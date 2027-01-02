import { ParseError } from '../ingest/pipeline'
import { isPdfFile, MAX_STATEMENT_BYTES, StatementValidationError } from '../ingest/validation'
import { buildMaskedStatementStructure } from '../ingest/structureMask'
import { getLiveParserRules } from '../ingest/parserRules'
import { UserFacingError } from '../core/errors'
import { isAndroid, isIOS } from '../platform'
import { clearPendingPdfs, removePendingPdf, savePendingPdf } from '../store/pendingPdfs'
import type { ParseResult } from '../domain/types'

const REPORTS_KEY_PREFIX = 'neta:failed-statement-reports:'
const MAX_TEXT_STATEMENT_BYTES = 5 * 1024 * 1024
const MAX_REPORT_JSON_BYTES = 4 * 1024
const MAX_LOCAL_RECORDS = 50
const SEMVER_RE = /^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$/

export type FailedStatementExt = 'pdf' | 'csv' | 'txt'

export type FailedStorageErrorCode = 'unsupported_bank' | 'reconciliation' | 'unreadable' | 'other'

export type FailedStatementReason =
  | 'unsupported_bank'
  | 'ambiguous_bank'
  | 'unreadable_text'
  | 'unreadable_pdf'
  | 'skipped_rows'
  | 'reconciliation_mismatch'
  | 'printed_totals_mismatch'
  | 'unverified_cover'
  | 'no_rows'
  | 'unexpected_parse_error'

export interface FailedStatementDiagnosticRef {
  reportId: string
  ext: FailedStatementExt
}

export interface FailedStatementClassification {
  errorCode: FailedStorageErrorCode
  reason: FailedStatementReason
}

function reportsStorageKey(uid: string): string {
  return `${REPORTS_KEY_PREFIX}${uid}`
}

export function listRecordedFailedStatements(uid: string): FailedStatementDiagnosticRef[] {
  try {
    const raw = globalThis.localStorage?.getItem(reportsStorageKey(uid))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is FailedStatementDiagnosticRef =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.reportId === 'string' &&
            /^[0-9a-f]{64}$/.test(item.reportId) &&
            (item.ext === 'pdf' || item.ext === 'csv' || item.ext === 'txt'),
        ),
    )
  } catch {
    return []
  }
}

function saveRecordedFailedStatements(uid: string, items: readonly FailedStatementDiagnosticRef[]): void {
  try {
    const bounded = items.slice(-MAX_LOCAL_RECORDS)
    if (bounded.length) globalThis.localStorage?.setItem(reportsStorageKey(uid), JSON.stringify(bounded))
    else globalThis.localStorage?.removeItem(reportsStorageKey(uid))
  } catch {
    // Ignore restricted storage modes.
  }
}

function recordUploadedReport(uid: string, entry: FailedStatementDiagnosticRef): void {
  const existing = listRecordedFailedStatements(uid).filter((item) => item.reportId !== entry.reportId)
  existing.push(entry)
  saveRecordedFailedStatements(uid, existing)
}

function removeRecordedReport(uid: string, reportId: string): void {
  const remaining = listRecordedFailedStatements(uid).filter((item) => item.reportId !== reportId)
  saveRecordedFailedStatements(uid, remaining)
}

/**
 * Clears locally cached diagnostic report references for a UID (or all accounts
 * when `uid` is omitted) on logout, account switch, or account deletion.
 */
export function clearRecordedFailedStatements(uid?: string): void {
  try {
    const storage = globalThis.localStorage
    if (!storage) return
    if (uid) {
      storage.removeItem(reportsStorageKey(uid))
      void clearPendingPdfs(uid).catch(() => {})
    }
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      const keysToRemove: string[] = []
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i)
        if (key && key.startsWith(REPORTS_KEY_PREFIX)) keysToRemove.push(key)
      }
      for (const key of keysToRemove) storage.removeItem(key)
    }
  } catch {
    // Ignore restricted storage modes.
  }
}

/**
 * Only genuine statement parsing/format failures are eligible for diagnostic upload.
 * Non-statements (invoices/receipts), invalid/empty/oversized files, password-locked
 * PDFs, duplicate cycles, wrong-card selections, and foreign-holder notices are
 * deliberately excluded (data minimization).
 */
export function classifyFailedStatementUpload(
  error: unknown,
  parsed?: ParseResult,
  stage: 'parse' | 'post-parse' = 'parse',
): FailedStatementClassification | null {
  if (stage !== 'parse') return null

  if (error instanceof StatementValidationError) {
    switch (error.code) {
      case 'unsupported_bank':
        return { errorCode: 'unsupported_bank', reason: 'unsupported_bank' }
      case 'ambiguous_bank':
        return { errorCode: 'other', reason: 'ambiguous_bank' }
      case 'unreadable_text':
        return { errorCode: 'unreadable', reason: 'unreadable_text' }
      case 'unreadable_pdf':
        return { errorCode: 'unreadable', reason: 'unreadable_pdf' }
      default:
        return null
    }
  }

  if (error instanceof ParseError) {
    if (parsed) {
      if (parsed.bank !== 'CSV' && parsed.skipped > 0) {
        return { errorCode: 'reconciliation', reason: 'skipped_rows' }
      }
      if (parsed.reconciliation.status === 'mismatch') {
        return { errorCode: 'reconciliation', reason: 'reconciliation_mismatch' }
      }
      if (parsed.printedTotalsMismatch) {
        return { errorCode: 'reconciliation', reason: 'printed_totals_mismatch' }
      }
      if (parsed.bank !== 'CSV' && parsed.reconciliation.status === 'unverified') {
        return { errorCode: 'reconciliation', reason: 'unverified_cover' }
      }
    }
    if (/işlem satırı bulunamadı/i.test(error.message)) {
      return { errorCode: 'other', reason: 'no_rows' }
    }
    if (/okunamayan işlem/i.test(error.message)) {
      return { errorCode: 'reconciliation', reason: 'skipped_rows' }
    }
    if (/uyuşmuyor/i.test(error.message)) {
      return { errorCode: 'reconciliation', reason: 'reconciliation_mismatch' }
    }
    if (/önceki bakiyesi/i.test(error.message)) {
      return { errorCode: 'reconciliation', reason: 'unverified_cover' }
    }
    return null
  }

  if (error instanceof UserFacingError) return null
  return { errorCode: 'other', reason: 'unexpected_parse_error' }
}

function resolveFileSpec(file: File): { ext: FailedStatementExt; contentType: string; maxBytes: number } | null {
  if (isPdfFile(file)) {
    return { ext: 'pdf', contentType: 'application/pdf', maxBytes: MAX_STATEMENT_BYTES }
  }
  if (/\.csv$/i.test(file.name)) {
    return { ext: 'csv', contentType: 'text/csv', maxBytes: MAX_TEXT_STATEMENT_BYTES }
  }
  if (/\.txt$/i.test(file.name)) {
    return { ext: 'txt', contentType: 'text/plain', maxBytes: MAX_TEXT_STATEMENT_BYTES }
  }
  return null
}

function safeAppVersion(): string {
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__.trim() : ''
  return SEMVER_RE.test(version) ? version : '0.0.0'
}

function currentPlatform(): 'ios' | 'android' | 'web' {
  if (isIOS()) return 'ios'
  if (isAndroid()) return 'android'
  return 'web'
}

async function computeFileSha256(file: File): Promise<string | null> {
  if (!globalThis.crypto?.subtle || typeof file.arrayBuffer !== 'function') return null
  const bytes = await file.arrayBuffer()
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function isStorageAlreadyExistsOrDenied(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? String((error as { code?: unknown }).code ?? '') : ''
  return code === 'storage/unauthorized' || code === 'storage/object-already-exists'
}

export interface UploadFailedStatementInput {
  uid: string
  file: File
  sha256?: string
  classification: FailedStatementClassification
}

/**
 * Uploads only technical fields for an explicit per-file diagnostic report.
 * Document bytes and identity-bearing filenames never enter the request.
 */
export async function uploadFailedStatement(
  input: UploadFailedStatementInput,
): Promise<FailedStatementDiagnosticRef | null> {
  const { uid, file, classification } = input
  if (!uid || !file) return null

  const spec = resolveFileSpec(file)
  if (!spec || file.size <= 0 || file.size > spec.maxBytes) return null

  const sha256 = input.sha256 && /^[0-9a-f]{64}$/.test(input.sha256)
    ? input.sha256
    : await computeFileSha256(file)
  if (!sha256) return null

  const createdAt = new Date().toISOString()
  const appVersion = safeAppVersion()
  const customMetadata = {
    schemaVersion: '2',
    errorCode: classification.errorCode,
    reason: classification.reason,
    appVersion,
    sha256,
    createdAt,
  }

  const reportPayload = {
    schemaVersion: 2,
    consentVersion: '2026-11-28',
    reportId: sha256,
    createdAt,
    appVersion,
    platform: currentPlatform(),
    file: {
      ext: spec.ext,
      mimeType: spec.contentType,
      sizeBytes: file.size,
      sha256,
    },
    failure: {
      errorCode: classification.errorCode,
      reason: classification.reason,
    },
  }

  const reportBytes = new TextEncoder().encode(JSON.stringify(reportPayload, null, 2))
  if (reportBytes.byteLength === 0 || reportBytes.byteLength > MAX_REPORT_JSON_BYTES) return null

  try {
    const [{ ref, uploadBytes }, { getFirebaseStorage }, { ensureAppCheckReady }] = await Promise.all([
      import('firebase/storage'),
      import('./storage'),
      import('./config'),
    ])
    await ensureAppCheckReady()
    const storage = getFirebaseStorage()
    const base = `users/${uid}/failed-statements/${sha256}`
    const reportRef = ref(storage, `${base}/report.json`)

    try {
      await uploadBytes(reportRef, reportBytes, { contentType: 'application/json', customMetadata })
    } catch (error) {
      // A duplicate denial counts only for an already-recorded successful upload.
      if (!isStorageAlreadyExistsOrDenied(error) ||
          !listRecordedFailedStatements(uid).some(item => item.reportId === sha256)) return null
    }

    const entry: FailedStatementDiagnosticRef = { reportId: sha256, ext: spec.ext }
    recordUploadedReport(uid, entry)
    return entry
  } catch {
    return null
  }
}

function isObjectNotFound(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? String((error as { code?: unknown }).code ?? '') : ''
  return code === 'storage/object-not-found'
}

/** Deletes a single owner-uploaded diagnostic bundle (source file + JSON report). */
export async function deleteFailedStatementReport(
  uid: string,
  entry: FailedStatementDiagnosticRef,
): Promise<void> {
  if (!uid || !/^[0-9a-f]{64}$/.test(entry.reportId)) return
  const [{ ref, deleteObject }, { getFirebaseStorage }, { ensureAppCheckReady }] = await Promise.all([
    import('firebase/storage'),
    import('./storage'),
    import('./config'),
  ])
  await ensureAppCheckReady()
  const storage = getFirebaseStorage()
  const base = `users/${uid}/failed-statements/${entry.reportId}`

  const deletions = [
    deleteObject(ref(storage, `${base}/source.${entry.ext}`)),
    deleteObject(ref(storage, `${base}/report.json`)),
    deleteObject(ref(storage, `${base}/structure.json`)),
  ]
  const results = await Promise.allSettled(deletions)
  for (const result of results) {
    if (result.status === 'rejected' && !isObjectNotFound(result.reason)) {
      throw result.reason
    }
  }
  await removePendingPdf(uid, entry.reportId).catch(() => {})
  try {
    const [{ deleteDoc, doc }, { getFirebaseDb }] = await Promise.all([
      import('firebase/firestore'),
      import('./db'),
    ])
    await deleteDoc(doc(getFirebaseDb(), 'users', uid, 'pendingParserRequests', entry.reportId))
  } catch {
    // Request doc may not exist for legacy v2 reports.
  }
  removeRecordedReport(uid, entry.reportId)
}

export interface SubmitParserSupportInput {
  uid: string
  file: File
  sha256?: string
  classification: FailedStatementClassification
  bankHint?: string
  parsed?: ParseResult
}

const MAX_STRUCTURE_JSON_BYTES = 32 * 1024

/**
 * Privacy-first support submission:
 * 1. Keeps the raw PDF 100% on-device inside IndexedDB (`pendingPdfs`) so it can
 *    be automatically re-parsed as soon as a live parser rule update ships.
 * 2. Extracts text on-device and strips all PII/amounts into a bounded structural
 *    skeleton (`structure.json`) uploaded to Storage for AI-assisted rule updates.
 * 3. Records `users/{uid}/pendingParserRequests/{sha256}` so the backend can send
 *    a zero-PII push notification once the fix is published.
 */
export async function submitParserSupportRequest(
  input: SubmitParserSupportInput,
): Promise<FailedStatementDiagnosticRef | null> {
  const { uid, file, classification } = input
  if (!uid || !file) return null

  const spec = resolveFileSpec(file)
  if (!spec || file.size <= 0 || file.size > spec.maxBytes) return null

  const rawBuffer = await file.arrayBuffer()
  const sha256 = input.sha256 && /^[0-9a-f]{64}$/.test(input.sha256)
    ? input.sha256
    : await computeFileSha256(file)
  if (!sha256) return null

  // Extract text locally (no network OCR) and build the PII-masked structure skeleton.
  let rawText = ''
  let engine = 'unknown'
  try {
    const { extractText } = await import('../ingest/extract')
    const extracted = await extractText(file, {
      useLocalOcr: false,
      ocrEndpoint: '',
    })
    rawText = extracted.text
    engine = extracted.engine
  } catch {
    // Unreadable/encrypted text layer — still submit structural metadata with empty lines.
  }

  const structure = buildMaskedStatementStructure({
    rawText,
    engine,
    parsed: input.parsed,
  })

  const createdAt = new Date().toISOString()
  const appVersion = safeAppVersion()
  const rulesVersion = getLiveParserRules().version
  const bankHint = (input.bankHint || structure.detectedBank || 'unknown').slice(0, 60)

  const payload = {
    schemaVersion: 3,
    consentVersion: '2027-01-02',
    reportId: sha256,
    createdAt,
    appVersion,
    platform: currentPlatform(),
    rulesVersion,
    bankHint,
    file: {
      ext: spec.ext,
      mimeType: spec.contentType,
      sizeBytes: file.size,
      sha256,
    },
    failure: {
      errorCode: classification.errorCode,
      reason: classification.reason,
    },
    structure,
  }

  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload))
  if (payloadBytes.byteLength === 0 || payloadBytes.byteLength > MAX_STRUCTURE_JSON_BYTES) return null

  try {
    const [{ ref, uploadBytes }, { getFirebaseStorage }, { ensureAppCheckReady }] = await Promise.all([
      import('firebase/storage'),
      import('./storage'),
      import('./config'),
    ])
    await ensureAppCheckReady()
    const storage = getFirebaseStorage()
    const base = `users/${uid}/failed-statements/${sha256}`
    const structureRef = ref(storage, `${base}/structure.json`)
    const customMetadata = {
      schemaVersion: '3',
      errorCode: classification.errorCode,
      reason: classification.reason,
      appVersion,
      sha256,
      createdAt,
    }

    try {
      await uploadBytes(structureRef, payloadBytes, { contentType: 'application/json', customMetadata })
    } catch (error) {
      if (!isStorageAlreadyExistsOrDenied(error) ||
          !listRecordedFailedStatements(uid).some(item => item.reportId === sha256)) return null
    }

    // Queue the raw PDF locally on-device for automatic retry when rules update.
    await savePendingPdf(uid, {
      id: sha256,
      fileName: file.name,
      mimeType: file.type || spec.contentType,
      sizeBytes: rawBuffer.byteLength,
      bytes: rawBuffer,
      bankHint,
      reason: classification.reason,
      rulesVersionAtFailure: rulesVersion,
    })

    // Record the pending request in Firestore so a zero-PII push notification fires when fixed.
    try {
      const [{ doc, serverTimestamp, setDoc }, { getFirebaseDb }] = await Promise.all([
        import('firebase/firestore'),
        import('./db'),
      ])
      await setDoc(doc(getFirebaseDb(), 'users', uid, 'pendingParserRequests', sha256), {
        reportId: sha256,
        bankHint,
        reason: classification.reason,
        rulesVersion,
        status: 'pending',
        createdAt: serverTimestamp(),
      })
    } catch {
      // Even if Firestore request tracking fails offline, local retry + Storage structure succeeded.
    }

    const entry: FailedStatementDiagnosticRef = { reportId: sha256, ext: spec.ext }
    recordUploadedReport(uid, entry)
    return entry
  } catch {
    return null
  }
}
