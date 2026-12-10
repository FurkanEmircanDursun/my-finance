import { useMemo, useState } from 'react'
import { clsx } from 'clsx'
import { ArrowLeft, ChevronDown, FileText, Trash2, Upload, UserCheck } from 'lucide-react'
import { useSheets } from '../app/sheets'
import { cardBankFromName, legacyCardKey } from '../domain/cardLifecycle'
import { Badge, Button, Empty } from '../ui/primitives'
import { CategoryBadge } from '../ui/CategoryIcon'
import { LedgerEquation, carriedSentence } from '../ui/ledger'
import { RewardsCard } from '../ui/rewards'
import { SummaryFacts } from '../ui/statements'
import { StatementDelete } from '../ui/StatementDelete'
import { MoneyValue } from '../ui/MoneyValue'
import { count, money2 } from '../core/money'
import { dayLabel, fullDayLabel } from '../core/date'
import { categoryLabel } from '../domain/categories'
import { buildLedger, type LedgerSection } from '../analytics/ledger'
import { buildRewards } from '../analytics/rewards'
import { useStore } from '../store/AppStore'
import { cardOf, type Transaction } from '../domain/types'

export function StatementView({
  statementId,
  onBack,
  privateMode = false,
}: {
  statementId: string
  onBack: () => void
  privateMode?: boolean
}) {
  const { state } = useStore()
  const { openImport } = useSheets()
  const [deleting, setDeleting] = useState(false)
  const statement = state.statements.find((item) => item.id === statementId)

  const ledger = useMemo(
    () => (statement ? buildLedger(statement, state.transactions) : null),
    [statement, state.transactions],
  )
  const rewards = useMemo(
    () => (statement ? buildRewards({ statements: [statement], transactions: state.transactions }) : null),
    [statement, state.transactions],
  )

  const back = (
    <button type="button" className="card-back-button" onClick={onBack}>
      <ArrowLeft size={17} aria-hidden="true" /> Geri dön
    </button>
  )

  if (!statement || !ledger) {
    return (
      <div className="statement-page">
        <Empty
          icon={<FileText size={24} />}
          title="Ekstre bulunamadı"
          description="Bu kayıt silinmiş veya henüz cihazına eşitlenmemiş olabilir. Kartından başka bir ekstre seçebilirsin."
          action={<Button onClick={onBack}>Geri dön</Button>}
        />
      </div>
    )
  }

  const range =
    statement.periodStart && statement.periodEnd
      ? `${dayLabel(statement.periodStart)} – ${fullDayLabel(statement.periodEnd)}`
      : statement.periodEnd
        ? fullDayLabel(statement.periodEnd)
        : null
  const sentence = ledger.status === 'match' ? carriedSentence(ledger.previousBalance, ledger.payments) : null
  const cardId =
    statement.cardId ??
    (cardBankFromName(statement.bank) ? legacyCardKey(statement.bank, cardOf(statement)) : undefined)
  const difference = ledger.status === 'mismatch' ? ledger.delta : null
  const status =
    ledger.status === 'match'
      ? 'Doğrulandı'
      : difference !== null
        ? 'Tutarlar uyuşmuyor'
        : 'Doğrulanamadı'
  const retry = (
    <Button type="button" onClick={() => openImport(cardId, statement.id)}>
      <Upload size={15} aria-hidden="true" /> PDF ile düzelt
    </Button>
  )

  return (
    <div className="statement-page">
      {back}
      <header className="statement-heading">
        <div className="min-w-0">
          <h1 className="max-md:sr-only">Ekstre detayı</h1>
          <p className="statement-heading__meta">
            {ledger.card}
            {range && <> · {range}</>}
          </p>
          {statement.cardholderName && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="neutral">
                <UserCheck size={12} aria-hidden="true" /> {statement.cardholderName}
              </Badge>
            </div>
          )}
        </div>
        <details className="statement-details statement-actions">
          <summary>
            Yönet <ChevronDown size={15} aria-hidden="true" />
          </summary>
          <div className="flex flex-wrap gap-2 pt-2">
            {ledger.status === 'match' && retry}
            <Button type="button" variant="danger" onClick={() => setDeleting(true)}>
              <Trash2 size={15} aria-hidden="true" /> Ekstreyi sil
            </Button>
          </div>
        </details>
      </header>

      <StatementDelete
        statementId={deleting ? statement.id : undefined}
        onClose={() => setDeleting(false)}
        onDeleted={onBack}
      />

      <section className="statement-hero" aria-label="Ekstre özeti">
        <dl>
          <div>
            <dt>Bankanın dönem borcu</dt>
            <dd className="statement-debt">
              {ledger.printedDebt === null ? (
                <span className="num">—</span>
              ) : (
                <MoneyValue value={ledger.printedDebt} privateMode={privateMode} />
              )}
            </dd>
          </div>
          <div>
            <dt>Son ödeme tarihi</dt>
            <dd>{statement.dueDate ? fullDayLabel(statement.dueDate) : 'Okunamadı'}</dd>
          </div>
          <div>
            <dt>Doğrulama durumu</dt>
            <dd className={`statement-status statement-status--${ledger.status}`}>{status}</dd>
          </div>
        </dl>
        {ledger.status !== 'match' && (
          <div className="statement-recovery">
            <p>
              {difference !== null ? (
                <>
                  Kaydedilen harcama, bankanın ekstrede bildirdiği harcamadan{' '}
                  <strong className="num" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : money2(Math.abs(difference))}
                  </strong>{' '}
                  {difference > 0 ? 'fazla' : 'eksik'}.
                </>
              ) : (
                'Bankanın karşılaştırma için gereken tutarları bu ekstrede okunamadı.'
              )}
            </p>
            {retry}
          </div>
        )}
      </section>

      <div className="statement-body">
        <section className="statement-rows" aria-labelledby="statement-rows-title">
          <div className="workspace-section-heading">
            <h2 id="statement-rows-title">Ekstre hareketleri</h2>
            <span>{count(ledger.rowCount)} satır</span>
          </div>
          {ledger.sections.length === 0 && (
            <p className="workspace-empty-line">
              Bu ekstrede harcama veya ödeme satırı yok.
              {ledger.status === 'match' && ' PDF’yi yeniden okumak için ekstre yönetimini aç.'}
            </p>
          )}
          {ledger.sections.map((section) => (
            <Section key={section.id} section={section} privateMode={privateMode} />
          ))}

          <div className="neta-surface flex flex-wrap items-baseline justify-between gap-2 p-4 sm:gap-3">
            <span className="min-w-0 text-body font-medium text-ink">
              Dönem harcamaları
              <span className="ml-2 text-label font-normal text-faint">
                {ledger.sections
                  .filter((s) => s.sign !== 0)
                  .map((s) => `${s.sign > 0 ? '+' : '−'} ${s.label.toLocaleLowerCase('tr')}`)
                  .join(' ')
                  .replace(/^\+ /, '')}
              </span>
            </span>
            <span className="num break-all text-title font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
              {privateMode ? '••••' : money2(ledger.charges)}
            </span>
          </div>
        </section>

        <aside className="statement-aside" aria-label="Hesap ve ekstre bilgileri">
          <details className="statement-details">
            <summary>
              Ekstre hesabı <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div>
              <LedgerEquation
                previousBalance={ledger.previousBalance}
                payments={ledger.payments}
                charges={ledger.charges}
                printedDebt={ledger.printedDebt}
                rowCount={ledger.rowCount}
                privateMode={privateMode}
              />
              {sentence && !privateMode && <p className="mt-3 text-label leading-relaxed text-muted">{sentence}</p>}
            </div>
          </details>

          {rewards && rewards.programmes.length > 0 && (
            <section className="space-y-3 border-t border-line pt-3">
              <p className="text-label text-muted">
                Bonus ve puan hareketleri borç veya harcama hesabına dahil edilmez.
              </p>
              {rewards.programmes.map((programme) => (
                <RewardsCard
                  key={`${programme.bank}|${programme.programme}`}
                  programme={programme}
                  privateMode={privateMode}
                />
              ))}
            </section>
          )}

          {statement.summary && (
            <details className="statement-details border-t border-line pt-2">
              <summary>
                Ekstre bilgileri <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <div>
                <SummaryFacts summary={statement.summary} showLoyalty={false} privateMode={privateMode} />
              </div>
            </details>
          )}
        </aside>
      </div>
    </div>
  )
}

