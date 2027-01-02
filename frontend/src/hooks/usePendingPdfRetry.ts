import { useCallback, useEffect, useState } from 'react'
import { getLiveParserRules, subscribeLiveParserRules } from '../ingest/parserRules'
import { initLiveParserRulesSync } from '../platform/parserRulesSync'
import {
  listPendingPdfs,
  pendingPdfToFile,
  removePendingPdf,
  type PendingPdfRecord,
} from '../store/pendingPdfs'

export interface PendingRetryBatch {
  ids: string[]
  files: File[]
}

/**
 * Keeps live declarative parser rules synced via Remote Config + Firestore and
 * watches whether any locally queued failed PDF is ready to be automatically
 * re-parsed after a parser rules update ships.
 */
export function usePendingPdfRetry(uid?: string) {
  const [rulesVersion, setRulesVersion] = useState(() => getLiveParserRules().version)
  const [readyRecords, setReadyRecords] = useState<PendingPdfRecord[]>([])
  const [activeBatch, setActiveBatch] = useState<PendingRetryBatch | null>(null)

  useEffect(() => {
    const stopSync = initLiveParserRulesSync()
    const stopSub = subscribeLiveParserRules((rules) => setRulesVersion(rules.version))
    return () => {
      stopSub()
      stopSync()
    }
  }, [])

  const refresh = useCallback(async () => {
    if (!uid) {
      setReadyRecords([])
      return
    }
    const items = await listPendingPdfs(uid)
    setReadyRecords(items.filter((item) => rulesVersion > item.rulesVersionAtFailure))
  }, [uid, rulesVersion])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const startReadyImport = useCallback(() => {
    if (!readyRecords.length) return
    setActiveBatch({
      ids: readyRecords.map((item) => item.id),
      files: readyRecords.map(pendingPdfToFile),
    })
  }, [readyRecords])

  const finishBatch = useCallback(async () => {
    const doneIds = activeBatch?.ids ?? []
    setActiveBatch(null)
    if (uid && doneIds.length) {
      for (const id of doneIds) {
        await removePendingPdf(uid, id)
      }
      await refresh()
    }
  }, [activeBatch, refresh, uid])

  const dismissReady = useCallback(async () => {
    if (uid && readyRecords.length) {
      for (const item of readyRecords) {
        await removePendingPdf(uid, item.id)
      }
    }
    setReadyRecords([])
  }, [readyRecords, uid])

  return {
    rulesVersion,
    readyCount: readyRecords.length,
    activeBatch,
    startReadyImport,
    finishBatch,
    dismissReady,
  }
}
