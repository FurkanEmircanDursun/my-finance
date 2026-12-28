import { useCallback, useEffect, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CreditCard as CreditCardIcon,
  FileText,
  Share2,
  ShieldAlert,
  Upload,
  UserCheck,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Skeleton, TextInput } from '../../ui/primitives'
import { BankLogoBadge } from '../../ui/BankLogo'
import { ReconciliationBadge } from '../../ui/statements'
import { useFinancialData } from '../../store/AppStore'
import { useImport } from '../../hooks/useImport'
import { isPdfFile } from '../../ingest/validation'
import { matchesTypedCardholderName } from '../../ingest/ownership'
import { fold } from '../../core/text'
import { fullDayLabel } from '../../core/date'
import { count, money2 } from '../../core/money'
import type { ImportOutcome } from '../../domain/types'
import { FailedOutcomesPanel, PreviewButton } from './FailedOutcomesPanel'
import { ACCEPT, SUPPORTED_BANKS, formatBytes, type OnFinished } from './importUtils'

function usePicker(
  onFinished?: OnFinished,
  initialCardId?: string,
  initialFiles: File[] = [],
  autoStart = false,
  repairStatementId?: string,
) {
  const cardId = initialCardId ?? ''
  const { run, progress } = useImport()
  const [queue, setQueue] = useState<File[]>(initialFiles)
  const [sessionFiles, setSessionFiles] = useState<File[]>(initialFiles)
  const [rejected, setRejected] = useState(false)
  const autoStarted = useRef(false)
  const [reviewItems, setReviewItems] = useState<readonly ImportOutcome[] | null>(null)
  const pendingReview = useRef<((approved: boolean) => void) | null>(null)

  const requestReview = useCallback(
    (items: readonly ImportOutcome[]) =>
      new Promise<boolean>((resolve) => {
        pendingReview.current = resolve
        setReviewItems(items)
      }),
    [],
  )

  const finishReview = (approved: boolean) => {
    pendingReview.current?.(approved)
    pendingReview.current = null
    setReviewItems(null)
  }

  useEffect(() => () => { pendingReview.current?.(false) }, [])

  const onDrop = useCallback((accepted: File[], rejections: unknown[]) => {
    setRejected(rejections.length > 0)
    setQueue((prev) => [...prev, ...accepted])
  }, [])

  const dropzone = useDropzone({
    onDrop,
    accept: repairStatementId ? { 'application/pdf': ['.pdf'] } : ACCEPT,
    multiple: true,
    disabled: progress.running,
    noClick: true,
    noKeyboard: true,
  })

  const start = useCallback(async () => {
    if (progress.running) return
    const batch = [...queue]
    setSessionFiles(batch)
    const outcomes = await run(
      batch,
      cardId || undefined,
      false,
      repairStatementId,
      requestReview,
    )
    if (outcomes) {
      setQueue([])
      onFinished?.(outcomes, cardId, batch)
    }
  }, [run, queue, cardId, onFinished, progress.running, repairStatementId, requestReview])

  useEffect(() => {
    if (!autoStart || autoStarted.current || !queue.length) return
    const timer = window.setTimeout(() => {
      autoStarted.current = true
      void start()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [autoStart, queue.length, start])

  return { dropzone, queue, setQueue, sessionFiles, rejected, progress, start, reviewItems, finishReview }
}

export function ImportPicker({
  onFinished,
  primaryLabel,
  initialCardId,
  initialFiles,
  autoStart,
  repairStatementId,
  privateMode = false,
  onPreviewFile,
}: {
  onFinished?: OnFinished
  primaryLabel: string
  initialCardId?: string
  initialFiles?: File[]
  autoStart?: boolean
  repairStatementId?: string
  privateMode?: boolean
  onPreviewFile: (file: File, subtitle?: string) => void
}) {
  const { profile } = useFinancialData()
  const {
    dropzone,
    queue,
    setQueue,
    sessionFiles,
    rejected,
    progress,
    start,
    reviewItems,
    finishReview,
  } = usePicker(onFinished, initialCardId, initialFiles, autoStart, repairStatementId)
  const { getRootProps, getInputProps, isDragActive } = dropzone
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const [typedNames, setTypedNames] = useState<Record<string, string>>({})

  useEffect(() => {
    if (reviewItems) {
      setTypedNames({})
      reviewHeading.current?.focus()
    }
  }, [reviewItems])

  const fileForName = useCallback(
    (name: string) =>
      sessionFiles.find((f) => f.name === name) ?? queue.find((f) => f.name === name),
    [sessionFiles, queue],
  )

  if (reviewItems) {
    const readyItems = reviewItems.filter((item) => item.ok && item.statement)
    const dupItems = reviewItems.filter((item) => item.ok && item.alreadyImported)
    const blockedItems = reviewItems.filter((item) => !item.ok)
    const savedCardIds = new Set((profile.cards ?? []).map((card) => card.id))

    const requiredNames = Array.from(
      new Map(
        readyItems
          .flatMap((item) => item.warnings ?? [])
          .filter((w) => w.requiresExplicitConfirm && w.expectedConfirmName)
          .map((w) => [
            fold(w.expectedConfirmName!).replace(/\s+/g, ' ').trim(),
            w.expectedConfirmName!,
          ]),
      ).values(),
    )
    const allConfirmed = requiredNames.every((name) =>
      matchesTypedCardholderName(typedNames[name] ?? '', name),
    )

    return (
      <section aria-labelledby="import-review-heading" className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="import-review-heading"
              ref={reviewHeading}
              tabIndex={-1}
              className="text-title font-semibold text-ink focus:outline-none"
            >
              Kaydetmeden önce kontrol et
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="positive">{count(readyItems.length)} hazır</Badge>
              {requiredNames.length > 0 && (
                <Badge tone="negative">Onay gerekli</Badge>
              )}
              {dupItems.length > 0 && <Badge tone="neutral">{count(dupItems.length)} mevcut</Badge>}
              {blockedItems.length > 0 && <Badge tone="negative">{count(blockedItems.length)} aktarılamadı</Badge>}
            </div>
          </div>
          <p className="text-label leading-relaxed text-muted">
            Banka, kart ve dönem bilgileri otomatik eşleştirildi. İstersen her PDF’i kaydetmeden önce önizleyebilirsin.
          </p>
          {repairStatementId && (
            <p className="text-label text-muted">
              Onayladığında bu ekstrenin işlem listesi PDF’deki doğrulanmış işlemlerle güncellenir.
            </p>
          )}
        </div>

        <ul className="max-h-[42vh] space-y-2.5 overflow-y-auto pr-0.5">
          {readyItems.map((item, index) => {
            const { fileName, statement, reportedCardLast4, cardholderName, warnings } = item
            if (!statement) return null
            const file = fileForName(fileName)
            const isSavedCard = Boolean(statement.cardId && savedCardIds.has(statement.cardId))
            const hasOwnershipWarning = Boolean(warnings?.some((w) => w.requiresExplicitConfirm))
            return (
              <li
                key={`${fileName}-${index}`}
                className={clsx(
                  'space-y-2.5 rounded-[var(--radius-lg)] border p-3.5',
                  hasOwnershipWarning
                    ? 'border-negative/35 bg-negative-soft/25'
                    : 'border-line bg-sunken',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <BankLogoBadge
                        bank={statement.bank}
                        accountLabel={statement.accountLabel}
                      />
                      {reportedCardLast4 && (
                        <span className="num rounded-md border border-line bg-raised px-1.5 py-0.5 text-[11px] font-medium text-muted">
                          •••• {reportedCardLast4}
                        </span>
                      )}
                      {cardholderName && (
                        <Badge tone={hasOwnershipWarning ? 'negative' : 'positive'}>
                          {hasOwnershipWarning ? <ShieldAlert size={12} /> : <UserCheck size={12} />} {cardholderName}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-label font-medium text-ink" title={fileName}>
                      {fileName}
                    </p>
                  </div>
                  {statement.summary?.totalDebt != null && (
                    <div className="shrink-0 text-right">
                      <span className="block text-[11px] text-faint">Dönem borcu</span>
                      <strong className="num text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(statement.summary.totalDebt)}
                      </strong>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-label text-muted">
                    <ReconciliationBadge reconciliation={statement.reconciliation} privateMode={privateMode} />
                    <span>{count(statement.transactionCount)} işlem</span>
                    {statement.periodEnd && <span>· {fullDayLabel(statement.periodEnd)}</span>}
                    <span className="inline-flex items-center gap-1 rounded-md border border-line bg-raised px-2 py-0.5 text-[11px] font-medium text-muted">
                      <CreditCardIcon size={11} />
                      {isSavedCard ? 'Kayıtlı kart' : 'Yeni kart'}
                    </span>
                  </div>
                  <PreviewButton
                    file={file}
                    compact
                    onPreview={(f) =>
                      onPreviewFile(
                        f,
                        `${statement.accountLabel ?? statement.bank}${statement.periodEnd ? ` · ${fullDayLabel(statement.periodEnd)}` : ''}`,
                      )
                    }
                  />
                </div>

                {warnings && warnings.length > 0 && (
                  <div className="space-y-1.5">
                    {warnings.map((w) => (
                      <div
                        key={w.code}
                        role="alert"
                        className={clsx(
                          'flex items-start gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-label text-ink',
                          w.requiresExplicitConfirm
                            ? 'border-negative/35 bg-negative-soft/50'
                            : 'border-warning/35 bg-warning-soft/50',
                        )}
                      >
                        {w.requiresExplicitConfirm ? (
                          <ShieldAlert size={15} className="mt-0.5 shrink-0 text-negative" />
                        ) : (
                          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" />
                        )}
                        <div className="min-w-0">
                          <strong className="block font-semibold text-ink">{w.title}</strong>
                          <p className="mt-0.5 leading-relaxed text-muted">{w.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            )
          })}

          {dupItems.map((item, index) => {
            const file = fileForName(item.fileName)
            return (
              <li
                key={`dup-${item.fileName}-${index}`}
                className="flex items-center justify-between gap-2.5 rounded-[var(--radius)] border border-line bg-raised px-3.5 py-2.5 text-label"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink" title={item.fileName}>
                    {item.fileName}
                  </p>
                  <p className="mt-0.5 text-faint">
                    {item.existingMatchLabel
                      ? `${item.existingMatchLabel} ile aynı dosya (atlandı).`
                      : 'Daha önce eklenmiş (atlandı).'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <PreviewButton file={file} compact onPreview={(f) => onPreviewFile(f, 'Zaten yüklü')} />
                  <Badge tone="neutral">Mevcut</Badge>
                </div>
              </li>
            )
          })}
        </ul>

        {requiredNames.length > 0 && (
          <section
            aria-label="Farklı kart sahibi onayı"
            className="space-y-3 rounded-[var(--radius-lg)] border border-negative/40 bg-negative-soft/45 p-4"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-negative" />
              <div className="min-w-0">
                <h3 className="text-body font-semibold text-ink">
                  Başkası adına kayıtlı ekstre yüklemek üzeresiniz
                </h3>
                <p className="mt-0.5 text-label leading-relaxed text-muted">
                  Başkasına ait ekstre eklemek harcama ve analizlerinizi karıştırabilir. Buna rağmen yüklemek istiyorsanız aşağıdaki kart sahibi {requiredNames.length > 1 ? 'adlarını' : 'adını'} aynen yazın.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {requiredNames.map((expectedName, idx) => {
                const currentValue = typedNames[expectedName] ?? ''
                const matched = matchesTypedCardholderName(currentValue, expectedName)
                const inputId = `confirm-holder-${idx}`
                return (
                  <div key={expectedName} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={inputId} className="text-label text-muted">
                        Onay için yazın:{' '}
                        <strong data-selectable="true" className="select-all font-semibold text-ink">{expectedName}</strong>
                      </label>
                      {matched && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-positive">
                          <CheckCircle2 size={13} /> Ad doğrulandı
                        </span>
                      )}
                    </div>
                    <TextInput
                      id={inputId}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={expectedName}
                      value={currentValue}
                      aria-invalid={currentValue.trim().length > 0 && !matched}
                      onChange={(e) =>
                        setTypedNames((prev) => ({ ...prev, [expectedName]: e.target.value }))
                      }
                    />
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {blockedItems.length > 0 && (
          <FailedOutcomesPanel
            failed={blockedItems}
            fileForName={fileForName}
            onPreview={onPreviewFile}
          />
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" className="flex-1" onClick={() => finishReview(false)}>
            Dosyalara dön
          </Button>
          <Button
            type="button"
            variant="primary"
            className="flex-1"
            disabled={!allConfirmed}
            onClick={() => allConfirmed && finishReview(true)}
          >
            {repairStatementId
              ? 'Onayla ve güncelle'
              : requiredNames.length > 0
                ? 'Yine de yükle ve kaydet'
                : `${count(readyItems.length)} ekstreyi kaydet`}
          </Button>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      <div {...getRootProps({ className: 'import-dropzone', 'data-dragging': isDragActive || undefined })}>
        <input {...getInputProps({ 'aria-label': 'Ekstre dosyası' })} />
        {progress.running ? (
          <div className="import-progress" role="status">
            <strong>{progress.fileName}</strong>
            <span>{progress.message}</span>
            <Skeleton className="mx-auto mt-2 h-2 w-48 rounded-full" />
            {progress.total > 1 && (
              <span>
                Dosya {progress.done + 1} / {progress.total}
              </span>
            )}
          </div>
        ) : (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-border bg-accent-soft text-accent-text">
              <Upload size={20} />
            </span>
            <Button type="button" variant="primary" onClick={dropzone.open}>
              Dosya seç
            </Button>
            <p className="text-label text-muted">
              {isDragActive
                ? 'Ekstreni şimdi bırak'
                : repairStatementId
                  ? 'Bankanın özgün PDF ekstresini seç'
                  : 'PDF, TXT veya CSV sürükleyip bırak · Banka ve çoklu kartlar otomatik tanınır'}
            </p>
          </>
        )}
      </div>

      {!repairStatementId && !progress.running && queue.length === 0 && (
        <div className="space-y-3 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
          <div className="flex items-start gap-2.5 text-label text-muted">
            <Share2 size={15} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
            <p className="m-0 leading-relaxed">
              <strong className="font-semibold text-ink">iOS ve Android kısayolu:</strong> Bankacılık
              uygulamasında PDF ekstreni açıp <strong className="font-semibold text-ink">Paylaş → Neta</strong>{' '}
              seçtiğinde dosya doğrudan bu ekrana aktarılır.
            </p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="mb-2 text-label font-medium text-ink">
              Desteklenen 10 banka ve dosya biçimi
            </p>
            <ul className="flex flex-wrap gap-1.5" aria-label="Desteklenen bankalar">
              {SUPPORTED_BANKS.map((bank) => (
                <li
                  key={bank}
                  className="rounded-full border border-line bg-sunken px-2.5 py-1 text-micro font-medium text-muted"
                >
                  {bank}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {rejected && (
        <p role="alert" className="flex items-center gap-2 text-label font-medium text-negative">
          <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
          {repairStatementId
            ? 'Bu adımda yalnızca PDF seçebilirsin.'
            : 'Yalnızca PDF, TXT ve CSV okunabilir.'}
        </p>
      )}

      {queue.length > 0 && !progress.running && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-label font-medium text-muted">
              Seçilen dosyalar ({count(queue.length)})
            </span>
            {queue.length > 1 && (
              <button
                type="button"
                onClick={() => setQueue([])}
                className="min-h-11 text-label font-medium text-faint transition hover:text-negative"
              >
                Tümünü temizle
              </button>
            )}
          </div>

          <div className="max-h-[38vh] space-y-2 overflow-y-auto pr-0.5">
            {queue.map((file, index) => {
              const pdf = isPdfFile(file)
              return (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between gap-2.5 rounded-[var(--radius)] border border-line bg-sunken px-3.5 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={clsx(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold',
                        pdf
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-raised text-muted',
                      )}
                    >
                      {pdf ? 'PDF' : <FileText size={14} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-body font-medium text-ink" title={file.name}>
                        {file.name}
                      </span>
                      {formatBytes(file.size) && (
                        <span className="block text-[11px] text-faint">{formatBytes(file.size)}</span>
                      )}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <PreviewButton
                      file={file}
                      compact
                      onPreview={(f) => onPreviewFile(f, formatBytes(f.size) || undefined)}
                    />
                    <button
                      type="button"
                      aria-label={`${file.name} dosyasını kaldır`}
                      onClick={() => setQueue((prev) => prev.filter((_, i) => i !== index))}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-faint transition hover:bg-hover hover:text-ink"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <Button variant="primary" className="w-full" onClick={start}>
            {primaryLabel}
          </Button>
        </div>
      )}
    </div>
  )
}