function Section({ section, privateMode = false }: { section: LedgerSection; privateMode?: boolean }) {
  const prefix = section.sign > 0 ? '+' : section.sign < 0 ? '−' : ''
  return (
    <section className="statement-lines">
      <header>
        <h3 className="text-title font-semibold text-ink">
          {section.label}
          <span className="ml-2 text-label font-normal text-faint">{count(section.count)} satır</span>
        </h3>
        <span className="num break-all text-right text-title font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
          {privateMode ? '••••' : `${prefix}${money2(section.total)}`}
        </span>
      </header>
      {section.sign === 0 && (
        <p className="px-2 pt-2 text-label text-faint">
          Önceki dönemin borcunu kapatır; harcama sayılmaz.
        </p>
      )}
      <ul className="mizan-scroll-box mizan-scroll-box--lg">
        {section.rows.map((tx) => (
          <Row key={tx.id} tx={tx} sign={section.sign} privateMode={privateMode} />
        ))}
      </ul>
    </section>
  )
}

function Row({ tx, sign, privateMode = false }: { tx: Transaction; sign: 1 | -1 | 0; privateMode?: boolean }) {
  return (
    <li className="statement-line">
      <CategoryBadge category={tx.category} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body font-medium text-ink">{tx.description}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-label text-faint">
          <span>{dayLabel(tx.date)}</span>
          <span>{categoryLabel(tx.category)}</span>
          {tx.installment && (
            <Badge>
              taksit {tx.installment.current}/{tx.installment.total}
            </Badge>
          )}
          {tx.reward ? (
            <span className="text-gold" data-masked={privateMode ? 'true' : undefined}>
              {privateMode ? '•••• bonus' : `+${money2(tx.reward)} bonus`}
            </span>
          ) : null}
        </span>
      </span>
      <span
        data-masked={privateMode ? 'true' : undefined}
        className={clsx(
          'num text-right text-body font-semibold',
          sign < 0 ? 'text-positive' : sign === 0 ? 'text-muted' : 'text-ink',
        )}
      >
        {privateMode ? '••••' : `${sign < 0 ? '−' : ''}${money2(tx.amount)}`}
      </span>
    </li>
  )
}
