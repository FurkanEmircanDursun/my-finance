import { useMemo, useState } from 'react'
import { ArrowDownLeft, Check, Plus, Scale, SlidersHorizontal } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Empty } from '../../ui/primitives'
import { InteractiveDonutChart, type DonutSlice } from '../../ui/charts'
import { MoneyValue } from '../../ui/MoneyValue'
import { AnimatedProgress } from '../../ui/motion'
import { computeFiftyThirtyTwenty } from '../../analytics/fiftyThirtyTwenty'
import type { SmartBudgetPlan } from '../../analytics/smartBudgets'
import type { Analysis } from '../../analytics/types'
import { money, money2 } from '../../core/money'
import type { CategoryId } from '../../domain/categories'

export function BudgetBalanceSection({
  periodText,
  allPeriods,
  limit,
  spend,
  income,
  analysis,
  smartBudgets,
  privateMode = false,
  onApplyAllSmartBudgets,
  onApplySingleSmartBudget,
  onOpenBudgets,
  onOpenIncome,
  onOpenEntry,
  onOpenCategory,
}: {
  periodText: string
  allPeriods: boolean
  limit: number
  spend: number
  income: number
  analysis: Analysis
  smartBudgets?: SmartBudgetPlan
  privateMode?: boolean
  onApplyAllSmartBudgets?: () => void
  onApplySingleSmartBudget?: (category: CategoryId, limitVal: number, label: string) => void
  onOpenBudgets: () => void
  onOpenIncome: () => void
  onOpenEntry: () => void
  onOpenCategory: (category: CategoryId) => void
}) {
  const [activeRuleSlice, setActiveRuleSlice] = useState<string | null>(null)

  const rule = useMemo(
    () =>
      computeFiftyThirtyTwenty(
        analysis.categories,
        income,
        spend,
        analysis.totals.unallocatedRefunds,
      ),
    [analysis.categories, income, spend, analysis.totals.unallocatedRefunds],
  )

  const {
    needTotal,
    wantTotal,
    otherTotal,
    savingsTotal,
    deficitTotal,
    needPct,
    wantPct,
    otherPct,
    savePct,
  } = rule

  const ruleSlices = useMemo<DonutSlice[]>(() => {
    const out: DonutSlice[] = []
    if (needTotal > 0) {
      out.push({ id: 'need', label: 'Zorunlu İhtiyaç (%50 hedef)', value: needTotal, color: 'var(--positive)' })
    }
    if (wantTotal > 0) {
      out.push({ id: 'want', label: 'Esnek / Keyfi (%30 hedef)', value: wantTotal, color: 'var(--gold)' })
    }
    if (otherTotal > 0) {
      out.push({ id: 'other', label: 'Diğer / Sınıflanmayan', value: otherTotal, color: 'var(--text-faint)' })
    }
    if (savingsTotal > 0) {
      out.push({ id: 'save', label: 'Tasarruf / Kalan (%20 hedef)', value: savingsTotal, color: 'var(--info)' })
    }
    return out
  }, [needTotal, wantTotal, otherTotal, savingsTotal])

  const hasLimit = limit > 0
  const overLimit = hasLimit && spend > limit
  const delta = hasLimit ? Math.abs(limit - spend) : spend

  return (
    <>
      <section className="future-budget-strip" aria-label="Aylık bütçe özeti">
        <header className="future-budget-strip__top">
          <div className="future-budget-strip__title">
            <h2>Aylık bütçe</h2>
            <span>{periodText}</span>
          </div>
          <div className="future-section-actions">
            <Button size="sm" variant="primary" onClick={onOpenBudgets}>
              <SlidersHorizontal size={15} aria-hidden="true" /> Limitler
            </Button>
            <Button size="sm" variant="secondary" onClick={onOpenIncome}>
              <ArrowDownLeft size={15} aria-hidden="true" /> Sabit gelir
            </Button>
          </div>
        </header>

        <dl className="future-metrics">
          <div>
            <dt>Harcama limiti</dt>
            <dd>{hasLimit ? <MoneyValue value={limit} duration={0} privateMode={privateMode} /> : 'Belirlenmedi'}</dd>
          </div>
          <div>
            <dt>{overLimit ? 'Limit aşımı' : hasLimit ? 'Limitten kalan' : 'Net harcama'}</dt>
            <dd className={clsx(overLimit ? 'is-negative' : hasLimit ? 'is-positive' : '')}>
              {overLimit && !privateMode ? '+' : ''}
              <MoneyValue value={delta} duration={0} privateMode={privateMode} />
            </dd>
          </div>
          <div>
            <dt>Gelir</dt>
            <dd className={income > 0 ? 'is-positive' : ''}>
              {income > 0 ? <MoneyValue value={income} duration={0} privateMode={privateMode} /> : '—'}
            </dd>
          </div>
        </dl>

        {hasLimit && !privateMode && (
          <div className="future-budget-bar">
            <AnimatedProgress value={spend} max={limit} height={6} />
          </div>
        )}
      </section>

      <div className="future-budget-grid">
        <section className="neta-surface future-budget-rule">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-title font-semibold text-ink">50/30/20 dengesi</h2>
              <p className="mt-0.5 text-label text-muted">İhtiyaç, istek ve tasarruf oranı</p>
            </div>
            <Scale size={17} className="shrink-0 text-accent-text" aria-hidden="true" />
          </div>

          {ruleSlices.length > 0 ? (
            <>
              <div className="mt-3">
                <InteractiveDonutChart
                  data={ruleSlices}
                  height={190}
                  activeId={activeRuleSlice}
                  onSelect={setActiveRuleSlice}
                  privateMode={privateMode}
                  totalLabel={
                    income > 0
                      ? allPeriods
                        ? 'Toplam Gelir'
                        : 'Aylık Gelir'
                      : 'Toplam Harcama'
                  }
                  totalValue={rule.base > 0 ? rule.base : undefined}
                />
              </div>

              <div className="mt-3 space-y-3">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                    <span className="font-medium text-ink">
                      Zorunlu İhtiyaçlar <small className="font-normal text-faint">≤%50</small>
                    </span>
                    <span className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••% · ••••' : `%${needPct} · ${money2(needTotal)}`}
                    </span>
                  </div>
                  <AnimatedProgress
                    value={privateMode ? 0 : Math.min(100, needPct)}
                    max={100}
                    color="var(--positive)"
                    height={5}
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                    <span className="font-medium text-ink">
                      Esnek Harcamalar <small className="font-normal text-faint">≤%30</small>
                    </span>
                    <span className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••% · ••••' : `%${wantPct} · ${money2(wantTotal)}`}
                    </span>
                  </div>
                  <AnimatedProgress
                    value={privateMode ? 0 : Math.min(100, wantPct)}
                    max={100}
                    color={wantPct > 35 ? 'var(--warning)' : 'var(--gold)'}
                    height={5}
                    className="mt-1.5"
                  />
                </div>

                {otherTotal > 0 && (
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                      <span className="font-medium text-ink">Diğer</span>
                      <span className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••% · ••••' : `%${otherPct} · ${money2(otherTotal)}`}
                      </span>
                    </div>
                    <AnimatedProgress
                      value={privateMode ? 0 : Math.min(100, otherPct)}
                      max={100}
                      color="var(--text-faint)"
                      height={5}
                      className="mt-1.5"
                    />
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                    <span className="font-medium text-ink">
                      Tasarruf / Kalan <small className="font-normal text-faint">≥%20</small>
                    </span>
                    <span
                      data-masked={privateMode ? 'true' : undefined}
                      className={clsx(
                        'num font-semibold',
                        deficitTotal > 0 ? 'text-negative' : 'text-positive',
                      )}
                    >
                      {privateMode
                        ? '••••'
                        : income > 0
                          ? deficitTotal > 0
                            ? `Gelir ${money2(deficitTotal)} aşıldı`
                            : `%${savePct} · ${money2(savingsTotal)}`
                          : 'Gelir girilmedi'}
                    </span>
                  </div>
                  <AnimatedProgress
                    value={privateMode ? 0 : Math.min(100, savePct)}
                    max={100}
                    color="var(--info)"
                    height={5}
                    className="mt-1.5"
                  />
                </div>

                {analysis.totals.unallocatedRefunds > 0 && (
                  <p className="pt-1 text-micro text-muted">
                    Kategorisiz{' '}
                    <span data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : money2(analysis.totals.unallocatedRefunds)}
                    </span>{' '}
                    iade kredisi net tasarrufa yansıtıldı.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="mt-4 rounded-[var(--radius)] border border-dashed border-line bg-sunken p-5 text-center">
              <p className="text-label text-muted">
                Gelir veya gider eklediğinde dağılımı burada görürsün.
              </p>
              <Button size="sm" className="mt-3" onClick={onOpenEntry}>
                <Plus size={14} aria-hidden="true" /> İşlem ekle
              </Button>
            </div>
          )}
        </section>

        {/* Flat Hairline Category Limits (zero nested cards inside card) */}
        <section className="neta-surface future-budget-cats">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-title font-semibold text-ink">Kategori limitleri</h2>
            {analysis.budgets.items.length > 0 && (
              <span className="num text-label text-muted">{analysis.budgets.items.length} kategori</span>
            )}
          </div>

          {analysis.budgets.items.length > 0 ? (
            <ul className="future-cat-list">
              {analysis.budgets.items.map((b) => {
                const over = b.status === 'over'
                const warn = b.status === 'warning'
                return (
                  <li key={b.category}>
                    <button
                      type="button"
                      onClick={() => onOpenCategory(b.category)}
                      className="future-cat-row"
                    >
                      <div className="future-cat-row__top">
                        <span className="future-cat-row__name">
                          <i style={{ background: b.color }} aria-hidden="true" />
                          <span>{b.label}</span>
                        </span>
                        <Badge tone={over ? 'negative' : warn ? 'warning' : 'positive'}>
                          {privateMode
                            ? over
                              ? 'Aşıldı'
                              : 'Limit içi'
                            : over
                              ? `${money(b.spent - b.limit)} aşıldı`
                              : `${money(Math.max(0, b.limit - b.spent))} kaldı`}
                        </Badge>
                      </div>

                      {!privateMode && <AnimatedProgress value={b.spent} max={b.limit} height={6} />}

                      <div className="future-cat-row__nums num" data-masked={privateMode ? 'true' : undefined}>
                        <span>{privateMode ? '•••• harcandı' : `${money2(b.spent)} harcandı`}</span>
                        <span>/ {privateMode ? '••••' : money(b.limit)}</span>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : smartBudgets && smartBudgets.suggestions.length > 0 && onApplyAllSmartBudgets && onApplySingleSmartBudget ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--accent-border)] bg-accent-soft p-3.5">
                <div className="min-w-0">
                  <strong className="block text-body font-semibold text-ink">
                    Ekstrelerinden hazır bütçe önerisi
                  </strong>
                  <p className="mt-0.5 text-label text-muted">
                    Son {smartBudgets.monthsAnalyzed} aylık ortalamana göre %10 tasarruf hedefli limitler hazırlandı.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={onApplyAllSmartBudgets}>
                  <Check size={15} aria-hidden="true" /> Tümünü tek tıkla uygula
                </Button>
              </div>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {smartBudgets.suggestions.map((sug) => (
                  <li key={sug.category} className="min-w-0">
                    <div className="flex min-h-[54px] items-center justify-between gap-2 rounded-[var(--radius)] border border-line bg-sunken px-3 py-2.5">
                      <div className="min-w-0">
                        <span className="block truncate text-body font-medium text-ink">{sug.label}</span>
                        <span className="block text-micro text-muted num" data-masked={privateMode ? 'true' : undefined}>
                          {privateMode
                            ? 'Ort. ••••/ay → Öneri ••••'
                            : `Ort. ${money(sug.monthlyAverage)}/ay → Öneri ${money(sug.suggestedLimit)}`}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => onApplySingleSmartBudget(sug.category, sug.suggestedLimit, sug.label)}
                      >
                        <Plus size={14} aria-hidden="true" /> Ekle
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : analysis.categories.length > 0 ? (
            <div className="mt-3">
              <p className="text-label text-muted">
                Limit belirlerken en çok harcadığın kategorilere bakabilirsin.
              </p>
              <ul className="future-cat-list">
                {analysis.categories.slice(0, 6).map((cat) => (
                  <li key={cat.id} className="flex min-h-[44px] items-center justify-between gap-3 py-2.5">
                    <span className="future-cat-row__name">
                      <i style={{ background: cat.color }} aria-hidden="true" />
                      <span>{cat.label}</span>
                    </span>
                    <span className="num shrink-0 text-label font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : money2(cat.total)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-4">
              <Empty
                compact
                title="Kategori limiti henüz yok"
                description="Market, restoran ve fatura gibi kategoriler için ayrı harcama limitleri belirleyebilirsin."
              />
            </div>
          )}
        </section>
      </div>
    </>
  )
}
