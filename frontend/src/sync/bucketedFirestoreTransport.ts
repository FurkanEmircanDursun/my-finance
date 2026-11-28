import {
  deleteField, doc, FieldPath, getDocFromCache, getDocFromServer, increment, onSnapshot,
  writeBatch, type DocumentData, type DocumentReference, type DocumentSnapshot, type Unsubscribe,
} from 'firebase/firestore'
import { ensureAppCheckReady } from '../firebase/config'
import { getFirebaseDb, hasPersistentCache } from '../firebase/db'
import { keyOf, SINGLES, type Kind, type RemoteDoc, type Single, type Write } from './model'
import { isPurge, type CommitOp, type Listener, type SyncTransport } from './transport'
import { monthOf, todayKey } from '../core/date'
import type { Statement, Transaction } from '../domain/types'
import {
  chooseShardForBase, clearAllLocalBucketRevs, emptySyncIndex, estimateJsonBytes,
  latestMonthFromIndex, loadLocalBucketRevs, MAX_OPS_PER_DOC_WRITE, MAX_STATEMENTS_PER_SHARD,
  MAX_TX_PER_SHARD, parseSyncIndex, saveLocalBucketRevs, statementYearOf, SYNC_SCHEMA_VERSION,
  txBucketIdsForPeriod, txMonthOf, type ShardStats, type SyncIndex,
} from './buckets'

/**
 * Mizan v3 low-read bucketed Firestore transport:
 *
 *   users/{uid}/meta/syncIndex             Single live listener per client (~1 KB manifest)
 *   users/{uid}/meta/profile               Financial profile (read by monthlyStatementReminders)
 *   users/{uid}/meta/prefs                 Account preferences (read by monthlyStatementReminders)
 *   users/{uid}/meta/rules                 All merchant category rules in 1 document
 *   users/{uid}/statementYears/{YYYY[#N]}  All statement summaries for a year in 1 document
 *   users/{uid}/txMonths/{YYYY-MM[#N]}     All transactions for a month in 1 document
 *
 * Every commit atomically updates the affected bucket document(s) using
 * `mergeFields` on individual `items.<id>` map entries (preventing cross-device
 * overwrites on sibling items) and increments each bucket's revision counter in
 * `meta/syncIndex` inside the same `writeBatch`.
 *
 * Native devices with persistent cache compare `meta/syncIndex` revisions
 * against locally persisted bucket revisions and serve unchanged buckets from
 * `getDocFromCache` (0 server reads). Web clients fetch only the buckets present
 * in `meta/syncIndex` (~5 reads on startup, ~16 reads for a full year).
 */

interface AccountTracker {
  txBucket: Map<string, string>
  stmtBucket: Map<string, string>
  shardStats: Map<string, ShardStats>
  knownTxBuckets: Set<string>
  knownStmtBuckets: Set<string>
  pendingOwnBumps: Map<string, number>
}

const trackers = new Map<string, AccountTracker>()

function trackerFor(uid: string): AccountTracker {
  let tracker = trackers.get(uid)
  if (!tracker) {
    tracker = {
      txBucket: new Map(),
      stmtBucket: new Map(),
      shardStats: new Map(),
      knownTxBuckets: new Set(),
      knownStmtBuckets: new Set(),
      pendingOwnBumps: new Map(),
    }
    trackers.set(uid, tracker)
  }
  return tracker
}

