import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Button, Meter, Section, Segmented } from '../ui/primitives'
import { CommitmentChart } from '../ui/charts'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceNotice } from '../ui/FinanceNotice'
import { AnimatedProgress } from '../ui/motion'
import { useFeedback } from '../ui/Feedback'
import { buildUpcomingPayments } from '../analytics/upcoming'
import { buildSmartBudgetSuggestions } from '../analytics/smartBudgets'
import { count, money, percent } from '../core/money'
import { monthLabel, todayKey } from '../core/date'
import type { CategoryId } from '../domain/categories'
import { useDerivedAnalytics, useFinancialData, usePeriodStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { useExplore } from '../app/ExploreContext'
import { useBilling } from '../billing/BillingContext'
import { ProGate } from '../ui/ProGate'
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

export function FutureView({ privateMode = false }: { privateMode?: boolean }) {
  const { transactions, profile, statements, dispatch } = useFinancialData()
  const { filters } = usePeriodStore()
  const { analysis, overall } = useDerivedAnalytics()
  const feedback = useFeedback()
  const {
    openSettings,
    openImport,
    openEntry,
    openBudgets,
    openIncome,
    openTransactions,
    openPaywall,
  } = useSheets()
  const { exploring } = useExplore()
  const { isFeatureUnlocked } = useBilling()
  const whatIfLocked = !exploring && !isFeatureUnlocked('what_if')
  const smartBudgetsLocked = !exploring && !isFeatureUnlocked('smart_budgets')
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

  const smartBudgets = useMemo(
    () => buildSmartBudgetSuggestions(transactions, profile.budgets, 4),
    [transactions, profile.budgets],
  )

  const applyAllSmartBudgets = () => {
    if (!smartBudgets.suggestions.length) return
    if (smartBudgetsLocked) {
      openPaywall('smart_budgets')
      return
    }
    hapticTap()
    const previousBudgets = profile.budgets
    const previousLimit = profile.spendingLimit
    const merged = [
      ...previousBudgets,
      ...smartBudgets.suggestions.map((s) => ({ category: s.category, limit: s.suggestedLimit })),
    ]
    dispatch({
      type: 'setProfile',
      profile: {
        budgets: merged,
        ...(previousLimit === 0 && smartBudgets.suggestedSpendingLimit
          ? { spendingLimit: smartBudgets.suggestedSpendingLimit }
          : {}),
      },
    })
    feedback({
      message: `${smartBudgets.suggestions.length} kategori limiti tek tıkla eklendi`,
      undo: () => {
        dispatch({ type: 'setProfile', profile: { budgets: previousBudgets, spendingLimit: previousLimit } })
        return 'Önerilen bütçeler geri alındı'
      },
    })
  }

  const applySingleSmartBudget = (category: CategoryId, limitVal: number, label: string) => {
    hapticTap()
    const previousBudgets = profile.budgets
    dispatch({
      type: 'setProfile',
      profile: {
        budgets: [...previousBudgets, { category, limit: limitVal }],
      },
    })
    feedback({
      message: `${label} için ${money(limitVal)} limiti eklendi`,
      undo: () => {
        dispatch({ type: 'setProfile', profile: { budgets: previousBudgets } })
        return `${label} limiti geri alındı`
      },
    })
  }
  const next = commitments[0]
  const twelveMonthTotal = commitments.reduce((s, m) => s + m.total, 0)
  const heaviest = commitments.reduce(
    (max, m) => (m.total > (max?.total ?? 0) ? m : max),
    commitments[0] as (typeof commitments)[number] | undefined,
  )

  const periodText = filters.month === 'all' ? 'Tüm dönemler' : monthLabel(filters.month)

  return (
    <div className="future-page">
      <header className="future-page-head">
        <h1>Plan</h1>
        <div role="group" aria-label="Plan bölümleri" className="future-page-head__switch">
          <Segmented
            options={planSections}
            value={section}
            onChange={changeSection}
            className="future-section-switch"
          />
        </div>
      </header>

      <div className="future-stack" hidden={section !== 'budget'}>
        <BudgetBalanceSection
          periodText={periodText}
          allPeriods={filters.month === 'all'}
          limit={limit}
          spend={spend}
          income={income}
          analysis={analysis}
          smartBudgets={smartBudgets}
          privateMode={privateMode}
          onApplyAllSmartBudgets={applyAllSmartBudgets}
          onApplySingleSmartBudget={applySingleSmartBudget}
          onOpenBudgets={openBudgets}
          onOpenIncome={openIncome}
          onOpenEntry={openEntry}
          onOpenCategory={(category) => openTransactions({ category })}
        />
      </div>

      {visited.has('payments') && (
        <div className="future-stack" hidden={section !== 'payments'}>
          {upcoming.length > 0 ? (
            <UpcomingSection payments={upcoming} privateMode={privateMode} />
          ) : (
            <section className="neta-surface p-5">
              <Section title="Yaklaşan ödemeler" description="Önümüzdeki 45 gün">
                <p className="max-w-xl text-body text-muted">
                  Kayıtlı ödeme görünmüyor. Ekstreni yükleyerek son ödeme tarihlerini takibe al.
                </p>
                <Button size="sm" className="mt-3" onClick={() => openImport()}>
                  <Upload size={15} aria-hidden="true" /> Ekstre yükle
                </Button>
              </Section>
            </section>
          )}

          <RecurringPayments
            active={activeRecurring}
            stopped={recurring.filter((payment) => payment.status === 'lapsed')}
            privateMode={privateMode}
            onOpen={(payment) => openTransactions({ merchant: payment.merchant, title: payment.label, overall: true })}
          />

          <section className="neta-surface p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-title font-semibold text-ink">12 aylık ödeme yükü</h2>
              {twelveMonthTotal > 0 && (
                <div className="text-figure font-semibold text-ink">
                  <MoneyValue value={twelveMonthTotal} decimals={false} duration={0} privateMode={privateMode} />
                  <span className="ml-1.5 text-label font-normal text-muted">/ 12 ay</span>
                </div>
              )}
            </div>

            <p className="mt-2 max-w-2xl text-body text-muted">
              {next && next.total > 0 ? (
                <>
                  <span className="font-medium text-ink">{monthLabel(next.month)}</span> için{' '}
                  <span className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : money(next.total)}
                  </span>{' '}
                  bağlı.{' '}
                </>
              ) : (
                'Kayıtlı taksit veya aktif düzenli ödeme görünmüyor. '
              )}
              {heaviest && heaviest.total > 0 && (
                <>
                  En yoğun ay <span className="font-medium text-ink">{monthLabel(heaviest.month)}</span>:{' '}
                  <span className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : money(heaviest.total)}
                  </span>.{' '}
                </>
              )}
              {[
                open.length > 0 ? `${count(open.length)} açık taksit` : null,
                activeRecurring.length > 0 ? `${count(activeRecurring.length)} aktif abonelik` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>

            {income > 0 && next && next.total > 0 && (
              <div className="mt-4 space-y-2 border-t border-line pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="text-label text-muted">
                    {monthLabel(next.month)} yükü gelirin{' '}
                    <strong className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••%' : percent((next.total / income) * 100)}
                    </strong>
                    &apos;i
                  </span>
                  <span className="num text-label text-faint" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '•••• / ••••' : `${money(next.total)} / ${money(income)}`}
                  </span>
                </div>
                {!privateMode && (
                  <Meter
                    value={next.total}
                    max={income}
                    tone={next.total > income * 0.4 ? 'negative' : next.total > income * 0.25 ? 'warning' : 'positive'}
                  />
                )}
              </div>
            )}

            {twelveMonthTotal > 0 && (
              <div className="mt-5 border-t border-line pt-5">
                <CommitmentChart data={commitments} height={225} privateMode={privateMode} />
              </div>
            )}
          </section>

          {open.length > 0 && (
            <FutureDisclosure
              title="Açık taksit planları"
              description={`${count(open.length)} plan · kalan ${privateMode ? '••••' : money(open.reduce((s, p) => s + p.remainingAmount, 0))}`}
            >
              <ul className="-mx-2 divide-y divide-line">
                {open.map((plan) => (
                  <li key={plan.id} className="px-2 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-body font-medium text-ink">
                        {plan.label}{' '}
                        <small className="ml-1 text-label font-normal text-faint">({plan.bank})</small>
                      </span>
                      <span className="num shrink-0 text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money(plan.monthlyAmount, { decimals: true })}
                        <span className="ml-1 text-label font-normal text-faint">/ay</span>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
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
        <div className="future-stack" hidden={section !== 'scenario'}>
          {goal ? (
            <GoalSection goal={goal} privateMode={privateMode} onOpenSettings={openSettings} />
          ) : (
            <section className="neta-surface p-5">
              <Section
                title="Tasarruf hedefi"
                description="Bir tutar ve tarih belirleyerek ilerlemeni takip et."
                actions={<Button size="sm" onClick={openSettings}>Hedef belirle</Button>}
                children={null}
              />
            </section>
          )}

          <ProGate
            locked={whatIfLocked}
            title="What-If senaryo köprüsü"
            summary="Gelir, tasarruf ve ek ödeme değişimlerinin 12 aylık etkisini canlı şelale grafiğinde ölç."
            trigger="what_if"
            onUnlock={openPaywall}
          >
            <WhatIfScenarioBridge
              goal={goal}
              monthlyIncome={income}
              monthlySpend={spend}
              privateMode={privateMode}
            />
          </ProGate>

          {hasForecast && (forecast.totalIn > 0 || forecast.hasOpeningBalance) ? (
            <FutureDisclosure
              title="30, 60 ve 90 günlük nakit akışı"
              description="Sabit gelir, taksit ve aboneliklerle beklenen bakiyeni incele."
            >
              <ForecastSection forecast={forecast} privateMode={privateMode} onOpenSettings={openSettings} />
            </FutureDisclosure>
          ) : (
            <section className="neta-surface p-5">
              <Section
                title="30, 60 ve 90 günlük nakit akışı"
                description="Tahmini bakiyeni görmek için aylık gelirini veya başlangıç nakdini gir."
              >
                <Button size="sm" onClick={openSettings}>Nakit ayarlarını aç</Button>
              </Section>
            </section>
          )}
        </div>
      )}

      <FinanceNotice />
    </div>
  )
}
