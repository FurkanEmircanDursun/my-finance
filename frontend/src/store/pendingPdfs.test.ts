import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearPendingPdfs,
  listPendingPdfs,
  MAX_PENDING_PDFS,
  PENDING_PDF_TTL_MS,
  pendingPdfToFile,
  removePendingPdf,
  savePendingPdf,
} from './pendingPdfs'

const sha = (char: string) => char.repeat(64)
const bytesOf = (text: string) => new TextEncoder().encode(text).buffer

beforeEach(async () => {
  await clearPendingPdfs('user-a')
  await clearPendingPdfs('user-b')
})

describe('local pending PDF queue', () => {
  it('stores, lists, converts back to File, and removes queued PDFs per account', async () => {
    const payload = bytesOf('%PDF-1.7 sample')
    await savePendingPdf('user-a', {
      id: sha('1'),
      fileName: 'ekstre.pdf',
      mimeType: 'application/pdf',
      sizeBytes: payload.byteLength,
      bytes: payload,
      bankHint: 'Akbank',
      reason: 'reconciliation_mismatch',
      rulesVersionAtFailure: 0,
    })

    const listA = await listPendingPdfs('user-a')
    expect(listA).toHaveLength(1)
    expect(await listPendingPdfs('user-b')).toHaveLength(0)

    const reconstructed = pendingPdfToFile(listA[0])
    expect(reconstructed.name).toBe('ekstre.pdf')
    expect(reconstructed.size).toBe(payload.byteLength)

    await removePendingPdf('user-a', sha('1'))
    expect(await listPendingPdfs('user-a')).toHaveLength(0)
  })

  it('bounds the queue to MAX_PENDING_PDFS and evicts expired entries after 7 days', async () => {
    const baseTime = 1_700_000_000_000
    for (let i = 0; i < MAX_PENDING_PDFS + 2; i++) {
      const payload = bytesOf(`%PDF-1.7 file-${i}`)
      await savePendingPdf('user-a', {
        id: sha(String(i)),
        fileName: `f-${i}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: payload.byteLength,
        bytes: payload,
        bankHint: 'Unknown',
        reason: 'unsupported_bank',
        rulesVersionAtFailure: 1,
        createdAtMs: baseTime + i * 1000,
      }, baseTime + i * 1000)
    }

    const bounded = await listPendingPdfs('user-a', baseTime + 10_000)
    expect(bounded).toHaveLength(MAX_PENDING_PDFS)
    expect(bounded[0].id).toBe(sha('2'))

    const expired = await listPendingPdfs('user-a', baseTime + PENDING_PDF_TTL_MS + 60_000)
    expect(expired).toHaveLength(0)
  })
})
