import { registerPlugin } from '@capacitor/core'
import type { ImportOutcome, Statement } from '../domain/types'
import { isNative } from './index'

export const STORE_REVIEW_STORAGE_KEY = 'neta:store-review:v1'
export const STORE_REVIEW_MIN_RECONCILED = 2
export const STORE_REVIEW_COOLDOWN_MS = 120 * 24 * 60 * 60 * 1000 // 120 days

interface NetaStoreReviewPluginInterface {
  requestReview: () => Promise<{ requested?: boolean }>
}

const NetaStoreReview = registerPlugin<NetaStoreReviewPluginInterface>('NetaStoreReview')

export interface StoreReviewState {
  lastPromptedAtMs?: number
  dismissedPermanently?: boolean
  requestedCount?: number
}

function readState(storage?: Storage): StoreReviewState {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return {}
  try {
    const raw = target.getItem(STORE_REVIEW_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as StoreReviewState
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeState(state: StoreReviewState, storage?: Storage): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return
  try {
    target.setItem(STORE_REVIEW_STORAGE_KEY, JSON.stringify(state))
  } catch { /* Restricted storage mode. */ }
}

/**
 * Returns true when the user has just completed a zero-delta reconciled import,
 * has at least 2 matched statements in total, runs on native iOS/Android,
 * and has not been prompted within the cooldown window or dismissed permanently.
 */
export function shouldOfferStoreReview({
  statements,
  latestOutcomes,
  native = isNative(),
  enabled = true,
  minReconciled = STORE_REVIEW_MIN_RECONCILED,
  nowMs = Date.now(),
  storage,
}: {
  statements: readonly Statement[]
  latestOutcomes: readonly ImportOutcome[]
  native?: boolean
  enabled?: boolean
  minReconciled?: number
  nowMs?: number
  storage?: Storage
}): boolean {
  if (!native || !enabled) return false
  const justReconciled = latestOutcomes.some(
    (o) => o.ok && !o.alreadyImported && o.statement?.reconciliation?.status === 'match',
  )
  if (!justReconciled) return false

  const reconciledIds = new Set<string>()
  for (const s of statements) {
    if (s.reconciliation?.status === 'match') reconciledIds.add(s.id)
  }
  for (const o of latestOutcomes) {
    if (o.ok && o.statement?.reconciliation?.status === 'match') reconciledIds.add(o.statement.id)
  }
  const threshold = Number.isFinite(minReconciled) && minReconciled >= 1 ? Math.floor(minReconciled) : STORE_REVIEW_MIN_RECONCILED
  if (reconciledIds.size < threshold) return false

  const state = readState(storage)
  if (state.dismissedPermanently) return false
  if (
    typeof state.lastPromptedAtMs === 'number' &&
    Number.isFinite(state.lastPromptedAtMs) &&
    nowMs - state.lastPromptedAtMs < STORE_REVIEW_COOLDOWN_MS
  ) {
    return false
  }
  return true
}

export function dismissStoreReviewPrompt(permanent = false, nowMs = Date.now(), storage?: Storage): void {
  const prev = readState(storage)
  writeState(
    {
      ...prev,
      lastPromptedAtMs: nowMs,
      dismissedPermanently: permanent || prev.dismissedPermanently === true,
    },
    storage,
  )
}

export async function requestNativeStoreReview(nowMs = Date.now(), storage?: Storage): Promise<boolean> {
  const prev = readState(storage)
  writeState(
    {
      ...prev,
      lastPromptedAtMs: nowMs,
      requestedCount: (prev.requestedCount ?? 0) + 1,
    },
    storage,
  )
  if (!isNative()) return false
  try {
    const res = await NetaStoreReview.requestReview()
    return res?.requested === true
  } catch {
    return false
  }
}
