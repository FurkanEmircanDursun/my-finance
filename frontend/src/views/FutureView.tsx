import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Button, Meter, Section, Segmented } from '../ui/primitives'
import { CommitmentChart } from '../ui/charts'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceNotice } from '../ui/FinanceNotice'
import { AnimatedProgress, Stagger } from '../ui/motion'
import { buildUpcomingPayments } from '../analytics/upcoming'
import { count, money, percent } from '../core/money'
import { monthLabel, todayKey } from '../core/date'
import { useDerivedAnalytics, useFinancialData, usePeriodStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { useNavigationEntry, type AppRoute } from '../app/navigation'
import { hapticTap } from '../platform/haptics'
import { BudgetBalanceSection } from './future/BudgetBalanceSection'
import { FutureDisclosure, RecurringPayments, UpcomingSection } from './future/PaymentsSections'
import { ForecastSection, GoalSection } from './future/ForecastAndGoalSections'
import { WhatIfScenarioBridge } from './future/WhatIfScenarioBridge'
import './future.css'

type PlanSection = NonNullable<AppRoute['futureSection']>
const planSections: Array<{ value: PlanSection; label: string }> = [
  { value: 'budget', label: 'Bütçe' },
  { value: 'payments', label: 'Ödemeler' },
  { value: 'scenario', label: 'Senaryo' },
]

interface PlanSectionState {
  section: PlanSection
  visited: ReadonlySet<PlanSection>
}

function selectPlanSection(current: PlanSectionState, section: PlanSection): PlanSectionState {
  if (current.section === section) return current
  const visited = current.visited.has(section) ? current.visited : new Set([...current.visited, section])
  return { section, visited }
}

export function FutureView() {
  const { profile, statements } = useFinancialData()
  const { filters } = usePeriodStore()
  const { analysis, overall } = useDerivedAnalytics()
  const {
    openSettings,
    openImport,
    openEntry,
    openBudgets,
    openIncome,
    openTransactions,
  } = useSheets()
  const entry = useNavigationEntry()
  const requestedSection = entry.route.view === 'future' ? entry.route.futureSection : undefined
  const sectionByEntry = useRef(new Map<string, PlanSection>())
  const [{ section, visited }, setActiveSection] = useState<PlanSectionState>(() => {
    const initial = requestedSection ?? 'budget'
    return { section: initial, visited: new Set(['budget', initial]) }
  })
  const { installments, commitments, recurring, goal, forecast } = overall

  useEffect(() => {
    if (!requestedSection || entry.flowIds.length) return
    const restoredSection = sectionByEntry.current.get(entry.id) ?? requestedSection
    setActiveSection((current) => selectPlanSection(current, restoredSection))
  }, [entry.id, entry.flowIds.length, requestedSection])

  const changeSection = (next: PlanSection) => {
    if (next === section) return
    hapticTap()
    if (requestedSection) sectionByEntry.current.set(entry.id, next)
    setActiveSection((current) => selectPlanSection(current, next))
  }

  const upcoming = useMemo(
    () => buildUpcomingPayments(recurring, statements, todayKey()),
    [recurring, statements],
  )

  const open = installments.filter((plan) => plan.remainingCount > 0)
  const activeRecurring = recurring.filter((r) => r.status === 'active')

  const income = analysis.totals.income > 0 ? analysis.totals.income : profile.monthlyIncome
  const spend = analysis.totals.netSpend
  const limit = profile.spendingLimit
  const hasForecast = forecast.totalIn > 0 || forecast.totalOut > 0

  const next = commitments[0]
  const twelveMonthTotal = commitments.reduce((s, m) => s + m.total, 0)
  const heaviest = commitments.reduce(
    (max, m) => (m.total > (max?.total ?? 0) ? m : max),
    commitments[0] as (typeof commitments)[number] | undefined,
  )

  const periodText = filters.month === 'all' ? 'Tüm dönemler' : monthLabel(filters.month)

  return (
    <div className="space-y-5">
      <header className="dashboard-title">
        <div>
          <h1>Plan ve bütçe</h1>
          <p>Harcamana sınır koy, yaklaşan ödemeleri ve tasarruf hedefini takip et.</p>
        </div>
      </header>

      <div role="group" aria-label="Plan ve bütçe bölümleri">
        <Segmented options={planSections} value={section} onChange={changeSection} className="future-section-switch" />
      </div>

      <div className="space-y-5" hidden={section !== 'budget'}>
        <BudgetBalanceSection
          periodText={periodText}
          allPeriods={filters.month === 'all'}
          limit={limit}
          spend={spend}
          income={income}
          analysis={analysis}
          onOpenBudgets={openBudgets}
          onOpenIncome={openIncome}
          onOpenEntry={openEntry}
          onOpenCategory={(category) => openTransactions({ category })}
        />
      </div>

      {visited.has('payments') && (
        <div className="space-y-5" hidden={section !== 'payments'}>
          <Stagger index={4}>
            {upcoming.length > 0 ? (
              <UpcomingSection payments={upcoming} />
            ) : (
              <div className="bento-card">
                <Section title="Yaklaşan ödemeler" description="Önümüzdeki 45 gün">
                  <p className="max-w-xl text-body text-muted">
                    Kayıtlı ödeme görünmüyor. Ekstreni yükleyerek son ödeme tarihlerini takibe al.
                  </p>
                  <Button size="sm" className="mt-3" onClick={() => openImport()}>
                    <Upload size={15} aria-hidden="true" /> Ekstre yükle
                  </Button>
                </Section>
              </div>
            )}
          </Stagger>

          <RecurringPayments
            active={activeRecurring}
            stopped={recurring.filter((payment) => payment.status === 'lapsed')}
            onOpen={(payment) => openTransactions({ merchant: payment.merchant, title: payment.label, overall: true })}
          />

          <Stagger index={5}>
            <section className="bento-card">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <h2 className="text-title font-semibold text-ink">12 aylık ödeme yükü</h2>
                {twelveMonthTotal > 0 && (
                  <div className="text-figure font-semibold text-ink">
                    <MoneyValue value={twelveMonthTotal} decimals={false} />
                    <span className="ml-1.5 text-label font-normal text-muted">/ 12 ay</span>
                  </div>
                )}
              </div>

              <p className="mt-3 max-w-2xl text-body text-muted">
                {next && next.total > 0 ? (
                  <>
                    <span className="font-medium text-ink">{monthLabel(next.month)}</span> için{' '}
                    <span className="num font-semibold text-ink">{money(next.total)}</span> bağlı.{' '}
                  </>
                ) : (
                  'Kayıtlı taksit veya aktif düzenli ödeme görünmüyor. '
                )}
                {heaviest && heaviest.total > 0 && (
                  <>
                    En yoğun ay <span className="font-medium text-ink">{monthLabel(heaviest.month)}</span>:{' '}
                    <span className="num font-semibold text-ink">{money(heaviest.total)}</span>.{' '}
                  </>
                )}
                {[
                  open.length > 0 ? `${count(open.length)} açık taksit planı` : null,
                  activeRecurring.length > 0 ? `${count(activeRecurring.length)} aktif abonelik` : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                {(open.length > 0 || activeRecurring.length > 0) && '.'}
              </p>

              {income > 0 && next && next.total > 0 && (
                <div className="mt-5 space-y-2 rounded-[var(--radius)] border border-line bg-sunken p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="text-label font-normal text-muted">
                      {monthLabel(next.month)} yükü, aylık gelirinin{' '}
                      <span className="num font-medium text-ink">
                        {percent((next.total / income) * 100)}
                      </span>
                      &apos;i
                    </span>
                    <span className="num text-label text-faint">
                      {money(next.total)} / {money(income)}
                    </span>
                  </div>
                  <Meter
                    value={next.total}
                    max={income}
                    tone={next.total > income * 0.4 ? 'negative' : next.total > income * 0.25 ? 'warning' : 'positive'}
                  />
                </div>
              )}

              {twelveMonthTotal > 0 && (
                <div className="mt-5 border-t border-line pt-5">
                  <CommitmentChart data={commitments} height={225} />
                </div>
              )}
            </section>
          </Stagger>

          {open.length > 0 && (
            <FutureDisclosure
              title="Açık taksit planları"
              description={`${count(open.length)} plan · kalan toplam ${money(open.reduce((s, p) => s + p.remainingAmount, 0))}`}
            >
              <ul className="-mx-2 divide-y divide-line mizan-scroll-box mizan-scroll-box--md">
                {open.map((plan) => (
                  <li key={plan.id} className="px-2 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-body font-medium text-ink">
                        {plan.label}{' '}
                        <small className="ml-1.5 text-label font-normal text-faint">({plan.bank})</small>
                      </span>
                      <span className="num shrink-0 text-body font-semibold text-ink">
                        {money(plan.monthlyAmount, { decimals: true })}
                        <span className="ml-1 text-label font-normal text-faint">/ay</span>
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3">
                      <AnimatedProgress value={plan.paidCount} max={plan.totalCount} tone="accent" height={6} className="flex-1" />
                      <span className="num shrink-0 text-right text-label text-faint">
                        {plan.paidCount}/{plan.totalCount} taksit · bitiş {monthLabel(plan.endMonth, true)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </FutureDisclosure>
          )}
        </div>
      )}

      {visited.has('scenario') && (
        <div className="space-y-5" hidden={section !== 'scenario'}>
          {goal ? (
            <GoalSection goal={goal} onOpenSettings={openSettings} />
          ) : (
            <section className="bento-card">
              <Section
                title="Tasarruf hedefi"
                description="Bir tutar ve tarih belirleyerek ilerlemeni takip et."
                actions={<Button size="sm" onClick={openSettings}>Hedef belirle</Button>}
                children={null}
              />
            </section>
          )}
          <Stagger index={3}>
            <WhatIfScenarioBridge
              goal={goal}
              monthlyIncome={income}
              monthlySpend={spend}
            />
          </Stagger>

          {hasForecast && (forecast.totalIn > 0 || forecast.hasOpeningBalance) ? (
            <FutureDisclosure
              title="30, 60 ve 90 günlük nakit akışı"
              description="Sabit gelir, taksit ve aboneliklerle beklenen bakiyeni incele."
            >
              <ForecastSection forecast={forecast} onOpenSettings={openSettings} />
            </FutureDisclosure>
          ) : (
            <div className="bento-card">
              <Section
                title="30, 60 ve 90 günlük nakit akışı"
                description="Tahmini bakiyeni görmek için aylık gelirini veya başlangıç nakdini gir."
              >
                <Button size="sm" onClick={openSettings}>Nakit ayarlarını aç</Button>
              </Section>
            </div>
          )}
        </div>
      )}

      <FinanceNotice />
    </div>
  )
}