function isOfflineNow(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function stripped(data: DocumentData): { u: number; deleted: boolean; rest: DocumentData } {
  const { _u, _d, ...rest } = data
  return { u: typeof _u === 'number' ? _u : 0, deleted: _d === true, rest }
}

function unpackBucketItems(
  uid: string,
  kind: Kind,
  bucketKey: string,
  bucketId: string,
  data: DocumentData | undefined,
): RemoteDoc[] {
  const tracker = trackerFor(uid)
  const rawItems = data?.items
  if (!rawItems || typeof rawItems !== 'object' || Array.isArray(rawItems)) {
    tracker.shardStats.set(bucketKey, { count: 0, bytes: 0 })
    return []
  }

  const out: RemoteDoc[] = []
  let count = 0
  let bytes = 0

  for (const [id, rawEntry] of Object.entries(rawItems as Record<string, unknown>)) {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue
    count++
    bytes += estimateJsonBytes(rawEntry)
    const { u, deleted, rest } = stripped(rawEntry as DocumentData)
    if (kind === 'transactions') {
      tracker.txBucket.set(id, bucketId)
      tracker.knownTxBuckets.add(bucketId)
    } else if (kind === 'statements') {
      tracker.stmtBucket.set(id, bucketId)
      tracker.knownStmtBuckets.add(bucketId)
    }
    out.push({ kind, id, u, deleted, legacy: false, data: deleted ? undefined : rest })
  }

  tracker.shardStats.set(bucketKey, { count, bytes })
  return out
}

function bucketRefFor(db: ReturnType<typeof getFirebaseDb>, uid: string, bucketKey: string): DocumentReference {
  const slash = bucketKey.indexOf('/')
  const col = bucketKey.slice(0, slash)
  const id = bucketKey.slice(slash + 1)
  return doc(db, 'users', uid, col, id)
}

function indexRevFor(index: SyncIndex, bucketKey: string): number {
  if (bucketKey === 'meta/profile') return index.profileRev
  if (bucketKey === 'meta/prefs') return index.prefsRev
  if (bucketKey === 'meta/rules') return index.rulesRev
  if (bucketKey.startsWith('txMonths/')) return index.months[bucketKey.slice('txMonths/'.length)] ?? 0
  if (bucketKey.startsWith('statementYears/')) return index.statementYears[bucketKey.slice('statementYears/'.length)] ?? 0
  return 0
}

/** Keep older month buckets dormant until needed. Migration still sees the complete account. */
export function createScopedFirestoreTransport() {
  const requested = new Set<string>()
  let latestMonth: string | undefined
  let addPeriod: ((period: string) => void) | undefined
  return {
    commit: firestoreTransport.commit,
    listen: (uid: string, listener: Listener) => listen(uid, listener, {
      requested,
      getLatest: () => latestMonth,
      setLatest: (month) => { latestMonth = month },
      register: (add) => { addPeriod = add },
    }),
    requestPeriod(period: string) {
      if (requested.has('all') || requested.has(period)) return
      requested.add(period)
      addPeriod?.(period)
    },
  }
}

interface ScopedTransactions {
  requested: Set<string>
  getLatest: () => string | undefined
  setLatest: (month: string) => void
  register: (add?: (period: string) => void) => void
}

function listen(uid: string, listener: Listener, scope?: ScopedTransactions): Unsubscribe {
  const db = getFirebaseDb()
  const persistent = hasPersistentCache()
  const tracker = trackerFor(uid)
  const persistedRevs = persistent ? loadLocalBucketRevs(uid) : new Map<string, number>()

  const known = new Map<string, RemoteDoc>()
  const statementsById = new Map<string, Partial<Statement>>()
  const loadedRevs = new Map<string, number>()
  const prevBucketItemIds = new Map<string, Set<string>>()
  const confirmedPeriods = new Set<string>()
  const cachedPeriods = new Set<string>()
  const activePeriods = new Set<string>()

  let currentIndex: SyncIndex = emptySyncIndex()
  let previousIndex: SyncIndex = emptySyncIndex()
  let hasServerIndex = false
  let announcedServer = false
  let announcedCache = false
  let stopped = false
  let unsubIndex: Unsubscribe | null = null
  let workChain: Promise<void> = Promise.resolve()

  const persistRevsIfNative = () => {
    if (!persistent) return
    saveLocalBucketRevs(uid, persistedRevs)
  }

  const recordDoc = (remote: RemoteDoc): boolean => {
    const key = keyOf(remote.kind, remote.id)
    const prev = known.get(key)
    if (prev && prev.u === remote.u && prev.deleted === remote.deleted) return false
    if (prev && remote.u < prev.u) return false
    known.set(key, remote)
    if (remote.kind === 'statements') {
      if (remote.deleted) statementsById.delete(remote.id)
      else if (remote.data) statementsById.set(remote.id, remote.data as Partial<Statement>)
    }
    return true
  }

  const fetchBucket = async (
    bucketKey: string,
    targetRev: number,
    cacheOnly: boolean,
  ): Promise<{ docs: RemoteDoc[]; fromCache: boolean; hadCrossMonthExit?: boolean }> => {
    if (targetRev <= 0) return { docs: [], fromCache: cacheOnly }

    const ref = bucketRefFor(db, uid, bucketKey)
    let snap: DocumentSnapshot | null = null
    let fromCache = cacheOnly

    if (cacheOnly) {
      try {
        snap = await getDocFromCache(ref)
      } catch {
        snap = null
      }
    } else if (persistent && persistedRevs.get(bucketKey) === targetRev) {
      // Server syncIndex confirmed this exact revision; serve directly from persistent local cache (0 reads).
      try {
        const cached = await getDocFromCache(ref)
        if (cached.exists()) {
          snap = cached
          fromCache = false
        }
      } catch {
        // Cache evicted or absent: fall through to server read below.
      }
    }

    if (!snap && !cacheOnly) {
      try {
        snap = await getDocFromServer(ref)
        fromCache = false
      } catch (error) {
        if (!persistent) throw error
        try {
          snap = await getDocFromCache(ref)
          fromCache = true
        } catch {
          throw error
        }
      }
    }

    if (!fromCache && snap) {
      loadedRevs.set(bucketKey, targetRev)
      if (persistent) persistedRevs.set(bucketKey, targetRev)
    }

    if (!snap || !snap.exists()) return { docs: [], fromCache }
    const data = snap.data()

    if (bucketKey === 'meta/profile' || bucketKey === 'meta/prefs') {
      const single = bucketKey.slice('meta/'.length) as Single
      const { u, deleted, rest } = stripped(data)
      const remote: RemoteDoc = { kind: single, id: single, u, deleted, legacy: false, data: deleted ? undefined : rest }
      return { docs: recordDoc(remote) ? [remote] : [], fromCache }
    }

    if (bucketKey === 'meta/rules') {
      const items = unpackBucketItems(uid, 'rules', bucketKey, 'rules', data)
      const changed = items.filter(recordDoc)
      return { docs: changed, fromCache }
    }

    if (bucketKey.startsWith('statementYears/')) {
      const yearId = bucketKey.slice('statementYears/'.length)
      const items = unpackBucketItems(uid, 'statements', bucketKey, yearId, data)
      const changed = items.filter(recordDoc)
      return { docs: changed, fromCache }
    }

    if (bucketKey.startsWith('txMonths/')) {
      const monthBucketId = bucketKey.slice('txMonths/'.length)
      const items = unpackBucketItems(uid, 'transactions', bucketKey, monthBucketId, data)
      const nextIds = new Set(items.map((item) => item.id))
      const prevIds = prevBucketItemIds.get(bucketKey)
      let hadCrossMonthExit = false
      if (prevIds) {
        for (const id of prevIds) {
          if (!nextIds.has(id)) hadCrossMonthExit = true
        }
      }
      prevBucketItemIds.set(bucketKey, nextIds)
      const changed = items.filter(recordDoc)
      return { docs: changed, fromCache, hadCrossMonthExit }
    }

    return { docs: [], fromCache }
  }

  const desiredBucketsFor = (index: SyncIndex, periods: Iterable<string>): string[] => {
    const keys = new Set<string>()
    if (index.profileRev > 0) keys.add('meta/profile')
    if (index.prefsRev > 0) keys.add('meta/prefs')
    if (index.rulesRev > 0) keys.add('meta/rules')
    for (const yearId of Object.keys(index.statementYears)) {
      keys.add(`statementYears/${yearId}`)
    }
    if (!scope) {
      for (const monthBucketId of Object.keys(index.months)) {
        keys.add(`txMonths/${monthBucketId}`)
      }
    } else {
      for (const period of periods) {
        for (const monthBucketId of txBucketIdsForPeriod(index, period, statementsById)) {
          keys.add(`txMonths/${monthBucketId}`)
        }
      }
    }
    return [...keys]
  }

  const shouldFetchBucket = (bucketKey: string, targetRev: number, cacheOnly: boolean): boolean => {
    if (targetRev <= 0) return false
    if (cacheOnly) return !loadedRevs.has(bucketKey)

    const prevRev = loadedRevs.get(bucketKey) ?? 0
    if (prevRev === targetRev) return false

    // Own-write echo suppression: if the server counter incremented by the exact
    // number of batches we just committed AND we already hold this bucket locally
    // (or just created it from rev 0), skip the redundant round-trip read.
    const ownBumps = tracker.pendingOwnBumps.get(bucketKey) ?? 0
    if (ownBumps > 0 && targetRev - prevRev === ownBumps && (prevRev > 0 || targetRev === ownBumps)) {
      tracker.pendingOwnBumps.delete(bucketKey)
      loadedRevs.set(bucketKey, targetRev)
      if (persistent) persistedRevs.set(bucketKey, targetRev)
      return false
    }

    // Foreign or concurrent write arrived: clear own counter and pull merged server copy.
    if (ownBumps > 0) tracker.pendingOwnBumps.delete(bucketKey)
    return true
  }

  const loadCoreAndPeriods = async (
    index: SyncIndex,
    periodsToLoad: string[],
    cacheOnly: boolean,
  ): Promise<{ changed: RemoteDoc[]; anyFromCache: boolean }> => {
    // 1. Load statements first so `statement:<id>` period resolution knows cycle dates.
    const preKeys: string[] = []
    if (index.profileRev > 0) preKeys.push('meta/profile')
    if (index.prefsRev > 0) preKeys.push('meta/prefs')
    if (index.rulesRev > 0) preKeys.push('meta/rules')
    for (const yearId of Object.keys(index.statementYears)) {
      preKeys.push(`statementYears/${yearId}`)
    }

    const coreToFetch = preKeys.filter((k) => shouldFetchBucket(k, indexRevFor(index, k), cacheOnly))
    const changed: RemoteDoc[] = []
    let anyFromCache = cacheOnly

    if (coreToFetch.length) {
      const results = await Promise.all(
        coreToFetch.map((k) => fetchBucket(k, indexRevFor(index, k), cacheOnly)),
      )
      for (const r of results) {
        if (r.fromCache) anyFromCache = true
        changed.push(...r.docs)
      }
    }

    if (stopped) return { changed, anyFromCache }

    // 2. Now resolve & fetch transaction month buckets for requested periods.
    const allDesired = desiredBucketsFor(index, periodsToLoad)
    const txToFetch = allDesired.filter(
      (k) => k.startsWith('txMonths/') && shouldFetchBucket(k, indexRevFor(index, k), cacheOnly),
    )

    let hadCrossMonthExit = false
    if (txToFetch.length) {
      const results = await Promise.all(
        txToFetch.map((k) => fetchBucket(k, indexRevFor(index, k), cacheOnly)),
      )
      for (const r of results) {
        if (r.fromCache) anyFromCache = true
        if (r.hadCrossMonthExit) hadCrossMonthExit = true
        changed.push(...r.docs)
      }
    }

    // If a remote device moved a transaction out of a loaded month via deleteField(),
    // also pull any other month whose revision bumped in this same syncIndex change
    // so the moved row's new date arrives immediately.
    if (hadCrossMonthExit && !cacheOnly && !stopped) {
      const alreadyFetched = new Set(txToFetch)
      const siblingBumped = Object.entries(index.months)
        .filter(([bucketId, rev]) => rev > (previousIndex.months[bucketId] ?? 0))
        .map(([bucketId]) => `txMonths/${bucketId}`)
        .filter((k) => !alreadyFetched.has(k) && shouldFetchBucket(k, indexRevFor(index, k), false))
      if (siblingBumped.length) {
        const siblingResults = await Promise.all(
          siblingBumped.map((k) => fetchBucket(k, indexRevFor(index, k), false)),
        )
        for (const r of siblingResults) changed.push(...r.docs)
      }
    }

    persistRevsIfNative()
    return { changed, anyFromCache }
  }

  const enqueueWork = (task: () => Promise<void>) => {
    workChain = workChain.then(() => (stopped ? undefined : task())).catch((error) => {
      if (!stopped) listener.onError(error)
    })
  }

  const handleIndexSnapshot = async (snap: DocumentSnapshot) => {
    if (stopped) return
    const fromCache = snap.metadata.fromCache
    const allowOfflineCache = persistent && isOfflineNow() && !announcedServer

    if (fromCache && !allowOfflineCache) return
    // Ignore local optimistic echoes of our own syncIndex increments until the server confirms them.
    if (snap.metadata.hasPendingWrites && !allowOfflineCache) return

    const index = snap.exists() ? parseSyncIndex(snap.data()) : emptySyncIndex()
    const prevIdx = currentIndex
    previousIndex = prevIdx
    currentIndex = index

    for (const m of Object.keys(index.months)) tracker.knownTxBuckets.add(m)
    for (const y of Object.keys(index.statementYears)) tracker.knownStmtBuckets.add(y)

    if (!snap.exists() && !fromCache) {
      // Account has no cloud data yet (or was wiped remotely).
      loadedRevs.clear()
      if (persistent) {
        persistedRevs.clear()
        persistRevsIfNative()
      }
    }

    if (scope) {
      const latest = latestMonthFromIndex(index) ?? monthOf(todayKey())
      if (!scope.getLatest() || (!announcedServer && !fromCache)) {
        scope.setLatest(latest)
      }
      if (scope.requested.has('all')) {
        activePeriods.add('all')
      } else {
        activePeriods.add(scope.getLatest()!)
        for (const p of scope.requested) activePeriods.add(p)
      }
    }

    const periodsList = scope ? [...activePeriods] : []
    const { changed, anyFromCache } = await loadCoreAndPeriods(index, periodsList, fromCache)
    if (stopped) return

    if (!fromCache && !anyFromCache) {
      hasServerIndex = true
      const newlyConfirmed: string[] = []
      if (scope) {
        for (const p of periodsList) {
          if (!confirmedPeriods.has(p)) {
            confirmedPeriods.add(p)
            newlyConfirmed.push(p)
          }
        }
      }

      if (!announcedServer) {
        announcedServer = true
        announcedCache = true
        listener.onSnapshot({
          docs: [...known.values()],
          full: !scope,
          fromCache: false,
          ...(scope ? { periods: [...confirmedPeriods] } : {}),
        })
      } else if (changed.length || newlyConfirmed.length) {
        listener.onSnapshot({
          docs: changed,
          full: false,
          fromCache: false,
          ...(newlyConfirmed.length ? { periods: newlyConfirmed } : {}),
        })
      }
      return
    }

    // Offline cache bootstrap on native devices.
    if (allowOfflineCache && !announcedCache) {
      announcedCache = true
      if (scope) {
        for (const p of periodsList) cachedPeriods.add(p)
      }
      listener.onSnapshot({
        docs: [...known.values()],
        full: false,
        fromCache: true,
        ...(scope ? { periods: [...cachedPeriods] } : {}),
      })
    }
  }

  const requestAdditionalPeriod = (period: string) => {
    if (stopped || activePeriods.has('all') || activePeriods.has(period)) return
    activePeriods.add(period)

    enqueueWork(async () => {
      if (stopped || !hasServerIndex) return
      const cacheOnly = persistent && isOfflineNow()
      const { changed, anyFromCache } = await loadCoreAndPeriods(currentIndex, [period], cacheOnly)
      if (stopped) return

      if (!cacheOnly && !anyFromCache) {
        confirmedPeriods.add(period)
        listener.onSnapshot({
          docs: changed,
          full: false,
          fromCache: false,
          periods: [period],
        })
      } else if (cacheOnly && announcedCache) {
        cachedPeriods.add(period)
        listener.onSnapshot({
          docs: changed,
          full: false,
          fromCache: true,
          periods: [period],
        })
      }
    })
  }

  const start = async () => {
    await ensureAppCheckReady()
    if (stopped) return
    scope?.register(requestAdditionalPeriod)
    const syncIndexRef = doc(db, 'users', uid, 'meta', 'syncIndex')
    unsubIndex = onSnapshot(
      syncIndexRef,
      { includeMetadataChanges: true },
      (snap) => {
        enqueueWork(() => handleIndexSnapshot(snap))
      },
      (error) => {
        if (!stopped) listener.onError(error)
      },
    )
  }

  void start().catch((error) => {
    if (!stopped) listener.onError(error)
  })

  return () => {
    stopped = true
    scope?.register()
    unsubIndex?.()
    unsubIndex = null
  }
}

interface BucketWriteEntry {
  id: string
  payload: Record<string, unknown> | ReturnType<typeof deleteField>
  u: number
}

function pushBucketWrite(map: Map<string, BucketWriteEntry[]>, bucketId: string, entry: BucketWriteEntry): void {
  const list = map.get(bucketId)
  if (list) list.push(entry)
  else map.set(bucketId, [entry])
}

async function commitOps(uid: string, ops: CommitOp[]): Promise<void> {
  const writes = ops.filter((op): op is Write => !isPurge(op))
  if (!writes.length) return

  await ensureAppCheckReady()
  const db = getFirebaseDb()
  const tracker = trackerFor(uid)

  let profileWrite: Write | null = null
  let prefsWrite: Write | null = null
  const ruleEntries: BucketWriteEntry[] = []
  const stmtWrites = new Map<string, BucketWriteEntry[]>()
  const txWrites = new Map<string, BucketWriteEntry[]>()
  const updatedTxLocations: Array<{ id: string; bucketId: string }> = []
  const updatedStmtLocations: Array<{ id: string; bucketId: string }> = []

  let maxU = 0
  for (const w of writes) {
    if (w.u > maxU) maxU = w.u

    if (w.kind === 'profile') {
      profileWrite = w
      continue
    }
    if (w.kind === 'prefs') {
      prefsWrite = w
      continue
    }
    if (w.kind === 'rules') {
      const payload = w.deleted ? { _u: w.u, _d: true } : { ...(w.data as DocumentData), _u: w.u }
      ruleEntries.push({ id: w.id, payload, u: w.u })
      continue
    }

    if (w.kind === 'statements') {
      const payload = w.deleted ? { _u: w.u, _d: true } : { ...(w.data as DocumentData), _u: w.u }
      const existingBucket = tracker.stmtBucket.get(w.id)
      if (w.deleted) {
        const target = existingBucket ?? 'unassigned'
        pushBucketWrite(stmtWrites, target, { id: w.id, payload, u: w.u })
        updatedStmtLocations.push({ id: w.id, bucketId: target })
      } else {
        const targetYear = statementYearOf(w.data as Partial<Statement>)
        if (existingBucket && existingBucket.split('#')[0] === targetYear) {
          pushBucketWrite(stmtWrites, existingBucket, { id: w.id, payload, u: w.u })
          updatedStmtLocations.push({ id: w.id, bucketId: existingBucket })
        } else {
          const entryBytes = estimateJsonBytes(payload)
          const targetBucket = chooseShardForBase(
            targetYear,
            tracker.knownStmtBuckets,
            tracker.shardStats,
            MAX_STATEMENTS_PER_SHARD,
            entryBytes,
          )
          tracker.knownStmtBuckets.add(targetBucket)
          const statsKey = `statementYears/${targetBucket}`
          const prevStats = tracker.shardStats.get(statsKey) ?? { count: 0, bytes: 0 }
          tracker.shardStats.set(statsKey, { count: prevStats.count + 1, bytes: prevStats.bytes + entryBytes })
          if (existingBucket && existingBucket !== targetBucket) {
            // Statement cycle year changed: remove from previous year bucket cleanly.
            pushBucketWrite(stmtWrites, existingBucket, { id: w.id, payload: deleteField(), u: w.u })
          }
          pushBucketWrite(stmtWrites, targetBucket, { id: w.id, payload, u: w.u })
          updatedStmtLocations.push({ id: w.id, bucketId: targetBucket })
        }
      }
      continue
    }

    if (w.kind === 'transactions') {
      const payload = w.deleted ? { _u: w.u, _d: true } : { ...(w.data as DocumentData), _u: w.u }
      const existingBucket = tracker.txBucket.get(w.id)
      if (w.deleted) {
        const target = existingBucket ?? monthOf(todayKey())
        pushBucketWrite(txWrites, target, { id: w.id, payload, u: w.u })
        updatedTxLocations.push({ id: w.id, bucketId: target })
      } else {
        const targetMonth = txMonthOf(w.data as Partial<Transaction>)
        if (existingBucket && existingBucket.split('#')[0] === targetMonth) {
          pushBucketWrite(txWrites, existingBucket, { id: w.id, payload, u: w.u })
          updatedTxLocations.push({ id: w.id, bucketId: existingBucket })
        } else {
          const entryBytes = estimateJsonBytes(payload)
          const targetBucket = chooseShardForBase(
            targetMonth,
            tracker.knownTxBuckets,
            tracker.shardStats,
            MAX_TX_PER_SHARD,
            entryBytes,
          )
          tracker.knownTxBuckets.add(targetBucket)
          const statsKey = `txMonths/${targetBucket}`
          const prevStats = tracker.shardStats.get(statsKey) ?? { count: 0, bytes: 0 }
          tracker.shardStats.set(statsKey, { count: prevStats.count + 1, bytes: prevStats.bytes + entryBytes })
          if (existingBucket && existingBucket !== targetBucket) {
            // Transaction moved to another month: remove from old bucket via deleteField()
            // so the old month never resurrects a stale copy or shadows the live move with a tombstone.
            pushBucketWrite(txWrites, existingBucket, { id: w.id, payload: deleteField(), u: w.u })
          }
          pushBucketWrite(txWrites, targetBucket, { id: w.id, payload, u: w.u })
          updatedTxLocations.push({ id: w.id, bucketId: targetBucket })
        }
      }
    }
  }

  // Split any single bucket with > MAX_OPS_PER_DOC_WRITE entries across sequential
  // rounds so every batch touches each document at most once with bounded mergeFields.
  interface DocStep {
    bucketKey: string
    ref: DocumentReference
    kind: 'single' | 'bucket'
    singleWrite?: Write
    entries?: BucketWriteEntry[]
  }

  const rounds: DocStep[][] = []
  const ensureRound = (idx: number): DocStep[] => {
    while (rounds.length <= idx) rounds.push([])
    return rounds[idx]
  }

  if (profileWrite) {
    ensureRound(0).push({
      bucketKey: 'meta/profile',
      ref: doc(db, 'users', uid, 'meta', 'profile'),
      kind: 'single',
      singleWrite: profileWrite,
    })
  }
  if (prefsWrite) {
    ensureRound(0).push({
      bucketKey: 'meta/prefs',
      ref: doc(db, 'users', uid, 'meta', 'prefs'),
      kind: 'single',
      singleWrite: prefsWrite,
    })
  }
  for (let i = 0; i < ruleEntries.length; i += MAX_OPS_PER_DOC_WRITE) {
    ensureRound(Math.floor(i / MAX_OPS_PER_DOC_WRITE)).push({
      bucketKey: 'meta/rules',
      ref: doc(db, 'users', uid, 'meta', 'rules'),
      kind: 'bucket',
      entries: ruleEntries.slice(i, i + MAX_OPS_PER_DOC_WRITE),
    })
  }
  for (const [yearId, entries] of stmtWrites) {
    for (let i = 0; i < entries.length; i += MAX_OPS_PER_DOC_WRITE) {
      ensureRound(Math.floor(i / MAX_OPS_PER_DOC_WRITE)).push({
        bucketKey: `statementYears/${yearId}`,
        ref: doc(db, 'users', uid, 'statementYears', yearId),
        kind: 'bucket',
        entries: entries.slice(i, i + MAX_OPS_PER_DOC_WRITE),
      })
    }
  }
  for (const [bucketId, entries] of txWrites) {
    for (let i = 0; i < entries.length; i += MAX_OPS_PER_DOC_WRITE) {
      ensureRound(Math.floor(i / MAX_OPS_PER_DOC_WRITE)).push({
        bucketKey: `txMonths/${bucketId}`,
        ref: doc(db, 'users', uid, 'txMonths', bucketId),
        kind: 'bucket',
        entries: entries.slice(i, i + MAX_OPS_PER_DOC_WRITE),
      })
    }
  }

  for (const stepGroup of rounds) {
    if (!stepGroup.length) continue
    const batch = writeBatch(db)
    const touchedKeys: string[] = []
    const indexPatch: Record<string, unknown> = {
      schemaVersion: SYNC_SCHEMA_VERSION,
      _u: maxU || Date.now(),
    }
    const monthsPatch: Record<string, unknown> = {}
    const yearsPatch: Record<string, unknown> = {}

    for (const step of stepGroup) {
      touchedKeys.push(step.bucketKey)

      if (step.kind === 'single' && step.singleWrite) {
        const w = step.singleWrite
        if (w.deleted) batch.set(step.ref, { _u: w.u, _d: true })
        else batch.set(step.ref, { ...(w.data as DocumentData), _u: w.u })
        if (step.bucketKey === 'meta/profile') indexPatch.profileRev = increment(1)
        else if (step.bucketKey === 'meta/prefs') indexPatch.prefsRev = increment(1)
        continue
      }

      if (step.kind === 'bucket' && step.entries?.length) {
        const itemsObj: Record<string, unknown> = {}
        const mergeFields: Array<string | FieldPath> = ['_u']
        let bucketU = 0
        for (const entry of step.entries) {
          if (entry.u > bucketU) bucketU = entry.u
          itemsObj[entry.id] = entry.payload
          mergeFields.push(new FieldPath('items', entry.id))
        }
        batch.set(step.ref, { _u: bucketU || maxU || Date.now(), items: itemsObj }, { mergeFields })

        if (step.bucketKey === 'meta/rules') {
          indexPatch.rulesRev = increment(1)
        } else if (step.bucketKey.startsWith('txMonths/')) {
          monthsPatch[step.bucketKey.slice('txMonths/'.length)] = increment(1)
        } else if (step.bucketKey.startsWith('statementYears/')) {
          yearsPatch[step.bucketKey.slice('statementYears/'.length)] = increment(1)
        }
      }
    }

    if (Object.keys(monthsPatch).length) indexPatch.months = monthsPatch
    if (Object.keys(yearsPatch).length) indexPatch.statementYears = yearsPatch

    const syncIndexRef = doc(db, 'users', uid, 'meta', 'syncIndex')
    batch.set(syncIndexRef, indexPatch, { merge: true })

    for (const key of touchedKeys) {
      tracker.pendingOwnBumps.set(key, (tracker.pendingOwnBumps.get(key) ?? 0) + 1)
    }

    try {
      await batch.commit()
    } catch (error) {
      for (const key of touchedKeys) {
        const left = (tracker.pendingOwnBumps.get(key) ?? 1) - 1
        if (left <= 0) tracker.pendingOwnBumps.delete(key)
        else tracker.pendingOwnBumps.set(key, left)
      }
      throw error
    }
  }

  for (const { id, bucketId } of updatedTxLocations) tracker.txBucket.set(id, bucketId)
  for (const { id, bucketId } of updatedStmtLocations) tracker.stmtBucket.set(id, bucketId)
}

/** Resets in-memory bucket tracking (primarily for tests and explicit session teardown). */
export function resetFirestoreTransportTracking(uid?: string): void {
  if (uid) trackers.delete(uid)
  else trackers.clear()
  if (!uid) clearAllLocalBucketRevs()
}

export const firestoreTransport: SyncTransport = {
  listen,
  commit: commitOps,
}

// Re-export SINGLES check invariant so unused-import checks stay clean if referenced externally.
void SINGLES
