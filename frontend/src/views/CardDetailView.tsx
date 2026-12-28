import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, CreditCard, Gauge, ShieldAlert, Sparkles, Upload } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { useExplore } from '../app/ExploreContext'
import { useBilling } from '../billing/BillingContext'
import { ProGate } from '../ui/ProGate'
import { RouteLink } from '../app/RouteLink'
import { categoryLabel, CATEGORIES, type CategoryId } from '../domain/categories'
import { spendAmount } from '../domain/types'
import { buildCardScorecard, simulateMinimumPayment } from '../analytics/cardScorecard'
import { fullDayLabel, monthLabel } from '../core/date'
import { money, money2 } from '../core/money'
import { Badge, Button, Empty } from '../ui/primitives'
import { CategoryBadge } from '../ui/CategoryIcon'
import { TransactionItem } from '../ui/TransactionItem'
import { useTransactionDelete } from '../ui/useTransactionDelete'
import { PhysicalCard } from '../ui/PhysicalCard'
import { MoneyValue } from '../ui/MoneyValue'
import { AnimatedProgress } from '../ui/motion'
import { InteractiveDonutChart } from '../ui/charts'
import { hapticTap } from '../platform/haptics'
import { CardStatementStatus, useCardPeriods } from './CardsView'
import '../styles/cards.css'

