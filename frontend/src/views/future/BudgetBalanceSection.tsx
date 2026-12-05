import { useMemo, useState } from 'react'
import { ArrowDownLeft, Plus, Scale, SlidersHorizontal } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Empty } from '../../ui/primitives'
import { InteractiveDonutChart, type DonutSlice } from '../../ui/charts'
import { MoneyValue } from '../../ui/MoneyValue'
import { AnimatedProgress, Stagger } from '../../ui/motion'
import { computeFiftyThirtyTwenty } from '../../analytics/fiftyThirtyTwenty'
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
      out.push({ id: 'need', label: 'Zorunlu İhtiyaç (%50 hedef)', value: needTotal, color: '#34D399' })
    }
    if (wantTotal > 0) {
      out.push({ id: 'want', label: 'Esnek / Keyfi (%30 hedef)', value: wantTotal, color: '#D4AF6A' })
    }
    if (otherTotal > 0) {
      out.push({ id: 'other', label: 'Diğer / Sınıflanmayan', value: otherTotal, color: '#94A3B8' })
    }
    if (savingsTotal > 0) {
      out.push({ id: 'save', label: 'Tasarruf / Kalan (%20 hedef)', value: savingsTotal, color: '#60A5FA' })
    }
    return out
  }, [needTotal, wantTotal, otherTotal, savingsTotal])

  return (
    <>
      <section className="bento-card">
        <header className="future-section-heading">
          <div>
            <h2>Aylık bütçe</h2>
            <p>{periodText}</p>
          </div>
          <div className="future-section-actions">
            <Button size="sm" variant="primary" onClick={onOpenBudgets}>
              <SlidersHorizontal size={15} aria-hidden="true" /> Limitleri düzenle
            </Button>
            <Button size="sm" variant="ghost" onClick={onOpenIncome}>
              <ArrowDownLeft size={15} aria-hidden="true" /> Sabit gelir ve gider
            </Button>
          </div>
        </header>
        <dl className="future-metrics">
          <div>
            <dt>Harcama limiti</dt>
            <dd>{limit > 0 ? <MoneyValue value={limit} /> : 'Belirlenmedi'}</dd>
          </div>
          <div>
            <dt>{limit > 0 ? 'Limitten kalan' : 'Net harcama'}</dt>
            <dd><MoneyValue value={limit > 0 ? Math.max(0, limit - spend) : spend} /></dd>
          </div>
          <div>
            <dt>Gelir</dt>
            <dd>{income > 0 ? <MoneyValue value={income} /> : '—'}</dd>
          </div>
        </dl>
      </section>

      <Stagger index={1}>
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="bento-card lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-title font-semibold text-ink">50/30/20 dengesi</h2>
                <p className="mt-1 text-label text-muted">Zorunlu gider, esnek harcama ve tasarruf</p>
              </div>
              <Scale size={18} className="shrink-0 text-accent-text" aria-hidden="true" />
            </div>

            {ruleSlices.length > 0 ? (
              <>
                <div className="mt-3">
                  <InteractiveDonutChart
                    data={ruleSlices}
                    height={196}
                    activeId={activeRuleSlice}
                    onSelect={setActiveRuleSlice}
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
                        Zorunlu İhtiyaçlar <small className="font-normal text-faint">(Hedef ≤%50)</small>
                      </span>
                      <span className="num font-semibold text-ink">
                        %{needPct} · {money2(needTotal)}
                      </span>
                    </div>
                    <AnimatedProgress
                      value={Math.min(100, needPct)}
                      max={100}
                      color="#34D399"
                      height={6}
                      className="mt-1.5"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                      <span className="font-medium text-ink">
                        Esnek / Keyfi İstekler <small className="font-normal text-faint">(Hedef ≤%30)</small>
                      </span>
                      <span className="num font-semibold text-ink">
                        %{wantPct} · {money2(wantTotal)}
                      </span>
                    </div>
                    <AnimatedProgress
                      value={Math.min(100, wantPct)}
                      max={100}
                      color={wantPct > 35 ? 'var(--warning)' : '#D4AF6A'}
                      height={6}
                      className="mt-1.5"
                    />
                  </div>

                  {otherTotal > 0 && (
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                        <span className="font-medium text-ink">
                          Diğer / Sınıflanmayan <small className="font-normal text-faint">(Diğer, cüzdan, nakit)</small>
                        </span>
                        <span className="num font-semibold text-ink">
                          %{otherPct} · {money2(otherTotal)}
                        </span>
                      </div>
                      <AnimatedProgress
                        value={Math.min(100, otherPct)}
                        max={100}
                        color="#94A3B8"
                        height={6}
                        className="mt-1.5"
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-label">
                      <span className="font-medium text-ink">
                        Net Tasarruf / Kalan <small className="font-normal text-faint">(Hedef ≥%20)</small>
                      </span>
                      <span
                        className={clsx(
                          'num font-semibold',
                          deficitTotal > 0 ? 'text-negative' : 'text-positive',
                        )}
                      >
                        {income > 0
                          ? deficitTotal > 0
                            ? `Gelir ${money2(deficitTotal)} aşıldı`
                            : `%${savePct} · ${money2(savingsTotal)}`
                          : 'Gelir girilmedi'}
                      </span>
                    </div>
                    <AnimatedProgress
                      value={Math.min(100, savePct)}
                      max={100}
                      color="#60A5FA"
                      height={6}
                      className="mt-1.5"
                    />
                  </div>

                  {analysis.totals.unallocatedRefunds > 0 && (
                    <p className="pt-1 text-micro text-muted">
                      Kategorisiz {money2(analysis.totals.unallocatedRefunds)} iade kredisi net tasarrufa yansıtıldı.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-[var(--radius)] border border-dashed border-line bg-sunken p-5 text-center">
                <p className="text-label text-muted">
                  Gelir veya gider eklediğinde dağılımı burada görürsün.
                </p>
                <Button size="sm" className="mt-3" onClick={onOpenEntry}>
                  <Plus size={14} aria-hidden="true" /> İşlem ekle
                </Button>
              </div>
            )}
          </section>

          <section className="bento-card lg:col-span-7">
            <h2 className="text-title font-semibold text-ink">Kategori limitleri</h2>

            {analysis.budgets.items.length > 0 ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 mizan-scroll-box mizan-scroll-box--md">
                {analysis.budgets.items.map((b) => {
                  const over = b.status === 'over'
                  const warn = b.status === 'warning'
                  return (
                    <li key={b.category} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenCategory(b.category)}
                        className="w-full rounded-[var(--radius)] border border-line bg-transparent p-3.5 text-left transition-colors hover:border-line-strong hover:bg-hover"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2 text-body font-medium text-ink">
                            <i
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ background: b.color }}
                            />
                            <span className="min-w-0 break-words">{b.label}</span>
                          </span>
                          <Badge tone={over ? 'negative' : warn ? 'warning' : 'positive'}>
                            {over
                              ? `${money(b.spent - b.limit)} aşıldı`
                              : `${money(Math.max(0, b.limit - b.spent))} kaldı`}
                          </Badge>
                        </div>

                        <div className="mt-2.5">
                          <AnimatedProgress value={b.spent} max={b.limit} height={7} />
                        </div>

                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-label text-muted num">
                          <span>{money2(b.spent)} harcandı</span>
                          <span>/ {money(b.limit)} limit</span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : analysis.categories.length > 0 ? (
              <div className="mt-4 space-y-3">
                <p className="text-label text-muted">
                  Limit belirlerken en çok harcadığın kategorilere bakabilirsin.
                </p>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {analysis.categories.slice(0, 6).map((cat) => (
                    <li key={cat.id} className="min-w-0">
                      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-line bg-transparent px-3 py-2.5">
                        <span className="flex min-w-0 items-center gap-2">
                          <i
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ background: cat.color }}
                          />
                          <span className="min-w-0 break-words text-body font-medium text-ink">{cat.label}</span>
                        </span>
                        <span className="num shrink-0 text-label font-medium text-ink">
                          {money2(cat.total)}
                        </span>
                      </div>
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
      </Stagger>
    </>
  )
}
