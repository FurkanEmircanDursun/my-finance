import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { clsx } from 'clsx'
import { FlowScreen } from '../ui/Modal'
import { PdfPreviewModal } from '../ui/PdfPreview'
import { useSheets } from './sheets'
import { useRuntimeOps } from './UpdateGate'
import { useFinancialData } from '../store/AppStore'
import { useBilling } from '../billing/BillingContext'
import { todayKey } from '../core/date'
import type { ImportOutcome } from '../domain/types'
import { importedCardDraft, legacyCardKey } from '../domain/cardLifecycle'
import { filterActiveBankNotices } from '../platform/remoteConfigSchema'
import { LegalLink } from './legalLinks'
import { ImportPicker } from './import/ImportPicker'
import { ImportResultSummary } from './import/ImportResultSummary'
import type { OnFinished } from './import/importUtils'
import { useImport } from '../hooks/useImport'
import {
  dismissStoreReviewPrompt,
  requestNativeStoreReview,
  shouldOfferStoreReview,
} from '../platform/storeReview'
import '../styles/cards.css'

export function ImportSheet({
  open,
  onClose,
  initialCardId,
  sharedFiles,
  repairStatementId,
  privateMode = false,
}: {
  open: boolean
  onClose: () => void
  initialCardId?: string
  sharedFiles?: File[]
  repairStatementId?: string
  privateMode?: boolean
}) {
  const { statements, profile } = useFinancialData()
  const { run: runImport, progress: overrideProgress } = useImport()
  const { openStatement, openPaywall } = useSheets()
  const { isPro, policy, canImportStatementThisMonth } = useBilling()
  const { ops, currentBuild } = useRuntimeOps()
  const activeBankNotices = useMemo(
    () => filterActiveBankNotices(ops.bankNotices, currentBuild),
    [ops.bankNotices, currentBuild],
  )
  const currentMonth = todayKey().slice(0, 7)
  const importLocked = !repairStatementId && !canImportStatementThisMonth(statements, currentMonth)
  const [result, setResult] = useState<ImportOutcome[] | null>(null)
  const [resultFiles, setResultFiles] = useState<readonly File[]>([])
  const [previewTarget, setPreviewTarget] = useState<{ file: File; subtitle?: string } | null>(null)
  const [dismissedOffers, setDismissedOffers] = useState<string[]>([])
  const [offeredStatements, setOfferedStatements] = useState<NonNullable<ImportOutcome['statement']>[]>([])
  const [reviewShared, setReviewShared] = useState(false)
  const [showStoreReview, setShowStoreReview] = useState(false)
  const [lastCardId, setLastCardId] = useState<string>()
  const resultHeading = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!open) {
      setResult(null)
      setResultFiles([])
      setPreviewTarget(null)
      setDismissedOffers([])
      setOfferedStatements([])
      setReviewShared(false)
      setShowStoreReview(false)
      setLastCardId(undefined)
    }
  }, [open])

  useEffect(() => {
    if (open && result) resultHeading.current?.focus({ preventScroll: true })
  }, [open, result])

  const fileForName = useCallback(
    (name: string) => resultFiles.find((f) => f.name === name),
    [resultFiles],
  )

  const imported =
    result?.flatMap((outcome) =>
      outcome.ok && outcome.statement
        ? [statements.find((statement) => statement.id === outcome.statement!.id) ?? outcome.statement]
        : [],
    ) ?? []

  const offers = [
    ...new Map(
      offeredStatements
        .filter((statement) => !dismissedOffers.includes(statement.id))
        .map((statement) => [
          statement.cardId ?? legacyCardKey(statement.bank, statement.accountLabel ?? statement.bank),
          statement,
        ]),
    ).values(),
  ]

  const finished: OnFinished = (outcomes, cardId, files) => {
    setLastCardId(cardId)
    setResultFiles(files)
    setResult(outcomes)
    const savedIds = (profile.cards ?? []).map((card) => card.id)
    setOfferedStatements(
      outcomes.flatMap((outcome) =>
        outcome.ok &&
        outcome.statement &&
        importedCardDraft(outcome.statement, profile.archivedCards ?? [], savedIds)
          ? [outcome.statement]
          : [],
      ),
    )
    setShowStoreReview(
      shouldOfferStoreReview({
        statements,
        latestOutcomes: outcomes,
        enabled: ops.flags.storeReviewEnabled,
        minReconciled: ops.flags.storeReviewMinReconciled,
      }),
    )
  }

  const handleForceImport = useCallback(
    async (file: File) => {
      const outcomes = await runImport(
        [file],
        lastCardId ?? initialCardId,
        false,
        undefined,
        undefined,
        true,
      )
      if (!outcomes?.length) return
      const nextOutcome = outcomes[0]
      setResult((prev) => {
        if (!prev) return outcomes
        const idx = prev.findIndex((item) => !item.ok && item.fileName === file.name)
        if (idx === -1) return [...prev, nextOutcome]
        const copy = [...prev]
        copy[idx] = nextOutcome
        return copy
      })
      if (nextOutcome.ok && nextOutcome.statement) {
        const savedIds = (profile.cards ?? []).map((card) => card.id)
        if (importedCardDraft(nextOutcome.statement, profile.archivedCards ?? [], savedIds)) {
          setOfferedStatements((prev) => [...prev, nextOutcome.statement!])
        }
      }
    },
    [initialCardId, lastCardId, profile.archivedCards, profile.cards, runImport],
  )

  return (
    <>
      <FlowScreen
        open={open}
        onClose={onClose}
        title={sharedFiles ? 'Neta’ya gönderilen ekstre' : 'Ekstre yükle'}
        size="wide"
      >
        <div className="mb-4 rounded-[var(--radius)] bg-sunken px-3.5 text-label text-muted">
          <p className="pt-3">Ekstre cihazında okunur ve açık rızanla paylaşılır. Onayladığın kayıtlar hesabınla eşitlenir. Tam kart numarası, CVV veya banka şifresi ekleme.</p>
          <LegalLink document="privacy" />
        </div>
        {activeBankNotices.length > 0 && (
          <div className="mb-4 space-y-2" role="region" aria-label="Banka ekstre duyuruları">
            {activeBankNotices.map((notice) => (
              <div
                key={`${notice.bank}-${notice.title}`}
                role="status"
                className={clsx(
                  'flex items-start gap-2.5 rounded-[var(--radius)] border px-3.5 py-2.5 text-label',
                  notice.severity === 'warning'
                    ? 'border-warning/35 bg-warning-soft/50 text-ink'
                    : 'border-accent-border bg-accent-soft text-accent-text',
                )}
              >
                {notice.severity === 'warning' ? (
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
                ) : (
                  <Info size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <strong className="block font-semibold">
                    {notice.bank}: {notice.title}
                  </strong>
                  <p className="mt-0.5 leading-relaxed opacity-90">{notice.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {result ? (
          <ImportResultSummary
            result={result}
            imported={imported}
            offers={offers}
            fileForName={fileForName}
            resultHeading={resultHeading}
            privateMode={privateMode}
            showPostImportProOffer={!isPro && policy.enforcementEnabled && policy.postImportOfferEnabled}
            showStoreReviewOffer={showStoreReview}
            onRequestStoreReview={() => {
              setShowStoreReview(false)
              void requestNativeStoreReview()
            }}
            onDismissStoreReview={() => {
              setShowStoreReview(false)
              dismissStoreReviewPrompt(false)
            }}
            onOpenPaywall={() => {
              onClose()
              openPaywall('post_import')
            }}
            onPreviewFile={(file, subtitle) => setPreviewTarget({ file, subtitle })}
            onForceImport={handleForceImport}
            forceImporting={overrideProgress.running}
            onOpenStatement={(statementId) => {
              onClose()
              openStatement(statementId)
            }}
            onDismissOffer={(statement) =>
              setDismissedOffers((previous) => [
                ...previous,
                ...imported
                  .filter((item) =>
                    statement.cardId ? item.cardId === statement.cardId : item.id === statement.id,
                  )
                  .map((item) => item.id),
              ])
            }
            onUploadMore={() => {
              setReviewShared(true)
              setResult(null)
            }}
            onClose={onClose}
          />
        ) : importLocked ? (
          <div className="neta-surface space-y-3 p-5" role="region" aria-label="Aylık ekstre sınırı">
            <h2 className="text-title font-semibold text-ink">Bu ayın ücretsiz ekstre sınırına ulaştın</h2>
            <p className="text-body text-muted">
              Ücretsiz planda takvim ayı başına {policy.freeMaxMonthlyStatements} yeni PDF/CSV ekstre aktarılabilir. Mevcut ekstrelerini düzeltmeye devam edebilir veya sınırsız aktarım için Neta Pro’ya geçebilirsin.
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => openPaywall('import_limit')}
            >
              Neta Pro’yu incele
            </button>
          </div>
        ) : (
          <ImportPicker
            primaryLabel="Dosyaları incele"
            onFinished={finished}
            onPreviewFile={(file, subtitle) => setPreviewTarget({ file, subtitle })}
            initialCardId={lastCardId ?? initialCardId}
            initialFiles={sharedFiles}
            autoStart={Boolean(sharedFiles?.length) && !reviewShared}
            repairStatementId={repairStatementId}
            privateMode={privateMode}
          />
        )}
      </FlowScreen>

      <PdfPreviewModal
        file={previewTarget?.file ?? null}
        subtitle={previewTarget?.subtitle}
        onClose={() => setPreviewTarget(null)}
      />
    </>
  )
}
