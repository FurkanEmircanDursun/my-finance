import { useId, useMemo, useState } from 'react'
import { Check, Coins } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button } from '../../ui/primitives'
import { MoneyValue } from '../../ui/MoneyValue'
import { AnimatedProgress } from '../../ui/motion'
import { WhatIfWaterfallChart } from '../../ui/WhatIfWaterfallChart'
import { hapticTap } from '../../platform/haptics'
import type { GoalProgress } from '../../analytics/goal'
import { simulateWhatIf } from '../../analytics/whatIf'
import { portfolioValue } from '../../domain/assets'
import { cachedAssetRates } from '../../platform/rates'
import { count, money } from '../../core/money'
import { monthLabel, monthOf, todayKey } from '../../core/date'
import { useFinancialData, usePeriodStore } from '../../store/AppStore'
import { navigateTo } from '../../app/navigation'
import { RouteLink } from '../../app/RouteLink'
import { useFeedback } from '../../ui/Feedback'

const TARGET_PRESETS = [
  { label: '100.000 ₺', value: 100_000_00 },
  { label: '250.000 ₺', value: 250_000_00 },
  { label: '500.000 ₺', value: 500_000_00 },
  { label: '1.000.000 ₺', value: 1_000_000_00 },
] as const

const EXTRA_SAVINGS_PRESETS = [
  { label: '+0 ₺', value: 0 },
  { label: '+2.500 ₺', value: 2_500_00 },
  { label: '+5.000 ₺', value: 5_000_00 },
  { label: '+10.000 ₺', value: 10_000_00 },
] as const

