import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, CreditCard, Upload } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { RouteLink } from '../app/RouteLink'
import { categoryLabel, CATEGORIES, type CategoryId } from '../domain/categories'
import { spendAmount } from '../domain/types'
import { fullDayLabel, monthLabel } from '../core/date'
import { money2 } from '../core/money'
import { Button, Empty } from '../ui/primitives'
import { CategoryBadge } from '../ui/CategoryIcon'
import { TransactionItem } from '../ui/TransactionItem'
import { useTransactionDelete } from '../ui/useTransactionDelete'
import { PhysicalCard } from '../ui/PhysicalCard'
import { InteractiveDonutChart } from '../ui/charts'
import { hapticTap } from '../platform/haptics'
import { CardStatementStatus, useCardPeriods } from './CardsView'
import '../styles/cards.css'

export function CardDetailView({ cardId, onBack }: { cardId: string; onBack: () => void }) {
  const { state } = useStore()
  const sheets = useSheets()
  const remove = useTransactionDelete()
  const periods = useCardPeriods()
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const period = periods.find((item) => item.id === cardId)
  const rows = period?.transactions.filter((tx) => tx.kind === 'expense' || tx.kind === 'refund') ?? []

  const categories = useMemo(() => {
    const totals = new Map<CategoryId, number>()
    for (const tx of period?.transactions ?? []) {
      if (tx.kind === 'expense' || tx.kind === 'refund') {
        totals.set(tx.category, (totals.get(tx.category) ?? 0) + spendAmount(tx))
      }
    }
    return [...totals]
      .filter(([, total]) => total > 0)
      .map(([id, total]) => ({
        id,
        value: total,
        total,
        label: categoryLabel(id),
        color: CATEGORIES.find((cat) => cat.id === id)?.color ?? 'var(--accent)',
      }))
      .sort((a, b) => b.total - a.total)
  }, [period])

  const selected = state.filters.month
  const month = selected === 'all' ? 'Tüm dönemler' : monthLabel(selected)
  const importCardId =
    period?.card && !period.archived && period.card.bank !== 'other'
      ? period.card.id
      : period?.statements.length ? period.id : undefined

  return (
    <div className="card-detail-page">
      {period && (
        <button type="button" className="card-back-button" onClick={onBack}>
          <ArrowLeft size={17} aria-hidden="true" /> Kartlar
        </button>
      )}

      {!period ? (
        <Empty
          icon={<CreditCard size={24} />}
          title="Kart bu dönemde görünmüyor"
          description="Kart kaldırılmış olabilir veya bu ay için kayıt bulunmayabilir. Başka bir dönem seçebilir ya da kartlarına dönebilirsin."
          action={<Button onClick={onBack}>Kartlarım</Button>}
        />
      ) : (
        <>
          <header className="card-detail-head">
            <div className="min-w-0">
              <h1>{period.name}</h1>
              <p className="card-detail-head__sub">
                {period.bank} · {month}
              </p>
            </div>
            <button
              type="button"
              className="primary-button shrink-0"
              onClick={() => {
                hapticTap()
                sheets.openImport(importCardId)
              }}
            >
              <Upload size={15} aria-hidden="true" /> Ekstre yükle
            </button>
          </header>

          <div className="card-detail-hero-grid">
            <PhysicalCard
              bank={period.card?.bank ?? period.bank}
              bankLabel={period.bank}
              name={period.name}
              last4={period.card?.last4}
              color={period.card?.color}
              amount={period.netSpend}
              amountLabel="Takvim ayı net harcama"
              badge={<CardStatementStatus period={period} />}
              animatedAmount={false}
            />

            <section className="neta-surface card-period-summary" aria-labelledby="card-period-heading">
              <h2 id="card-period-heading">Dönem bilgileri</h2>
              <dl>
                {period.cutoff && <div><dt>Ekstre kesimi</dt><dd>{fullDayLabel(period.cutoff)}</dd></div>}
                <div><dt>Harcama ve iade</dt><dd>{rows.length} kayıt</dd></div>
                <div><dt>Ekstre</dt><dd>{period.statements.length} belge</dd></div>
              </dl>
            </section>
          </div>

          {period.statements.length > 0 && (
            <section className="card-detail-documents">
              <h2>Ekstreler</h2>
              <ul className="divide-y divide-line">
                {[...period.statements]
                  .sort((a, b) => (b.periodEnd ?? '').localeCompare(a.periodEnd ?? ''))
                  .map((statement) => {
                    const debt =
                      statement.summary?.totalDebt ?? statement.reconciliation?.printedDebt ?? null
                    return (
                      <li key={statement.id} className="flex items-center gap-2">
                        <RouteLink
                          view="statement"
                          routeId={statement.id}
                          className="card-document-link flex-1"
                          onNavigate={() => sheets.openStatement(statement.id)}
                        >
                          <span className="min-w-0">
                            <strong className="break-words font-medium text-ink">
                              {statement.periodEnd ? fullDayLabel(statement.periodEnd) : statement.label}
                            </strong>
                            <small>
                              {statement.dueDate
                                ? `Son ödeme ${fullDayLabel(statement.dueDate)}`
                                : 'Son ödeme tarihi okunamadı'}
                              {statement.cardholderName ? ` · ${statement.cardholderName}` : ''}
                            </small>
                          </span>
                          <span>
                            <strong className="num font-semibold text-ink">
                              {debt === null ? '—' : money2(debt)}
                            </strong>
                            <small>Dönem borcu</small>
                          </span>
                          <ChevronRight size={17} className="text-faint" aria-hidden="true" />
                        </RouteLink>
                      </li>
                    )
                  })}
              </ul>
            </section>
          )}

          <section className="card-detail-records">
            <div className="neta-section-head">
              <h2>{month} hareketleri</h2>
              <span className="neta-section-head__meta num">{rows.length} kayıt</span>
            </div>
            {rows.length ? (
              <ul>
                {rows.map((tx) => (
                  <li key={tx.id}>
                    <TransactionItem transaction={tx} onDelete={() => remove(tx)} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                compact
                title="Bu kartta bu dönem harcama kaydı yok"
                description="Bir ekstre yüklediğinde bu karta ait harcamalar ve kategorileri burada görünür."
              />
            )}
          </section>

          {categories.length > 0 && (
            <details className="card-detail-categories">
              <summary>
                Kategori dağılımı <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <div className="grid items-center gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
                <InteractiveDonutChart
                  data={categories}
                  height={200}
                  activeId={activeCat}
                  onSelect={setActiveCat}
                  totalLabel="Kart harcaması"
                />
                <ul className="divide-y divide-line">
                  {categories.map((cat) => (
                    <li key={cat.id} className="flex items-center gap-3 py-2.5 text-body">
                      <CategoryBadge category={cat.id} size="xs" />
                      <span className="min-w-0 flex-1 break-words text-ink">{cat.label}</span>
                      <strong className="num font-semibold text-ink">{money2(cat.total)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  )
}
