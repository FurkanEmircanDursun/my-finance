import { useCallback, useEffect, useRef, useState } from 'react'
import { FlowScreen } from '../ui/Modal'
import { PdfPreviewModal } from '../ui/PdfPreview'
import { useSheets } from './sheets'
import { useFinancialData } from '../store/AppStore'
import type { ImportOutcome } from '../domain/types'
import { importedCardDraft, legacyCardKey } from '../domain/cardLifecycle'
import { LegalLink } from './legalLinks'
import { ImportPicker } from './import/ImportPicker'
import { ImportResultSummary } from './import/ImportResultSummary'
import type { OnFinished } from './import/importUtils'
import '../styles/cards.css'

export function ImportSheet({
  open,
  onClose,
  initialCardId,
  sharedFiles,
  repairStatementId,
}: {
  open: boolean
  onClose: () => void
  initialCardId?: string
  sharedFiles?: File[]
  repairStatementId?: string
}) {
  const { statements, profile } = useFinancialData()
  const { openStatement } = useSheets()
  const [result, setResult] = useState<ImportOutcome[] | null>(null)
  const [resultFiles, setResultFiles] = useState<readonly File[]>([])
  const [previewTarget, setPreviewTarget] = useState<{ file: File; subtitle?: string } | null>(null)
  const [dismissedOffers, setDismissedOffers] = useState<string[]>([])
  const [offeredStatements, setOfferedStatements] = useState<NonNullable<ImportOutcome['statement']>[]>([])
  const [reviewShared, setReviewShared] = useState(false)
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
  }

  return (
    <>
      <FlowScreen
        open={open}
        onClose={onClose}
        title={sharedFiles ? 'Mizan’a gönderilen ekstre' : 'Ekstre yükle'}
        size="wide"
      >
        <div className="mb-4 rounded-[var(--radius)] bg-sunken px-3.5 text-label text-muted">
          <p className="pt-3">Ekstre cihazında okunur ve açık rızanla paylaşılır. Onayladığın kayıtlar hesabınla eşitlenir. Tam kart numarası, CVV veya banka şifresi ekleme.</p>
          <LegalLink document="privacy" />
        </div>
        {result ? (
          <ImportResultSummary
            result={result}
            imported={imported}
            offers={offers}
            fileForName={fileForName}
            resultHeading={resultHeading}
            onPreviewFile={(file, subtitle) => setPreviewTarget({ file, subtitle })}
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
        ) : (
          <ImportPicker
            primaryLabel="Dosyaları incele"
            onFinished={finished}
            onPreviewFile={(file, subtitle) => setPreviewTarget({ file, subtitle })}
            initialCardId={lastCardId ?? initialCardId}
            initialFiles={sharedFiles}
            autoStart={Boolean(sharedFiles?.length) && !reviewShared}
            repairStatementId={repairStatementId}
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