export function WhatIfScenarioBridge({
  goal,
  monthlyIncome,
  monthlySpend,
  privateMode = false,
}: {
  goal: GoalProgress | null
  monthlyIncome: number
  monthlySpend: number
  privateMode?: boolean
}) {
  const headingId = useId()
  const { profile, statements, dispatch } = useFinancialData()
  const { filters } = usePeriodStore()
  const feedback = useFeedback()
  const holdings = profile.assets ?? []
  const snapshot = useMemo(() => cachedAssetRates(), [])
  const portfolio = useMemo(
    () => portfolioValue(holdings, snapshot?.quotes ?? {}),
    [holdings, snapshot],
  )
  const portfolioTotalMinor = portfolio.total ?? portfolio.knownValue ?? 0

  const statementDebtMinor = useMemo(
    () =>
      statements.reduce((sum, st) => {
        const debt = st.summary?.totalDebt ?? st.reconciliation?.printedDebt ?? 0
        return sum + Math.max(0, debt)
      }, 0),
    [statements],
  )

  const defaultTarget = goal?.goal.targetAmount ?? 250_000_00
  const [targetAmount, setTargetAmount] = useState<number>(defaultTarget)
  const [extraMonthlySavings, setExtraMonthlySavings] = useState<number>(5_000_00)
  const [includePortfolio, setIncludePortfolio] = useState<boolean>(portfolioTotalMinor > 0)
  const [deductCardDebt, setDeductCardDebt] = useState<boolean>(false)

  const baseSaved = goal?.currentActual ?? Math.max(0, profile.currentBalance)
  const currentMonthlySavings =
    goal?.averageMonthlyPaceSoFar && goal.averageMonthlyPaceSoFar > 0
      ? goal.averageMonthlyPaceSoFar
      : monthlyIncome > 0
        ? Math.max(0, monthlyIncome - monthlySpend)
        : 10_000_00

  const asOfMonth =
    filters.month !== 'all' ? filters.month : monthOf(todayKey())

  const projection = useMemo(
    () =>
      simulateWhatIf({
        targetAmount,
        baseSaved,
        baseMonthlySavings: currentMonthlySavings,
        extraMonthlySavings,
        portfolioTotalMinor,
        includePortfolio,
        statementDebtMinor,
        deductCardDebt,
        asOfMonth,
      }),
    [
      targetAmount,
      baseSaved,
      currentMonthlySavings,
      extraMonthlySavings,
      portfolioTotalMinor,
      includePortfolio,
      statementDebtMinor,
      deductCardDebt,
      asOfMonth,
    ],
  )

  const applyScenarioToGoal = () => {
    const previousGoal = profile.goal
    const nextTargetMonth =
      projection.simulatedTargetMonth && projection.simulatedTargetMonth > asOfMonth
        ? projection.simulatedTargetMonth
        : monthOf(todayKey())
    const nextGoal = {
      targetAmount: projection.targetAmount,
      targetMonth: nextTargetMonth,
      startMonth: previousGoal?.startMonth ?? asOfMonth,
      startingAmount: Math.max(0, projection.simulatedStartingCapital),
    }
    dispatch({ type: 'setProfile', profile: { goal: nextGoal } })
    feedback({
      message: `Hedef güncellendi: ${money(nextGoal.targetAmount)} (${monthLabel(nextGoal.targetMonth)})`,
      undo: () => dispatch({ type: 'setProfile', profile: { goal: previousGoal } }),
    })
  }

  return (
    <section
      className="neta-surface space-y-5 p-5"
      aria-labelledby={headingId}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-title font-semibold text-ink">Tasarruf senaryosu</h2>
          <p className="mt-0.5 text-label text-muted">
            Ek tasarruf ve portföy etkisini hedef tarihine göre simüle et.
          </p>
        </div>
        <RouteLink className="quiet-button" view="assets" onNavigate={navigateTo}>
          <Coins size={14} aria-hidden="true" /> Varlıklar
        </RouteLink>
      </div>

      <div className="grid gap-6 border-t border-line pt-5 lg:grid-cols-12">
        <div className="min-w-0 divide-y divide-line lg:col-span-7">
          <div className="space-y-2.5 pb-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-label font-medium text-ink">Hedef tutar</span>
              <strong className="num text-body font-semibold text-accent-text" data-masked={privateMode ? 'true' : undefined}>
                {privateMode ? '••••' : money(targetAmount)}
              </strong>
            </div>
            <div className="flex flex-wrap gap-2">
              {TARGET_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    hapticTap()
                    setTargetAmount(preset.value)
                  }}
                  aria-pressed={targetAmount === preset.value}
                  className={clsx(
                    'min-h-[44px] rounded-[var(--radius)] border px-3 text-label font-medium num transition-colors',
                    targetAmount === preset.value
                      ? 'border-transparent bg-cta text-cta-text'
                      : 'border-line bg-bg text-muted hover:text-ink',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="whatif-extra-slider" className="text-label font-medium text-ink">
                Aylık ek tasarruf
              </label>
              <span className="num text-body font-semibold text-positive" data-masked={privateMode ? 'true' : undefined}>
                {privateMode ? '•••• / ay' : `+${money(extraMonthlySavings)} / ay`}
              </span>
            </div>
            <input
              id="whatif-extra-slider"
              type="range"
              min={0}
              max={50_000_00}
              step={1_000_00}
              value={extraMonthlySavings}
              aria-valuetext={privateMode ? 'Tutar gizli' : `+${money(extraMonthlySavings)} / ay`}
              onChange={(e) => setExtraMonthlySavings(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted num" data-masked={privateMode ? 'true' : undefined}>
                Mevcut: {privateMode ? '••••' : money(currentMonthlySavings)}/ay →{' '}
                <strong className="font-medium text-ink">
                  {privateMode ? '••••' : money(projection.simulatedMonthlyPace)}/ay
                </strong>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXTRA_SAVINGS_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      hapticTap()
                      setExtraMonthlySavings(p.value)
                    }}
                    aria-pressed={extraMonthlySavings === p.value}
                    className={clsx(
                      'min-h-[44px] rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium num transition-colors',
                      extraMonthlySavings === p.value
                        ? 'border-transparent bg-cta text-cta-text'
                        : 'border-line bg-bg text-muted hover:text-ink',
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 pt-4 sm:grid-cols-2">
            <button
              type="button"
              role="switch"
              aria-checked={includePortfolio}
              onClick={() => {
                hapticTap()
                setIncludePortfolio((v) => !v)
              }}
              className={clsx(
                'flex min-h-[56px] items-center justify-between gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left transition-[background-color,border-color]',
                includePortfolio
                  ? 'border-accent-border bg-accent-soft'
                  : 'border-line bg-bg hover:border-line-strong',
              )}
            >
              <div className="min-w-0">
                <span className="block text-label font-medium text-ink">
                  Varlık portföyünü dahil et
                </span>
                <span className="num mt-0.5 block text-xs text-muted" data-masked={privateMode ? 'true' : undefined}>
                  {portfolioTotalMinor > 0
                    ? privateMode
                      ? `•••• (${count(holdings.length)} kalem)`
                      : `+${money(portfolioTotalMinor)} (${count(holdings.length)} kalem)`
                    : 'Kayıtlı varlık yok'}
                </span>
              </div>
              <Badge tone={includePortfolio ? 'accent' : 'neutral'}>
                {includePortfolio ? 'Dahil' : 'Hariç'}
              </Badge>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={deductCardDebt}
              onClick={() => {
                hapticTap()
                setDeductCardDebt((v) => !v)
              }}
              className={clsx(
                'flex min-h-[56px] items-center justify-between gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left transition-[background-color,border-color]',
                deductCardDebt
                  ? 'border-warning/40 bg-warning-soft'
                  : 'border-line bg-bg hover:border-line-strong',
              )}
            >
              <div className="min-w-0">
                <span className="block text-label font-medium text-ink">
                  Kart borcunu düş
                </span>
                <span className="num mt-0.5 block text-xs text-muted" data-masked={privateMode ? 'true' : undefined}>
                  {statementDebtMinor > 0
                    ? privateMode
                      ? '••••'
                      : `−${money(statementDebtMinor)}`
                    : 'Ekstre borcu yok'}
                </span>
              </div>
              <Badge tone={deductCardDebt ? 'warning' : 'neutral'}>
                {deductCardDebt ? 'Düşüldü' : 'Hariç'}
              </Badge>
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between border-t border-line pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-label font-medium text-muted">
                  Tahmini sonuç
                </span>
                <div className="mt-1 text-display font-bold text-ink num">
                  {projection.simulatedMonthsToTarget === 0
                    ? 'Hedefe ulaşıldı'
                    : projection.simulatedMonthsToTarget !== null
                      ? `${count(projection.simulatedMonthsToTarget)} ay`
                      : 'Tasarruf gerekli'}
                </div>
                {projection.simulatedTargetMonth && (
                  <span className="mt-0.5 block text-label text-muted">
                    Tamamlanma:{' '}
                    <strong className="font-medium text-ink">
                      {monthLabel(projection.simulatedTargetMonth)}
                    </strong>
                  </span>
                )}
              </div>

              {projection.monthsSaved !== null && projection.monthsSaved > 0 && (
                <Badge tone="positive">
                  {count(projection.monthsSaved)} ay erken
                </Badge>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-label">
                <span className="text-muted">Başlangıç sermayesi</span>
                <strong className="num font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                  {privateMode
                    ? '•••• (••%)'
                    : `${money(projection.simulatedStartingCapital)} (%${projection.coverageRatioPct})`}
                </strong>
              </div>
              <AnimatedProgress
                value={privateMode ? 0 : projection.coverageRatioPct}
                max={100}
                tone="accent"
                height={6}
              />
            </div>

            <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3.5">
              <div className="min-w-0">
                <dt className="text-xs text-muted">Mevcut tempo</dt>
                <dd className="num mt-0.5 text-body font-medium text-ink">
                  {projection.baselineMonthsToTarget !== null
                    ? `${count(projection.baselineMonthsToTarget)} ay`
                    : '—'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">12 ay sonu servet</dt>
                <dd className="num mt-0.5 break-words text-body font-semibold text-positive">
                  <MoneyValue value={projection.twelveMonthProjectedWealth} decimals={false} duration={0} privateMode={privateMode} />
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <Button
              size="sm"
              variant="primary"
              className="w-full whitespace-normal text-center"
              onClick={applyScenarioToGoal}
            >
              <Check size={15} className="shrink-0" /> Tasarruf hedefi olarak kaydet
            </Button>
          </div>
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <WhatIfWaterfallChart
          baseSaved={baseSaved}
          portfolioIncluded={includePortfolio ? portfolioTotalMinor : 0}
          debtDeducted={deductCardDebt ? statementDebtMinor : 0}
          baseTwelveMonthSavings={currentMonthlySavings * 12}
          extraTwelveMonthSavings={extraMonthlySavings * 12}
          targetAmount={targetAmount}
          privateMode={privateMode}
        />
      </div>
    </section>
  )
}
