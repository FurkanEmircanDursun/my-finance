import { useId, useMemo, useState } from 'react'
import { Check, Coins } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button } from '../../ui/primitives'
import { MoneyValue } from '../../ui/MoneyValue'
import { AnimatedProgress } from '../../ui/motion'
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
}: {
  goal: GoalProgress | null
  monthlyIncome: number
  monthlySpend: number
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
      className="bento-card space-y-5"
      aria-labelledby={headingId}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-title font-semibold text-ink">Tasarruf senaryosu</h2>
          <p className="mt-1 text-label text-muted">
            Varlıkların, ek tasarrufun ve kart borcunun hedef tarihini nasıl değiştirdiğini gör.
          </p>
        </div>
        <RouteLink className="quiet-button" view="assets" onNavigate={navigateTo}>
          <Coins size={14} aria-hidden="true" /> Varlıkları aç
        </RouteLink>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="space-y-2.5 rounded-[var(--radius)] border border-line bg-sunken p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-label font-medium text-ink">Hedef Birikim Tutarı</span>
              <strong className="num text-body font-semibold text-accent-text">
                {money(targetAmount)}
              </strong>
            </div>
            <div className="flex flex-wrap gap-2">
              {TARGET_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setTargetAmount(preset.value)}
                  aria-pressed={targetAmount === preset.value}
                  className={clsx(
                    'min-h-[44px] rounded-[var(--radius)] border px-3 text-label font-medium num transition-colors',
                    targetAmount === preset.value
                      ? 'border-accent-border bg-accent-soft text-accent-text'
                      : 'border-line bg-raised text-muted hover:text-ink',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-[var(--radius)] border border-line bg-sunken p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="whatif-extra-slider" className="text-label font-medium text-ink">
                Aylık Tasarrufu Artır
              </label>
              <span className="num text-body font-semibold text-positive">
                +{money(extraMonthlySavings)} / ay
              </span>
            </div>
            <input
              id="whatif-extra-slider"
              type="range"
              min={0}
              max={50_000_00}
              step={1_000_00}
              value={extraMonthlySavings}
              onChange={(e) => setExtraMonthlySavings(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted num">
                Baz tempo: {money(currentMonthlySavings)}/ay → Yeni:{' '}
                <strong className="font-medium text-ink">{money(projection.simulatedMonthlyPace)}/ay</strong>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXTRA_SAVINGS_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setExtraMonthlySavings(p.value)}
                    aria-pressed={extraMonthlySavings === p.value}
                    className={clsx(
                      'min-h-[44px] rounded-lg border px-2.5 text-xs font-medium num transition-colors',
                      extraMonthlySavings === p.value
                        ? 'border-accent-border bg-accent-soft text-accent-text'
                        : 'border-line bg-raised text-muted hover:text-ink',
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              role="switch"
              aria-checked={includePortfolio}
              onClick={() => setIncludePortfolio((v) => !v)}
              className={clsx(
                'flex min-h-[60px] items-center justify-between gap-3 rounded-[var(--radius)] border p-3.5 text-left transition-all',
                includePortfolio
                  ? 'border-accent-border bg-accent-soft'
                  : 'border-line bg-sunken hover:border-line-strong',
              )}
            >
              <div className="min-w-0">
                <span className="block text-label font-medium text-ink">
                  Varlık Portföyünü Dahil Et
                </span>
                <span className="num mt-0.5 block text-xs text-muted">
                  {portfolioTotalMinor > 0
                    ? `+${money(portfolioTotalMinor)} (${count(holdings.length)} kalem)`
                    : 'Portföyde kayıtlı varlık yok'}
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
              onClick={() => setDeductCardDebt((v) => !v)}
              className={clsx(
                'flex min-h-[60px] items-center justify-between gap-3 rounded-[var(--radius)] border p-3.5 text-left transition-all',
                deductCardDebt
                  ? 'border-warning/40 bg-warning-soft'
                  : 'border-line bg-sunken hover:border-line-strong',
              )}
            >
              <div className="min-w-0">
                <span className="block text-label font-medium text-ink">
                  Kart Borcunu Bu Ay Kapat
                </span>
                <span className="num mt-0.5 block text-xs text-muted">
                  {statementDebtMinor > 0
                    ? `−${money(statementDebtMinor)} ekstre borcu`
                    : 'Kayıtlı ekstre borcu yok'}
                </span>
              </div>
              <Badge tone={deductCardDebt ? 'warning' : 'neutral'}>
                {deductCardDebt ? 'Düşüldü' : 'Hariç'}
              </Badge>
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-[var(--radius-lg)] border border-accent-border bg-sunken p-4 sm:p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-micro font-medium uppercase text-faint">
                  Simülasyon Sonucu
                </span>
                <div className="mt-1 text-display font-bold text-ink num">
                  {projection.simulatedMonthsToTarget === 0
                    ? 'Hedefe Ulaşıldı!'
                    : projection.simulatedMonthsToTarget !== null
                      ? `${count(projection.simulatedMonthsToTarget)} ay`
                      : 'Tasarruf gerekli'}
                </div>
                {projection.simulatedTargetMonth && (
                  <span className="mt-0.5 block text-label text-muted">
                    Tahmini tamamlanma:{' '}
                    <strong className="font-medium text-ink">
                      {monthLabel(projection.simulatedTargetMonth)}
                    </strong>
                  </span>
                )}
              </div>

              {projection.monthsSaved !== null && projection.monthsSaved > 0 && (
                <Badge tone="positive">
                  {count(projection.monthsSaved)} ay daha erken
                </Badge>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-label">
                <span className="text-muted">Simüle başlangıç sermayesi</span>
                <strong className="num font-semibold text-ink">
                  {money(projection.simulatedStartingCapital)} (%{projection.coverageRatioPct})
                </strong>
              </div>
              <AnimatedProgress
                value={projection.coverageRatioPct}
                max={100}
                tone="accent"
                height={7}
              />
            </div>

            <dl className="grid grid-cols-1 gap-3 border-t border-line pt-3.5 min-[380px]:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-faint">Mevcut Tempoyla Süre</dt>
                <dd className="num mt-0.5 text-body font-medium text-muted">
                  {projection.baselineMonthsToTarget !== null
                    ? `${count(projection.baselineMonthsToTarget)} ay`
                    : '—'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-faint">12 Ay Sonu Tahmini Servet</dt>
                <dd className="num mt-0.5 break-words text-body font-semibold text-positive">
                  <MoneyValue value={projection.twelveMonthProjectedWealth} decimals={false} />
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <Button
              size="sm"
              variant="primary"
              className="w-full whitespace-normal text-center"
              onClick={applyScenarioToGoal}
            >
              <Check size={15} className="shrink-0" /> Bu senaryoyu tasarruf hedefi olarak kaydet
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
