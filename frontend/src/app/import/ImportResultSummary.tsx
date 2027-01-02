import { useState, type RefObject } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  ShieldBan,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button } from '../../ui/primitives'
import { BankLogoBadge } from '../../ui/BankLogo'
import { ReconciliationBadge } from '../../ui/statements'
import { count, money2 } from '../../core/money'
import type { ImportOutcome, Statement } from '../../domain/types'
import { legacyCardKey } from '../../domain/cardLifecycle'
import { SaveImportedCardOffer } from '../SaveImportedCardOffer'
import { FailedOutcomesPanel, PreviewButton } from './FailedOutcomesPanel'
import { errorMeta } from './importUtils'

export function ImportResultSummary({
  result,
  imported,
  offers,
  fileForName,
  resultHeading,
  privateMode = false,
  showPostImportProOffer = false,
  showStoreReviewOffer = false,
  onRequestStoreReview,
  onDismissStoreReview,
  onOpenPaywall,
  onPreviewFile,
  onForceImport,
  forceImporting = false,
  onOpenStatement,
  onDismissOffer,
  onUploadMore,
  onClose,
}: {
  result: readonly ImportOutcome[]
  imported: readonly Statement[]
  offers: readonly Statement[]
  fileForName: (name: string) => File | undefined
  resultHeading: RefObject<HTMLParagraphElement>
  privateMode?: boolean
  showPostImportProOffer?: boolean
  showStoreReviewOffer?: boolean
  onRequestStoreReview?: () => void
  onDismissStoreReview?: () => void
  onOpenPaywall?: () => void
  onPreviewFile: (file: File, subtitle?: string) => void
  onForceImport?: (file: File) => void | Promise<void>
  forceImporting?: boolean
  onOpenStatement: (statementId: string) => void
  onDismissOffer: (statement: Statement) => void
  onUploadMore: () => void
  onClose: () => void
}) {
  const [showAllDuplicates, setShowAllDuplicates] = useState(false)

  const added = result.reduce((sum, o) => sum + o.added, 0)
  const refreshed = result.some((outcome) => Boolean(outcome.removed))
  const failed = result.filter((o) => !o.ok)
  const alreadyImportedOutcomes = result.filter((o) => o.ok && o.alreadyImported)
  const newOutcomes = result.filter((o) => o.ok && !o.alreadyImported)
  const hasEmptyStatement = result.some((outcome) => outcome.ok && outcome.statement?.transactionCount === 0)

  const allFailed = failed.length === result.length
  const allOwnershipBlocked =
    allFailed && failed.every((o) => errorMeta(o.errorCode, o.error).isOwnership)
  const allAlready =
    alreadyImportedOutcomes.length === result.length && failed.length === 0
  const hasPartialError = failed.length > 0 && !allFailed
  const tone = allFailed
    ? 'negative'
    : hasPartialError
      ? 'warning'
      : added > 0 || refreshed || hasEmptyStatement
        ? 'positive'
        : 'neutral'

  const title = allOwnershipBlocked
    ? 'Başka bir kişiye ait ekstre engellendi'
    : allFailed
      ? 'Dosyalar aktarılamadı'
      : refreshed
        ? 'Ekstre güncellendi'
        : added > 0
          ? `${count(added)} yeni işlem aktarıldı`
          : hasEmptyStatement
            ? 'Harcamasız ekstre kaydedildi'
            : allAlready
              ? 'Tüm dosyalar zaten güncel'
              : 'Yeni işlem bulunamadı'

  const subtitle = allOwnershipBlocked
    ? 'Neta yalnızca senin adına kayıtlı ekstreleri kabul eder.'
    : allFailed
      ? 'Aşağıdaki dosyalardaki nedenleri inceleyip PDF önizleme ile kontrol edebilirsin.'
      : allAlready
        ? `${count(alreadyImportedOutcomes.length)} dosya daha önce Neta’ya eklenmiş; mükerrer kayıt oluşturulmadı.`
        : hasEmptyStatement
          ? 'Bu dönemde harcama yok. Ekstrenin kesim tarihi kayıtlara eklendi.'
          : `${count(result.length)} dosya işlendi${alreadyImportedOutcomes.length > 0 ? ` · ${count(alreadyImportedOutcomes.length)} zaten yüklüydü` : ''}${failed.length > 0 ? ` · ${count(failed.length)} aktarılamadı` : ''}.`

  return (
    <div className="space-y-4">
      <div
        className={clsx(
          'space-y-3.5 rounded-[var(--radius-lg)] border p-4',
          tone === 'positive' && 'border-accent-border bg-accent-soft/60',
          tone === 'warning' && 'border-warning/30 bg-warning-soft/50',
          tone === 'negative' && 'border-negative/30 bg-negative-soft/60',
          tone === 'neutral' && 'border-line bg-sunken',
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={clsx(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
              tone === 'positive' && 'border-accent-border bg-accent/15 text-accent-text',
              tone === 'warning' && 'border-warning/30 bg-warning-soft text-warning',
              tone === 'negative' && 'border-negative/30 bg-negative-soft text-negative',
              tone === 'neutral' && 'border-line bg-raised text-accent-text',
            )}
          >
            {allOwnershipBlocked ? (
              <ShieldBan size={20} />
            ) : tone === 'positive' ? (
              <CheckCircle2 size={20} />
            ) : tone === 'warning' ? (
              <AlertTriangle size={20} />
            ) : tone === 'negative' ? (
              <XCircle size={20} />
            ) : (
              <CheckCheck size={20} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p
              ref={resultHeading}
              tabIndex={-1}
              className="text-title font-semibold text-ink focus:outline-none"
            >
              {title}
            </p>
            <p className="mt-0.5 text-label leading-relaxed text-muted">{subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-[var(--radius)] border border-line bg-raised px-2.5 py-2 sm:px-3">
            <span className="block truncate text-label font-medium text-faint">
              Yeni işlem
            </span>
            <strong
              className={clsx(
                'num mt-0.5 block text-body font-semibold',
                added > 0 ? 'text-positive' : 'text-ink',
              )}
            >
              {count(added)}
            </strong>
          </div>
          <div className="min-w-0 rounded-[var(--radius)] border border-line bg-raised px-2.5 py-2 sm:px-3">
            <span className="block truncate text-label font-medium text-faint">
              Zaten yüklü
            </span>
            <strong className="num mt-0.5 block text-body font-semibold text-ink">
              {count(alreadyImportedOutcomes.length)}
            </strong>
          </div>
          <div className="min-w-0 rounded-[var(--radius)] border border-line bg-raised px-2.5 py-2 sm:px-3">
            <span className="block truncate text-label font-medium text-faint">
              Aktarılamayan
            </span>
            <strong
              className={clsx(
                'num mt-0.5 block text-body font-semibold',
                failed.length > 0 ? 'text-negative' : 'text-muted',
              )}
            >
              {count(failed.length)}
            </strong>
          </div>
        </div>
      </div>

      {newOutcomes.length > 0 && (
        <ul className="space-y-2.5">
          {newOutcomes.map((outcome, index) => {
            const file = fileForName(outcome.fileName)
            return (
              <li
                key={index}
                className="space-y-2.5 rounded-[var(--radius-lg)] border border-line bg-sunken p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {outcome.statement && (
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <BankLogoBadge
                          bank={outcome.statement.bank}
                          accountLabel={outcome.statement.accountLabel}
                        />
                        {outcome.cardholderName && (
                          <Badge tone="positive">
                            <UserCheck size={11} /> {outcome.cardholderName}
                          </Badge>
                        )}
                      </div>
                    )}
                    <p className="break-words text-body font-medium text-ink">
                      {outcome.statement?.label ?? outcome.fileName}
                    </p>
                    <p className="mt-0.5 text-label text-muted">
                      {count(outcome.added)} yeni işlem
                      {outcome.duplicates > 0 && ` · ${count(outcome.duplicates)} zaten vardı`}
                      {outcome.removed ? ` · ${count(outcome.removed)} eski kayıt güncellendi` : null}
                    </p>
                  </div>
                  {outcome.statement?.summary?.totalDebt != null && (
                    <div className="shrink-0 text-right">
                      <span className="block text-[11px] text-faint">Dönem borcu</span>
                      <strong className="num text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(outcome.statement.summary.totalDebt)}
                      </strong>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                  <ReconciliationBadge reconciliation={outcome.statement?.reconciliation} privateMode={privateMode} />
                  <div className="flex items-center gap-2">
                    <PreviewButton
                      file={file}
                      compact
                      onPreview={(f) => onPreviewFile(f, outcome.statement?.label)}
                    />
                    {outcome.statement && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onOpenStatement(outcome.statement!.id)}
                      >
                        Ekstreyi aç <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {alreadyImportedOutcomes.length > 0 && (
        <section className="space-y-2 rounded-[var(--radius-lg)] border border-line bg-sunken p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="flex items-center gap-2 text-label font-medium text-ink">
              <FileCheck2 size={15} className="text-accent-text" />
              Daha önce eklenen dosyalar
            </span>
            <Badge tone="neutral">{count(alreadyImportedOutcomes.length)} dosya</Badge>
          </div>
          <ul className="divide-y divide-line rounded-[var(--radius)] border border-line bg-raised">
            {(showAllDuplicates
              ? alreadyImportedOutcomes
              : alreadyImportedOutcomes.slice(0, 4)
            ).map((outcome, index) => {
              const file = fileForName(outcome.fileName)
              return (
                <li
                  key={`${outcome.fileName}-${index}`}
                  className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-label"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText size={14} className="shrink-0 text-faint" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink" title={outcome.fileName}>
                        {outcome.fileName}
                      </span>
                      {outcome.existingMatchLabel && (
                        <span className="block truncate text-[11px] text-faint">
                          Eşleşen kayıt: {outcome.existingMatchLabel}
                        </span>
                      )}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <PreviewButton
                      file={file}
                      compact
                      onPreview={(f) => onPreviewFile(f, outcome.existingMatchLabel)}
                    />
                    <span className="rounded-md border border-line bg-sunken px-2 py-0.5 text-[11px] font-medium text-muted">
                      Zaten mevcut
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          {alreadyImportedOutcomes.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllDuplicates((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius)] text-label font-medium text-accent-text hover:bg-hover"
            >
              {showAllDuplicates
                ? 'Daha az göster'
                : `Tüm ${count(alreadyImportedOutcomes.length)} dosyayı göster`}
              <ChevronDown
                size={15}
                className={clsx('transition-transform duration-150', showAllDuplicates && 'rotate-180')}
              />
            </button>
          )}
        </section>
      )}

      <FailedOutcomesPanel
        failed={failed}
        fileForName={fileForName}
        onPreview={onPreviewFile}
        onForceImport={onForceImport}
        forceImporting={forceImporting}
      />

      {offers.map((statement) => (
        <SaveImportedCardOffer
          key={statement.id}
          statement={statement}
          relatedStatements={imported.filter((item) =>
            statement.cardId
              ? item.cardId === statement.cardId
              : !item.cardId &&
                legacyCardKey(item.bank, item.accountLabel ?? item.bank) ===
                  legacyCardKey(statement.bank, statement.accountLabel ?? statement.bank),
          )}
          onFinished={() => onDismissOffer(statement)}
        />
      ))}

      {showStoreReviewOffer && onRequestStoreReview && onDismissStoreReview && newOutcomes.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-line bg-raised px-4 py-3.5"
          role="region"
          aria-label="Mağaza değerlendirmesi"
        >
          <div className="min-w-0 flex-1">
            <p className="text-body font-medium text-ink">Mutabakatın tamamlandı</p>
            <p className="mt-0.5 text-label text-muted">
              Neta işini kolaylaştırıyorsa mağazada kısa bir değerlendirme bırakabilirsin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onDismissStoreReview}>
              Şimdi değil
            </Button>
            <Button size="sm" onClick={onRequestStoreReview}>
              Değerlendir
            </Button>
          </div>
        </div>
      )}

      {showPostImportProOffer && onOpenPaywall && newOutcomes.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-line bg-raised px-4 py-3.5"
          role="region"
          aria-label="Neta Pro bilgisi"
        >
          <div className="min-w-0 flex-1">
            <p className="text-body font-medium text-ink">Ekstren mutabakatla doğrulandı</p>
            <p className="mt-0.5 text-label text-muted">
              Sınırsız kart, etkileşimli nakit akışı ve faiz radarı için istediğin zaman Neta Pro’yu inceleyebilirsin.
            </p>
          </div>
          <Button size="sm" onClick={onOpenPaywall}>
            Neta Pro’yu incele
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button className="flex-1" onClick={onUploadMore}>
          <Upload size={15} /> Başka dosya yükle
        </Button>
        <Button variant="primary" className="flex-1" onClick={onClose}>
          Bitti
        </Button>
      </div>
    </div>
  )
}
