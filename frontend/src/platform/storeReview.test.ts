import { describe, expect, it } from 'vitest'
import type { ImportOutcome, Statement } from '../domain/types'
import {
  dismissStoreReviewPrompt,
  shouldOfferStoreReview,
  STORE_REVIEW_COOLDOWN_MS,
} from './storeReview'

function makeMemoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() { return data.size },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => Array.from(data.keys())[i] ?? null,
    removeItem: (k) => { data.delete(k) },
    setItem: (k, v) => { data.set(k, v) },
  }
}

function makeStatement(id: string, status: 'match' | 'mismatch' | 'unverified'): Statement {
  return {
    id,
    label: `Ekstre ${id}`,
    fileName: `${id}.pdf`,
    bank: 'Akbank',
    transactionCount: 4,
    skippedCount: 0,
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    dueDate: '2026-12-10',
    importedAt: 1_800_000_000_000,
    engine: 'pdf-text',
    reconciliation: {
      status,
      printedDebt: 10000,
      previousBalance: 0,
      payments: 0,
      parsedCharges: 10000,
      expectedCharges: 10000,
      delta: status === 'match' ? 0 : 100,
    },
  }
}

function makeOutcome(statement: Statement, alreadyImported = false): ImportOutcome {
  return {
    fileName: statement.fileName,
    ok: true,
    added: alreadyImported ? 0 : 4,
    duplicates: alreadyImported ? 4 : 0,
    alreadyImported,
    statement,
  }
}

describe('store review eligibility after 2nd reconciled PDF import', () => {
  const NOW = 1_800_000_000_000

  it('requires native runtime and at least 2 matched statements', () => {
    const storage = makeMemoryStorage()
    const s1 = makeStatement('s1', 'match')
    const s2 = makeStatement('s2', 'match')

    expect(shouldOfferStoreReview({ statements: [s1], latestOutcomes: [makeOutcome(s1)], native: true, nowMs: NOW, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: false, nowMs: NOW, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, nowMs: NOW, storage })).toBe(true)
  })

  it('does not trigger on duplicate re-imports or mismatched statements', () => {
    const storage = makeMemoryStorage()
    const s1 = makeStatement('s1', 'match')
    const s2 = makeStatement('s2', 'match')
    const bad = makeStatement('s3', 'mismatch')

    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2, true)], native: true, nowMs: NOW, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2, bad], latestOutcomes: [makeOutcome(bad)], native: true, nowMs: NOW, storage })).toBe(false)
  })

  it('respects 120-day cooldown and permanent dismissal', () => {
    const storage = makeMemoryStorage()
    const s1 = makeStatement('s1', 'match')
    const s2 = makeStatement('s2', 'match')

    dismissStoreReviewPrompt(false, NOW, storage)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, nowMs: NOW + 1000, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, nowMs: NOW + STORE_REVIEW_COOLDOWN_MS + 1, storage })).toBe(true)

    dismissStoreReviewPrompt(true, NOW, storage)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, nowMs: NOW + STORE_REVIEW_COOLDOWN_MS * 3, storage })).toBe(false)
  })

  it('respects remote feature_store_review_enabled kill-switch and dynamic minReconciled threshold', () => {
    const storage = makeMemoryStorage()
    const s1 = makeStatement('s1', 'match')
    const s2 = makeStatement('s2', 'match')
    const s3 = makeStatement('s3', 'match')

    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, enabled: false, nowMs: NOW, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2], latestOutcomes: [makeOutcome(s2)], native: true, enabled: true, minReconciled: 3, nowMs: NOW, storage })).toBe(false)
    expect(shouldOfferStoreReview({ statements: [s1, s2, s3], latestOutcomes: [makeOutcome(s3)], native: true, enabled: true, minReconciled: 3, nowMs: NOW, storage })).toBe(true)
  })
})
