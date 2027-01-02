import { useState } from 'react'
import { AlertCircle, AlertTriangle, Bell, ChevronDown, Cloud, Eye, ShieldBan, Trash2 } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge } from '../../ui/primitives'
import { useAuthSync, useFinancialData } from '../../store/AppStore'
import {
  deleteFailedStatementReport,
  submitParserSupportRequest,
  type FailedStatementDiagnosticRef,
} from '../../firebase/failedStatements'
import { isNative } from '../../platform'
import { defaultReminders } from '../../domain/reminders'
import { requestReminderPermission } from '../../platform/reminders'
import { isPdfFile } from '../../ingest/validation'
import { count, money2 } from '../../core/money'
import type { ImportOutcome } from '../../domain/types'
import { errorMeta, formatBytes } from './importUtils'

export function PreviewButton({
  file,
  onPreview,
  compact = false,
}: {
  file?: File
  onPreview: (file: File) => void
  compact?: boolean
}) {
  if (!file || !isPdfFile(file)) return null
  return (
    <button
      type="button"
      onClick={() => onPreview(file)}
      aria-label={`${file.name} PDF önizleme`}
      className={clsx(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-raised font-medium text-ink transition hover:border-accent-border hover:bg-hover hover:text-accent-text',
        compact ? 'px-2.5 text-[12px]' : 'px-3 text-label',
      )}
    >
      <Eye size={compact ? 13 : 14} />
      <span>Önizle</span>
    </button>
  )
}

