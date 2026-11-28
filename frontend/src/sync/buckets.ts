import { monthOf, todayKey } from '../core/date'
import type { Statement, Transaction } from '../domain/types'

/**
 * Pure bucket-mapping, sharding, syncIndex parsing and per-UID local revision
 * tracking for Mizan's v3 low-read Firestore layout:
 *
 *   users/{uid}/meta/syncIndex        { schemaVersion: 3, _u, months, statementYears, rulesRev, profileRev, prefsRev }
 *   users/{uid}/meta/profile          singleton financial profile (unchanged for Cloud Functions)
 *   users/{uid}/meta/prefs            singleton preferences (unchanged for Cloud Functions)
 *   users/{uid}/meta/rules            { _u, items: { [ruleId]: CategoryRuleWithU | Tombstone } }
 *   users/{uid}/txMonths/{YYYY-MM[#N]}      { _u, items: { [txId]: TransactionWithU | Tombstone } }
 *   users/{uid}/statementYears/{YYYY[#N]}   { _u, items: { [stmtId]: StatementWithU | Tombstone } }
 */

export const SYNC_SCHEMA_VERSION = 3
export const MAX_TX_PER_SHARD = 450
export const MAX_STATEMENTS_PER_SHARD = 120
export const MAX_SHARD_BYTES = 650_000
export const MAX_OPS_PER_DOC_WRITE = 180

const MONTH_KEY_RE = /^[0-9]{4}-(0[1-9]|1[0-2])$/
const YEAR_KEY_RE = /^[0-9]{4}$/
const BUCKET_REVS_PREFIX = 'mizan:bucket-revs:'

export interface SyncIndex {
  schemaVersion: number
  u: number
  profileRev: number
  prefsRev: number
  rulesRev: number
  months: Record<string, number>
  statementYears: Record<string, number>
}

export function emptySyncIndex(): SyncIndex {
  return {
    schemaVersion: SYNC_SCHEMA_VERSION,
    u: 0,
    profileRev: 0,
    prefsRev: 0,
    rulesRev: 0,
    months: {},
    statementYears: {},
  }
}

function safeRev(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function parseRevMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, number> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const rev = safeRev(raw)
    if (rev > 0) out[key] = rev
  }
  return out
}

export function parseSyncIndex(data: Record<string, unknown> | undefined): SyncIndex {
  if (!data) return emptySyncIndex()
  return {
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : SYNC_SCHEMA_VERSION,
    u: safeRev(data._u),
    profileRev: safeRev(data.profileRev),
    prefsRev: safeRev(data.prefsRev),
    rulesRev: safeRev(data.rulesRev),
    months: parseRevMap(data.months),
    statementYears: parseRevMap(data.statementYears),
  }
}

/** Strips an optional `#2`, `#3` overflow shard suffix from a bucket document ID. */
export function basePeriodOf(bucketId: string): string {
  const hashIndex = bucketId.indexOf('#')
  return hashIndex >= 0 ? bucketId.slice(0, hashIndex) : bucketId
}

/** Parses the 1-based shard index (`2026-11` -> 1, `2026-11#2` -> 2). */
export function shardNumberOf(bucketId: string): number {
  const hashIndex = bucketId.indexOf('#')
  if (hashIndex < 0) return 1
  const parsed = Number(bucketId.slice(hashIndex + 1))
  return Number.isInteger(parsed) && parsed >= 2 ? parsed : 1
}

export function shardBucketId(base: string, shard: number): string {
  return shard <= 1 ? base : `${base}#${shard}`
}

/** Canonical transaction month bucket: `monthOf(billedOn ?? date)`. */
export function txMonthOf(tx: Partial<Pick<Transaction, 'date' | 'billedOn'>>): string {
  const candidate = typeof tx.billedOn === 'string' && tx.billedOn.length >= 7
    ? tx.billedOn.slice(0, 7)
    : typeof tx.date === 'string' && tx.date.length >= 7
      ? tx.date.slice(0, 7)
      : ''
  return MONTH_KEY_RE.test(candidate) ? candidate : monthOf(todayKey())
}

/** Canonical statement year bucket: year of `periodEnd ?? periodStart ?? importedAt`. */
export function statementYearOf(stmt: Partial<Pick<Statement, 'periodEnd' | 'periodStart' | 'importedAt'>>): string {
  const day = typeof stmt.periodEnd === 'string' && stmt.periodEnd.length >= 4
    ? stmt.periodEnd
    : typeof stmt.periodStart === 'string' && stmt.periodStart.length >= 4
      ? stmt.periodStart
      : null
  if (day) {
    const year = day.slice(0, 4)
    if (YEAR_KEY_RE.test(year)) return year
  }
  if (typeof stmt.importedAt === 'number' && Number.isFinite(stmt.importedAt) && stmt.importedAt > 0) {
    const year = String(new Date(stmt.importedAt).getUTCFullYear())
    if (YEAR_KEY_RE.test(year)) return year
  }
  return 'unassigned'
}

