import { useState, type ReactNode } from 'react'
import { ArrowRight, ChevronDown, Plus, Sparkles, Upload } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Empty, Meter, Section } from '../ui/primitives'
import { MonthlyFlowChart } from '../ui/charts'
import { TrendPill } from '../ui/finance'
import { MoneyValue } from '../ui/MoneyValue'
import { MerchantBadge } from '../ui/MerchantBadge'
import { AnimatedProgress } from '../ui/motion'
import { money, money2, count, percent } from '../core/money'
import { BreakdownFooter } from '../ui/breakdown'
import { fullDayLabel, monthLabel, monthOf } from '../core/date'
import { categoryLabel } from '../domain/categories'
import { useStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { RouteLink } from '../app/RouteLink'
import type { ViewId } from '../app/navigation'
import { OverviewDaily } from './OverviewDaily'
import { useOverviewModel } from './useOverviewModel'
import { AnalysisSegmentSwitch } from './analysis/analysisHelpers'
import './overview.css'
import './analysis.css'

export function SpendingView({
  onNavigate,
  privateMode,
}: {
  onNavigate: (view: ViewId, id?: string) => void
  onBack?: () => void
  privateMode: boolean
}) {
  const { state, analysis, overall } = useStore()
  const { openBudgets, openIncomeEntry, openTransactions, openImport, openEntry } = useSheets()
  const { spending: dailySpending, rows: periodRows, today } = useOverviewModel()
  const [detail, setDetail] = useState(false)
  const [allCategories, setAllCategories] = useState(false)
  const [merchantScope, setMerchantScope] = useState<'period' | 'history'>('period')

  const { totals, categories, monthly, trend, meta, budgets } = analysis
  const { month, cards, categories: selectedCategories, query } = state.filters
  const canChangeMerchantScope = month !== 'all' || cards.length > 0 || selectedCategories.length > 0 || Boolean(query)
  const history = merchantScope === 'history' || !canChangeMerchantScope
  const { merchants, habits } = history ? overall : analysis
  const limit = state.profile.spendingLimit
  const latest = monthly[monthly.length - 1]
  const shownCategories = allCategories ? categories : categories.slice(0, 6)
  const period = month === 'all' ? 'Tüm dönemler' : monthLabel(month)

  const heading = (
    <header className="analysis-page-head">
      <div className="flex flex-wrap items-baseline gap-2.5 max-md:sr-only">
        <h1>Harcama detayları</h1>
        <span className="text-label text-muted">{period}</span>
      </div>
      <AnalysisSegmentSwitch active="spending" onNavigate={onNavigate} />
    </header>
  )

  const merchantPatterns = (overall.merchants.length > 0 || trend.movers.length > 0) && (
    <section className="neta-surface min-w-0 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-title font-semibold text-ink">İşyerleri ve alışkanlıklar</h2>
          <p className="mt-0.5 text-label text-muted">En çok harcadığın markalar ve tekrarlayan alışkanlıklar</p>
        </div>
        {canChangeMerchantScope && (
          <div className="tx-mode-switch" role="group" aria-label="İşyeri görünümü">
            <button
              type="button"
              aria-pressed={!history}
              className={!history ? 'is-active' : ''}
              onClick={() => setMerchantScope('period')}
            >
              Bu dönem
            </button>
            <button
              type="button"
              aria-pressed={history}
              className={history ? 'is-active' : ''}
              onClick={() => setMerchantScope('history')}
            >
              Tüm geçmiş
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 border-t border-line pt-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <Section title="Öne çıkan işyerleri">
            {merchants.length ? (
              <ul className="-mx-2 divide-y divide-line">
                {merchants.slice(0, history ? 12 : 8).map((merchant) => (
                  <li key={merchant.merchant}>
                    <button
                      type="button"
                      onClick={() => openTransactions({ merchant: merchant.merchant, title: merchant.label, overall: history })}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[var(--radius)] px-2 py-2.5 text-left transition-colors hover:bg-hover"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <MerchantBadge name={merchant.label} category={merchant.category} compact />
                        <span className="min-w-0">
                          <span className="block truncate text-body font-medium text-ink">{merchant.label}</span>
                          <span className="mt-0.5 block truncate text-label text-muted">
                            {categoryLabel(merchant.category)} · {count(merchant.count)} işlem
                            {!privateMode && <> · Ortanca <span className="num">{money2(merchant.median)}</span></>}
                          </span>
                        </span>
                      </span>
                      {!privateMode && (
                        <span className="num shrink-0 text-body font-semibold text-ink">
                          {money2(merchant.total)}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted">Bu dönemde işyeri harcaması yok.</p>
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-6 border-t border-line pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          {habits.length > 0 && (
            <Section title="Sık harcamaların yıllık etkisi">
              <ul className="-mx-2 divide-y divide-line">
                {habits.slice(0, history ? 6 : 5).map((habit) => (
                  <li key={habit.merchant}>
                    <button
                      type="button"
                      onClick={() => openTransactions({ merchant: habit.merchant, title: habit.label, overall: history })}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[var(--radius)] px-2 py-2.5 text-left transition-colors hover:bg-hover"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <MerchantBadge name={habit.label} category={habit.category} compact round />
                        <span className="min-w-0">
                          <span className="block truncate text-body font-medium text-ink">{habit.label}</span>
                          <span className="mt-0.5 block text-label text-muted">
                            Ayda {habit.perMonth.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kez
                          </span>
                        </span>
                      </span>
                      {!privateMode && (
                        <span className="num shrink-0 text-label font-semibold text-ink">
                          {money(habit.annualProjection)}/yıl
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {trend.movers.length > 0 && (
            <Section title="Geçen aya göre">
              <ul className="-mx-2 divide-y divide-line">
                {trend.movers.slice(0, 5).map((mover) => (
                  <li key={mover.id} className="flex min-h-[44px] items-center justify-between gap-3 px-2 py-1.5">
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: mover.color }} />
                      <span className="truncate text-body text-ink">{mover.label}</span>
                    </span>
                    {!privateMode && (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="num text-label text-muted">{money(mover.delta, { sign: true })}</span>
                        <TrendPill value={mover.deltaPct} />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </section>
  )

  if (!meta.transactionCount) {
    return (
      <div className="analysis-page">
        {heading}
        <Empty
          title="Bu dönemde henüz işlem yok"
          description={
            state.transactions.length
              ? 'Başka bir ay seçebilir veya bu döneme yeni bir kayıt ekleyebilirsin.'
              : 'İlk giderini ekle ya da banka ekstreni yükle. Harcamaların burada kategorilere ayrılır.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={openEntry}>
                <Plus size={16} /> Gider ekle
              </Button>
              <Button onClick={() => openImport()}>
                <Upload size={16} /> Ekstre yükle
              </Button>
            </div>
          }
        />
        {merchantPatterns}
      </div>
    )
  }

  return (
    <div className="analysis-page">
      {heading}

      {/* Flat Hairline Period Summary Strip (zero duplication of Kokpit Sankey) */}
      <section className="neta-surface min-w-0 overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-4 md:p-5">
            <div className="text-label font-medium text-muted">Net harcama</div>
            <div className="mt-1 text-figure font-semibold tracking-[-0.028em] text-negative">
              {privateMode ? '••••' : <MoneyValue value={totals.netSpend} duration={0} />}
            </div>
          </div>

          <div className="p-4 md:p-5">
            <div className="text-label font-medium text-muted">Kaydedilen gelir</div>
            {totals.income > 0 ? (
              <div className="mt-1 text-figure font-semibold tracking-[-0.028em] text-positive">
                {privateMode ? '••••' : <MoneyValue value={totals.income} duration={0} />}
              </div>
            ) : (
              <button
                type="button"
                onClick={openIncomeEntry}
                className="mt-1 min-h-[44px] text-left text-label font-medium text-accent-text hover:underline"
              >
                Gelirini gir →
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 p-4 md:p-5">
            <div>
              <div className="text-label font-medium text-muted">Gelirden kalan</div>
              <div
                className={clsx(
                  'mt-1 text-figure font-semibold tracking-[-0.028em]',
                  totals.income <= 0
                    ? 'text-faint'
                    : totals.net >= 0
                      ? 'text-positive'
                      : 'text-negative',
                )}
              >
                {privateMode ? '••••' : totals.income > 0 ? <MoneyValue value={totals.net} duration={0} /> : '—'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDetail((v) => !v)}
              aria-expanded={detail}
              className="quiet-button shrink-0"
            >
              Hesap
              <ChevronDown size={15} className={clsx('transition-transform duration-150', detail && 'rotate-180')} />
            </button>
          </div>
        </div>

        {detail && (
          <dl className="space-y-1 border-t border-line bg-sunken px-4 py-3 md:px-5">
            <DetailRow
              label="Kaydedilen gelir"
              value={privateMode ? '••••' : money2(totals.income)}
              note={totals.income > 0 ? 'dönem geliri' : 'eklenmedi'}
            />
            <DetailRow
              label="Brüt harcama"
              value={privateMode ? '••••' : money2(totals.spend)}
              note={`${count(meta.spendCount)} işlem`}
            />
            <DetailRow label="− İadeler" value={privateMode ? '••••' : money2(totals.refunds)} />
            <DetailRow label="= Net harcama" value={privateMode ? '••••' : money2(totals.netSpend)} />
            <DetailRow
              label="Kart borcu ödemesi"
              value={privateMode ? '••••' : money2(totals.payments)}
              note="harcama değil"
            />
          </dl>
        )}
      </section>

      {/* Main 12-Col Breakdown: Daily Velocity (7) + Categories & Limits (5) */}
      <div className="analysis-main-grid">
        <OverviewDaily
          key={`spending:${month}`}
          days={dailySpending.days}
          peak={dailySpending.peak}
          transactions={periodRows}
          privateMode={privateMode}
          unavailable={
            month === 'all'
              ? 'Günlük harcamaları görmek için üstten tek bir ay seç.'
              : month > monthOf(today)
                ? 'Bu ay henüz başlamadı.'
                : 'Bu ay için harcama veya iade kaydı yok.'
          }
          onDay={(day) =>
            openTransactions({
              day,
              title: fullDayLabel(day),
              kinds: ['expense', 'refund'],
            })
          }
        />

        <section className="neta-surface min-w-0 p-5">
          <Section
            title="Kategoriler"
            description="İşlemleri görmek için bir satıra dokun."
            actions={
              <Button size="sm" onClick={openBudgets}>
                Limitler
              </Button>
            }
          >
            {categories.length === 0 ? (
              <Empty
                compact
                title="Kategorize edilmiş gider yok"
                description="Gelir ve kart borcu ödemeleri bu listeye eklenmez."
                action={
                  <Button onClick={openEntry}>
                    <Plus size={16} /> Gider ekle
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="-mx-2 divide-y divide-line">
                  {shownCategories.map((stat) => {
                    const budget = budgets.items.find((b) => b.category === stat.id)
                    const denom = budget?.limit || categories[0]?.total || 1
                    const barColor =
                      budget?.status === 'over'
                        ? 'var(--negative)'
                        : budget?.status === 'warning'
                          ? 'var(--warning)'
                          : stat.color
                    return (
                      <li key={stat.id}>
                        <button
                          type="button"
                          onClick={() => openTransactions({ category: stat.id })}
                          className="w-full rounded-[var(--radius-sm)] px-2 py-2.5 text-left transition-colors hover:bg-hover"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ background: stat.color }}
                                aria-hidden
                              />
                              <span className="truncate text-body font-medium text-ink">{stat.label}</span>
                              {budget && budget.status !== 'ok' && (
                                <Badge tone={budget.status === 'over' ? 'negative' : 'warning'}>
                                  {budget.status === 'over' ? 'Aşıldı' : 'Yaklaşıyor'}
                                </Badge>
                              )}
                            </span>
                            <span className="num shrink-0 text-body font-semibold text-ink">
                              {privateMode ? '••••' : money2(stat.total)}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center gap-3">
                            <AnimatedProgress value={stat.total} max={denom} color={barColor} height={5} className="flex-1" />
                            <span className="num shrink-0 text-right text-label text-faint" data-masked={privateMode ? 'true' : undefined}>
                              {privateMode
                                ? '••'
                                : budget
                                  ? `/ ${money(budget.limit)}`
                                  : `${percent(stat.share * 100)} · ${count(stat.count)}`}
                            </span>
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <BreakdownFooter
                  categories={categories}
                  shown={shownCategories.length}
                  refundsOutside={totals.unallocatedRefunds}
                  netSpend={totals.netSpend}
                  onOpenRefunds={() => openTransactions({ kinds: ['refund'], title: 'İade ve indirimler' })}
                />
                {categories.length > 6 && (
                  <Button
                    variant="ghost"
                    className="mt-2 w-full"
                    onClick={() => setAllCategories((value) => !value)}
                    aria-expanded={allCategories}
                  >
                    {allCategories ? 'İlk 6 kategoriyi göster' : `${count(categories.length)} kategorinin tümü`}
                    <ChevronDown size={15} className={clsx('transition-transform duration-150', allCategories && 'rotate-180')} />
                  </Button>
                )}
              </>
            )}
          </Section>
        </section>
      </div>

      {merchantPatterns}

      {(monthly.length >= 2 || (limit > 0 && latest)) && (
        <SpendingDisclosure
          title={monthly.length >= 2 ? 'Aylar arası karşılaştırma' : 'Aylık harcama limiti'}
          description={
            monthly.length >= 2
              ? `${count(monthly.length)} ayın gelir, gider ve limit görünümü`
              : latest
                ? privateMode
                  ? `${monthLabel(latest.month)} · limit gizli`
                  : `${monthLabel(latest.month)} · ${money(latest.spend)} / ${money(limit)}`
                : undefined
          }
        >
          {monthly.length >= 2 && (
            <>
              {!privateMode && (
                <div className="mb-3">
                  <TrendPill value={trend.momPct} suffix="son iki tam ay" />
                </div>
              )}
              <MonthlyFlowChart data={monthly} height={210} showIncome privateMode={privateMode} />
              <p className="mt-2 text-label text-faint">Soluk sütunlar kısmi dönemleri gösterir.</p>
            </>
          )}
          {limit > 0 && latest && (
            <div className={monthly.length >= 2 ? 'mt-5 space-y-2' : 'space-y-2'}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-label text-muted">{monthLabel(latest.month)} · aylık limit</span>
                <span className="num text-label text-muted" data-masked={privateMode ? 'true' : undefined}>
                  {privateMode ? '•••• / ••••' : `${money(latest.spend)} / ${money(limit)}`}
                </span>
              </div>
              <Meter
                value={privateMode ? 0 : latest.spend}
                max={limit}
                tone={latest.spend > limit ? 'negative' : latest.spend > limit * 0.85 ? 'warning' : 'positive'}
              />
            </div>
          )}
        </SpendingDisclosure>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <RouteLink view="overview-detail" onNavigate={onNavigate} className="quiet-button">
          <Sparkles size={15} aria-hidden="true" /> Puan &amp; içgörüler
        </RouteLink>
        <RouteLink view="transactions" onNavigate={onNavigate} className="quiet-button">
          İşlemleri aç <ArrowRight size={15} aria-hidden="true" />
        </RouteLink>
      </div>
    </div>
  )
}

function SpendingDisclosure({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <details
      className="neta-surface group p-5"
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-left">
        <h2 className="text-title font-semibold text-ink">
          {title}
          {description && (
            <span className="mt-0.5 block text-label font-normal text-muted">{description}</span>
          )}
        </h2>
        <ChevronDown
          size={18}
          className="shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      {expanded && <div className="mt-4 space-y-5 border-t border-line pt-4">{children}</div>}
    </details>
  )
}

function DetailRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex min-h-[36px] items-baseline justify-between gap-3">
      <dt className="text-label text-muted">
        {label}
        {note && <span className="ml-2 text-faint">({note})</span>}
      </dt>
      <dd className="num text-label font-semibold text-ink">{value}</dd>
    </div>
  )
}