export function FailedOutcomesPanel({
  failed,
  fileForName,
  onPreview,
  onForceImport,
  forceImporting = false,
}: {
  failed: readonly ImportOutcome[]
  fileForName: (name: string) => File | undefined
  onPreview: (file: File, subtitle?: string) => void
  onForceImport?: (file: File) => void | Promise<void>
  forceImporting?: boolean
}) {
  const { authUser } = useAuthSync()
  const { settings, dispatch } = useFinancialData()
  const [expanded, setExpanded] = useState(false)
  const [uploadedReports, setUploadedReports] = useState<Record<string, FailedStatementDiagnosticRef>>({})
  const [uploadState, setUploadState] = useState<Record<string, 'uploading' | 'error'>>({})
  const [reportState, setReportState] = useState<Record<string, 'deleting' | 'deleted' | 'error'>>({})
  const [pushEnabling, setPushEnabling] = useState(false)
  if (!failed.length) return null

  const pushDisabledOnNative = isNative() && !settings.reminders?.cloudPush

  const handleEnablePush = async () => {
    if (!authUser?.uid || authUser.isAnonymous) return
    setPushEnabling(true)
    try {
      const granted = await requestReminderPermission()
      if (granted) {
        const base = settings.reminders ?? defaultReminders
        dispatch({
          type: 'setSettings',
          settings: {
            reminders: {
              ...base,
              enabled: true,
              cloudPush: true,
            },
          },
        })
      }
    } finally {
      setPushEnabling(false)
    }
  }

  const handleManualConsentUpload = async (
    key: string,
    file: File,
    candidate: NonNullable<ImportOutcome['diagnosticCandidate']>,
    bankHint?: string,
  ) => {
    if (!authUser?.uid || authUser.isAnonymous) return
    setUploadState((prev) => ({ ...prev, [key]: 'uploading' }))
    try {
      const uploaded = await submitParserSupportRequest({
        uid: authUser.uid,
        file,
        sha256: candidate.sha256,
        classification: candidate.classification,
        bankHint,
      })
      if (!uploaded) {
        setUploadState((prev) => ({ ...prev, [key]: 'error' }))
        return
      }
      setUploadedReports((prev) => ({ ...prev, [key]: uploaded }))
      setUploadState((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    } catch {
      setUploadState((prev) => ({ ...prev, [key]: 'error' }))
    }
  }

  const handleDeleteReport = async (report: FailedStatementDiagnosticRef) => {
    if (!authUser?.uid || authUser.isAnonymous) return
    setReportState((prev) => ({ ...prev, [report.reportId]: 'deleting' }))
    try {
      await deleteFailedStatementReport(authUser.uid, report)
      setReportState((prev) => ({ ...prev, [report.reportId]: 'deleted' }))
    } catch {
      setReportState((prev) => ({ ...prev, [report.reportId]: 'error' }))
    }
  }

  const ownershipCount = failed.filter((o) => errorMeta(o.errorCode, o.error).isOwnership).length
  const visible = expanded ? failed : failed.slice(0, 5)

  return (
    <section
      role="alert"
      className="space-y-2.5 rounded-[var(--radius-lg)] border border-negative/30 bg-negative-soft/45 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="flex items-center gap-2 text-label font-semibold text-negative">
          {ownershipCount === failed.length ? <ShieldBan size={15} /> : <AlertCircle size={15} />}
          {ownershipCount === failed.length
            ? 'Farklı kart sahibi nedeniyle engellendi'
            : 'Aktarılamayan dosyalar'}
        </span>
        <div className="flex items-center gap-1.5">
          {ownershipCount > 0 && ownershipCount < failed.length && (
            <Badge tone="negative">{count(ownershipCount)} farklı kişi</Badge>
          )}
          <Badge tone="negative">{count(failed.length)} dosya</Badge>
        </div>
      </div>

      <ul className="max-h-[42vh] space-y-2 overflow-y-auto pr-0.5">
        {visible.map((outcome, index) => {
          const itemKey = `${outcome.fileName}-${index}`
          const meta = errorMeta(outcome.errorCode, outcome.error)
          const file = fileForName(outcome.fileName)
          const report = uploadedReports[itemKey]
          const candidate = outcome.diagnosticCandidate
          const manualStatus = uploadState[itemKey]
          const deleteStatus = report ? reportState[report.reportId] : undefined
          return (
            <li
              key={itemKey}
              className="rounded-[var(--radius)] border border-negative/20 bg-raised px-3.5 py-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold',
                        meta.isOwnership
                          ? 'bg-negative/15 text-negative'
                          : 'bg-sunken text-muted border border-line',
                      )}
                    >
                      {meta.isOwnership ? <ShieldBan size={11} /> : <AlertCircle size={11} />}
                      {meta.label}
                    </span>
                    {outcome.cardholderName && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-negative/25 bg-negative-soft/60 px-2 py-0.5 text-[11px] font-medium text-negative">
                        {outcome.cardholderName}
                      </span>
                    )}
                    {file && formatBytes(file.size) && (
                      <span className="text-[11px] text-faint">{formatBytes(file.size)}</span>
                    )}
                  </div>
                  <p
                    className="mt-1.5 truncate text-label font-semibold text-ink"
                    title={outcome.fileName}
                  >
                    {outcome.fileName}
                  </p>
                  <p className="mt-1 text-label leading-relaxed text-muted">{outcome.error}</p>
                  {outcome.reconciliationDetail && (
                    <div className="mt-2 space-y-2 rounded-[var(--radius)] border border-warning/30 bg-warning-soft/45 px-3 py-2.5 text-[11px] text-ink">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold">{outcome.reconciliationDetail.bank}</span>
                        <span>{count(outcome.reconciliationDetail.parsedRowCount)} satır okundu</span>
                        {outcome.reconciliationDetail.skippedCount > 0 && (
                          <span className="text-warning">{count(outcome.reconciliationDetail.skippedCount)} satır atlandı</span>
                        )}
                      </div>
                      {outcome.reconciliationDetail.reconciliation.expectedCharges != null &&
                        outcome.reconciliationDetail.reconciliation.delta != null && (
                          <div className="num flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                            <span>Beklenen: {money2(outcome.reconciliationDetail.reconciliation.expectedCharges)}</span>
                            <span>Okunan: {money2(outcome.reconciliationDetail.reconciliation.parsedCharges)}</span>
                            <span className="font-semibold text-warning">
                              Fark: {outcome.reconciliationDetail.reconciliation.delta > 0 ? '+' : ''}
                              {money2(outcome.reconciliationDetail.reconciliation.delta)}
                            </span>
                          </div>
                        )}
                      {onForceImport && file && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <span className="min-w-0 flex-1 text-muted">
                            Okunan işlemler uyuşmazlık rozetiyle eklenir; sonra yeni PDF ile düzeltebilirsin.
                          </span>
                          <button
                            type="button"
                            disabled={forceImporting}
                            onClick={() => { void onForceImport(file) }}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-warning/40 bg-raised px-2.5 py-1 font-medium text-ink transition hover:bg-hover disabled:opacity-50"
                          >
                            <AlertTriangle size={12} className="text-warning" aria-hidden="true" />
                            {forceImporting ? 'Aktarılıyor…' : 'Uyarılı olarak yine de aktar'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {report && authUser?.uid && !authUser.isAnonymous && (
                    <div className="mt-2 space-y-2 border-t border-line pt-2 text-[11px] text-muted">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Cloud size={12} className="shrink-0 text-accent" aria-hidden="true" />
                          {deleteStatus === 'deleted'
                            ? 'İnceleme talebi ve yerel bekleme kaydı silindi.'
                            : deleteStatus === 'error'
                              ? 'Kayıt silinemedi, tekrar dene.'
                              : 'Format inceleme kuyruğuna alındı. Destek güncellendiğinde bildirim göndereceğiz ve açtığında cihazındaki PDF otomatik okunacak.'}
                        </span>
                        {deleteStatus !== 'deleted' && (
                          <button
                            type="button"
                            disabled={deleteStatus === 'deleting'}
                            onClick={() => { void handleDeleteReport(report) }}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-negative transition hover:bg-negative-soft disabled:opacity-50"
                          >
                            <Trash2 size={11} aria-hidden="true" />
                            {deleteStatus === 'deleting' ? 'Siliniyor…' : 'Sil'}
                          </button>
                        )}
                      </div>
                      {deleteStatus !== 'deleted' && pushDisabledOnNative && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-accent-border bg-accent-soft/50 px-2.5 py-1.5">
                          <span>Hazır olduğunda anında haber almak için bildirimleri açabilirsin.</span>
                          <button
                            type="button"
                            disabled={pushEnabling}
                            onClick={() => { void handleEnablePush() }}
                            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-accent-border bg-raised px-2 py-1 font-medium text-accent-text transition hover:bg-hover disabled:opacity-50"
                          >
                            <Bell size={11} aria-hidden="true" />
                            {pushEnabling ? 'Açılıyor…' : 'Bildirimleri aç'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {!report && candidate && file && authUser?.uid && !authUser.isAnonymous && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-muted">
                      <span className="min-w-0 flex-1 leading-relaxed">
                        {manualStatus === 'error'
                          ? 'Gönderim tamamlanamadı. Bağlantını kontrol edip tekrar deneyebilirsin.'
                          : 'Ham PDF cihazında güvende bekler; yalnızca kişisel verileri maskelenmiş format iskeleti gönderilir. Destek güncellenince bildirim göndereceğiz ve açtığında otomatik okunacak.'}
                      </span>
                      <button
                        type="button"
                        disabled={manualStatus === 'uploading'}
                        onClick={() => { void handleManualConsentUpload(itemKey, file, candidate, outcome.reconciliationDetail?.bank) }}
                        className="inline-flex min-h-11 items-center gap-1 rounded-md border border-accent-border bg-accent-soft px-2.5 py-1 font-medium text-accent-text transition hover:brightness-105 disabled:opacity-50"
                      >
                        <Cloud size={11} aria-hidden="true" />
                        {manualStatus === 'uploading' ? 'Gönderiliyor…' : 'İncelemeye gönder & hazır olunca bildir'}
                      </button>
                    </div>
                  )}
                </div>
                <PreviewButton
                  file={file}
                  compact
                  onPreview={(f) => onPreview(f, `${meta.label}${outcome.cardholderName ? ` · ${outcome.cardholderName}` : ''}`)}
                />
              </div>
            </li>
          )
        })}
      </ul>

      {failed.length > 5 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[var(--radius)] border border-negative/20 bg-raised text-label font-medium text-ink transition hover:bg-hover"
        >
          {expanded ? 'Daha az göster' : `Tüm ${count(failed.length)} dosyayı göster`}
          <ChevronDown
            size={15}
            className={clsx('transition-transform duration-150', expanded && 'rotate-180')}
          />
        </button>
      )}
    </section>
  )
}