export function CardDetailView({
  cardId,
  onBack,
  privateMode = false,
}: {
  cardId: string
  onBack: () => void
  privateMode?: boolean
}) {
  const { state } = useStore()
  const sheets = useSheets()
  const { exploring } = useExplore()
  const { isFeatureUnlocked } = useBilling()
  const scorecardLocked = !exploring && !isFeatureUnlocked('card_scorecard')
  const remove = useTransactionDelete()
  const periods = useCardPeriods()
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const period = periods.find((item) => item.id === cardId)
  const rows = period?.transactions.filter((tx) => tx.kind === 'expense' || tx.kind === 'refund') ?? []

  const scorecard = useMemo(() => {
    if (!period) return null
    const allCardStatements = state.statements.filter(
      (s) => s.cardId === period.id || (period.statements.some((ps) => ps.id === s.id)),
    )
    const stmtIds = new Set(allCardStatements.map((s) => s.id))
    const allCardTx = state.transactions.filter(
      (tx) =>
        tx.cardId === period.id ||
        (tx.statementId != null && stmtIds.has(tx.statementId)) ||
        period.transactions.some((pt) => pt.id === tx.id),
    )
    return buildCardScorecard(
      allCardStatements.length ? allCardStatements : period.statements,
      allCardTx.length ? allCardTx : period.transactions,
    )
  }, [period, state.statements, state.transactions])

  const [simPayment, setSimPayment] = useState<number | null>(null)
  const effectiveSimPayment = useMemo(() => {
    if (!scorecard?.totalDebt) return 0
    if (simPayment !== null) return Math.min(scorecard.totalDebt, Math.max(0, simPayment))
    return scorecard.minPayment ?? Math.round(scorecard.totalDebt * 0.2)
  }, [scorecard, simPayment])

  const minPaySim = useMemo(() => {
    if (!scorecard?.totalDebt || !scorecard.interestMonthly) return null
    return simulateMinimumPayment({
      totalDebt: scorecard.totalDebt,
      paymentAmount: effectiveSimPayment,
      interestMonthly: scorecard.interestMonthly,
    })
  }, [scorecard, effectiveSimPayment])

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
              privateMode={privateMode}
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

          {scorecard && (scorecard.statementCount > 0 || scorecard.feesPaid > 0 || scorecard.rewardsEarned > 0) && (
            <ProGate
              locked={scorecardLocked}
              title="Kart karnesi ve limit sağlığı"
              summary="Puan kazanımı, faiz/ücret maliyeti ve limit kullanım oranını ayrıntılı izle."
              trigger="card_scorecard"
              onUnlock={sheets.openPaywall}
            >
            <section className="neta-surface space-y-5 p-5" aria-labelledby="card-scorecard-heading">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="card-scorecard-heading" className="flex items-center gap-2 text-title font-semibold text-ink">
                    <Sparkles size={17} className="text-accent-text" aria-hidden="true" />
                    Kart karnesi ve limit sağlığı
                  </h2>
                  <p className="mt-1 text-label text-muted">
                    Tüm ekstrelerden puan kazanımı, faiz/ücret maliyeti ve limit kullanım oranı
                  </p>
                </div>
                <Badge tone={scorecard.netCardValue >= 0 ? 'positive' : 'negative'}>
                  {privateMode
                    ? 'Net ••••'
                    : `Net ${scorecard.netCardValue >= 0 ? '+' : '−'}${money2(Math.abs(scorecard.netCardValue))}`}
                </Badge>
              </div>

              <dl className="grid divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-sunken sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-3.5">
                  <dt className="text-label text-muted">
                    {scorecard.programme ? `${scorecard.programme} kazanımı` : 'Puan / kampanya'}
                  </dt>
                  <dd className="mt-1 text-figure font-semibold text-positive num">
                    <MoneyValue value={scorecard.rewardsEarned} privateMode={privateMode} />
                  </dd>
                  {scorecard.rewardsBalance !== null && (
                    <span className="mt-0.5 block text-micro text-faint num" data-masked={privateMode ? 'true' : undefined}>
                      Güncel puan bakiyesi: {privateMode ? '••••' : money2(scorecard.rewardsBalance)}
                    </span>
                  )}
                </div>

                <div className="p-3.5">
                  <dt className="text-label text-muted">Faiz ve banka kesintisi</dt>
                  <dd className={`mt-1 text-figure font-semibold num ${scorecard.feesPaid > 0 ? 'text-negative' : 'text-ink'}`}>
                    <MoneyValue value={scorecard.feesPaid} privateMode={privateMode} />
                  </dd>
                  <span className="mt-0.5 block text-micro text-faint">
                    {scorecard.feeCount > 0 ? `${scorecard.feeCount} kesinti/faiz kaydı` : 'Kesinti tespit edilmedi'}
                  </span>
                </div>

                <div className="p-3.5">
                  <dt className="flex items-center justify-between text-label text-muted">
                    <span>Limit kullanımı</span>
                    <Gauge size={14} aria-hidden="true" />
                  </dt>
                  <dd className="mt-1 flex items-baseline gap-2">
                    <strong className="text-figure font-semibold text-ink num" data-masked={privateMode ? 'true' : undefined}>
                      {scorecard.utilizationPct !== null ? (privateMode ? '••%' : `%${scorecard.utilizationPct}`) : '—'}
                    </strong>
                    {scorecard.utilizationPct !== null && (
                      <Badge
                        tone={
                          scorecard.utilizationStatus === 'healthy'
                            ? 'positive'
                            : scorecard.utilizationStatus === 'elevated'
                              ? 'warning'
                              : 'negative'
                        }
                      >
                        {scorecard.utilizationStatus === 'healthy'
                          ? 'Sağlıklı (≤%30)'
                          : scorecard.utilizationStatus === 'elevated'
                            ? 'Orta (%31–60)'
                            : 'Yüksek (>%60)'}
                      </Badge>
                    )}
                  </dd>
                  {scorecard.creditLimit !== null && (
                    <div className="mt-2">
                      {!privateMode && (
                        <AnimatedProgress
                          value={Math.min(100, scorecard.utilizationPct ?? 0)}
                          max={100}
                          color={
                            scorecard.utilizationStatus === 'high'
                              ? 'var(--negative)'
                              : scorecard.utilizationStatus === 'elevated'
                                ? 'var(--warning)'
                                : 'var(--positive)'
                          }
                          height={5}
                        />
                      )}
                      <span className="mt-1 block text-micro text-faint num" data-masked={privateMode ? 'true' : undefined}>
                        Limit: {privateMode ? '••••' : money(scorecard.creditLimit)}
                      </span>
                    </div>
                  )}
                </div>
              </dl>

              {minPaySim && scorecard.totalDebt !== null && scorecard.totalDebt > 0 && (
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-body font-semibold text-ink">
                        <ShieldAlert size={15} className="text-warning" aria-hidden="true" />
                        Asgari ödeme faiz simülatörü
                      </h3>
                      <p className="text-micro text-muted">
                        Ekstre akdi faizi %{minPaySim.interestRatePct.toLocaleString('tr-TR')} + %30 yasal vergi (KKDF %15 + BSMV %15)
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {scorecard.minPayment !== null && (
                        <Button
                          size="sm"
                          variant={effectiveSimPayment === scorecard.minPayment ? 'primary' : undefined}
                          onClick={() => setSimPayment(scorecard.minPayment!)}
                        >
                          {privateMode ? 'Asgari' : `Asgari (${money(scorecard.minPayment)})`}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={effectiveSimPayment === Math.round(scorecard.totalDebt * 0.5) ? 'primary' : undefined}
                        onClick={() => setSimPayment(Math.round(scorecard.totalDebt! * 0.5))}
                      >
                        %50 Öde
                      </Button>
                      <Button
                        size="sm"
                        variant={effectiveSimPayment === scorecard.totalDebt ? 'primary' : undefined}
                        onClick={() => setSimPayment(scorecard.totalDebt!)}
                      >
                        Tamamını Öde
                      </Button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-label">
                      <label htmlFor="card-minpay-range" className="text-muted">Yapacağın ödeme</label>
                      <strong className="num text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(minPaySim.paymentAmount)}
                      </strong>
                    </div>
                    <input
                      id="card-minpay-range"
                      type="range"
                      className="mt-1.5 w-full min-h-[44px] accent-[var(--accent)]"
                      min={0}
                      max={scorecard.totalDebt}
                      step={Math.max(10_000, Math.round(scorecard.totalDebt / 40))}
                      value={minPaySim.paymentAmount}
                      aria-valuetext={privateMode ? 'Tutar gizli' : money2(minPaySim.paymentAmount)}
                      onChange={(e) => setSimPayment(Number(e.target.value))}
                    />
                  </div>

                  <dl className="grid divide-y divide-line overflow-hidden rounded-[var(--radius-sm)] border border-line bg-sunken text-label sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div className="px-3 py-2.5">
                      <dt className="text-micro text-muted">Devreden borç</dt>
                      <dd className="mt-0.5 block num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(minPaySim.unpaidBalance)}
                      </dd>
                    </div>
                    <div className="px-3 py-2.5">
                      <dt className="text-micro text-muted">Tahmini 1 aylık faiz + vergi</dt>
                      <dd
                        data-masked={privateMode ? 'true' : undefined}
                        className={`mt-0.5 block num font-semibold ${minPaySim.totalExtraCost > 0 ? 'text-negative' : 'text-positive'}`}
                      >
                        {privateMode
                          ? '••••'
                          : minPaySim.totalExtraCost > 0
                            ? `+${money2(minPaySim.totalExtraCost)}`
                            : '₺0,00'}
                      </dd>
                    </div>
                    <div className="px-3 py-2.5">
                      <dt className="text-micro text-muted">Sonraki aya devir</dt>
                      <dd className="mt-0.5 block num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(minPaySim.nextMonthCarryover)}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-micro text-faint">
                    Bilgilendirme amaçlı tahmindir; yatırım veya mali tavsiye değildir. Kesin faiz bankanın gün bazlı hesabına göre değişir.
                  </p>
                </div>
              )}
            </section>
            </ProGate>
          )}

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
                            <strong className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                              {debt === null ? '—' : privateMode ? '••••' : money2(debt)}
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
                    <TransactionItem transaction={tx} hideAmount={privateMode} onDelete={() => remove(tx)} />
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
                  privateMode={privateMode}
                  totalLabel="Kart harcaması"
                />
                <ul className="divide-y divide-line">
                  {categories.map((cat) => (
                    <li key={cat.id} className="flex items-center gap-3 py-2.5 text-body">
                      <CategoryBadge category={cat.id} size="xs" />
                      <span className="min-w-0 flex-1 break-words text-ink">{cat.label}</span>
                      <strong className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(cat.total)}
                      </strong>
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