/** Highest `YYYY-MM` present in `syncIndex.months`, or undefined when empty. */
export function latestMonthFromIndex(index: SyncIndex): string | undefined {
  let latest: string | undefined
  for (const bucketId of Object.keys(index.months)) {
    const base = basePeriodOf(bucketId)
    if (!MONTH_KEY_RE.test(base)) continue
    if (!latest || base > latest) latest = base
  }
  return latest
}

/** Enumerates every `YYYY-MM` month from `startMonth` through `endMonth` inclusive (capped at 24 months). */
export function monthRangeInclusive(startMonth: string, endMonth: string): string[] {
  if (!MONTH_KEY_RE.test(startMonth) || !MONTH_KEY_RE.test(endMonth)) return []
  const [from, to] = startMonth <= endMonth ? [startMonth, endMonth] : [endMonth, startMonth]
  const [sy, sm] = from.split('-').map(Number)
  const [ey, em] = to.split('-').map(Number)
  const out: string[] = []
  let y = sy
  let m = sm
  while ((y < ey || (y === ey && m <= em)) && out.length < 24) {
    out.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) { m = 1; y++ }
  }
  return out
}

/** Resolves which `txMonths` document IDs must be loaded to satisfy a requested period. */
export function txBucketIdsForPeriod(
  index: SyncIndex,
  period: string,
  statementsById: ReadonlyMap<string, Partial<Statement>>,
): string[] {
  const allBuckets = Object.keys(index.months).sort()
  if (period === 'all') return allBuckets

  if (period.startsWith('statement:')) {
    const stmtId = period.slice('statement:'.length)
    const stmt = statementsById.get(stmtId)
    if (stmt && (stmt.periodStart || stmt.periodEnd)) {
      const start = (stmt.periodStart ?? stmt.periodEnd)!.slice(0, 7)
      const end = (stmt.periodEnd ?? stmt.periodStart)!.slice(0, 7)
      const targetMonths = new Set(monthRangeInclusive(start, end))
      if (targetMonths.size > 0) {
        return allBuckets.filter((id) => targetMonths.has(basePeriodOf(id)))
      }
    }
    // Unknown statement or missing cycle dates: safely fall back to all indexed months.
    return allBuckets
  }

  return allBuckets.filter((id) => basePeriodOf(id) === period)
}

/** Rough UTF-8 JSON byte estimate used to trigger overflow sharding well below Firestore's 1 MiB ceiling. */
export function estimateJsonBytes(value: unknown): number {
  try {
    return JSON.stringify(value).length * 2
  } catch {
    return 1024
  }
}

export interface ShardStats {
  count: number
  bytes: number
}

/** Picks the best shard ID for adding a new item into `base` (e.g. `2026-11` -> `2026-11` or `2026-11#2`). */
export function chooseShardForBase(
  base: string,
  existingBuckets: Iterable<string>,
  statsByBucket: ReadonlyMap<string, ShardStats>,
  maxItems: number,
  incomingBytes: number,
): string {
  const matching = [...existingBuckets]
    .filter((id) => basePeriodOf(id) === base)
    .sort((a, b) => shardNumberOf(a) - shardNumberOf(b))

  if (matching.length === 0) return base

  const tail = matching[matching.length - 1]
  const stats = statsByBucket.get(tail)
  if (!stats || (stats.count < maxItems && stats.bytes + incomingBytes <= MAX_SHARD_BYTES)) {
    return tail
  }
  return shardBucketId(base, shardNumberOf(tail) + 1)
}

/** Persists confirmed server bucket revisions per UID on native devices for zero-read Delta Sync. */
export function loadLocalBucketRevs(uid: string): Map<string, number> {
  const map = new Map<string, number>()
  try {
    if (typeof localStorage === 'undefined') return map
    const raw = localStorage.getItem(`${BUCKET_REVS_PREFIX}${uid}`)
    if (!raw) return map
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return map
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const rev = safeRev(value)
      if (rev > 0) map.set(key, rev)
    }
  } catch {
    // Restricted storage mode: degrade safely to fresh server fetches.
  }
  return map
}

export function saveLocalBucketRevs(uid: string, revs: ReadonlyMap<string, number>): void {
  try {
    if (typeof localStorage === 'undefined') return
    const payload: Record<string, number> = {}
    for (const [key, rev] of revs) {
      if (rev > 0) payload[key] = rev
    }
    localStorage.setItem(`${BUCKET_REVS_PREFIX}${uid}`, JSON.stringify(payload))
  } catch {
    // Ignore quota or storage restriction errors; cache will simply refetch.
  }
}

export function clearAllLocalBucketRevs(): void {
  try {
    if (typeof localStorage === 'undefined') return
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(BUCKET_REVS_PREFIX)) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // Ignore restricted storage modes.
  }
}
