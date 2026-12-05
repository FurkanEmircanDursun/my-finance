import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Section, Segmented } from '../../ui/primitives'
import { CashFlowChart, GoalTrajectoryChart } from '../../ui/charts'
import { GOAL_STATUS_LABEL, type GoalProgress } from '../../analytics/goal'
import { sliceForecast, type CashFlowForecast } from '../../analytics/forecast'
import { money } from '../../core/money'
import { fullDayLabel, monthLabel } from '../../core/date'

type Horizon = '30' | '60' | '90'

export function ForecastSection({
  forecast,
  onOpenSettings,
}: {
  forecast: CashFlowForecast
  onOpenSettings: () => void
}) {
  const [horizon, setHorizon] = useState<Horizon>('30')
  const view = sliceForecast(forecast, Number(horizon))
  const negative = forecast.hasOpeningBalance ? view.lowestBalance < 0 : view.endBalance < 0

  return (
    <Section
      title="Beklenen bakiye"
      actions={
        <Segmented
          value={horizon}
          onChange={setHorizon}
          options={[
            { value: '30', label: '30 gün' },
            { value: '60', label: '60 gün' },
            { value: '90', label: '90 gün' },
          ]}
        />
      }
    >
      <p className="mb-4 max-w-xl text-body text-muted">
        {horizon} gün sonunda{' '}
        <span className={clsx('num font-semibold', view.endBalance >= 0 ? 'text-positive' : 'text-negative')}>
          {money(view.endBalance, { sign: !forecast.hasOpeningBalance })}
        </span>
        {forecast.hasOpeningBalance ? ' kalır' : ' fark oluşur'}. Beklenen gelir {money(view.totalIn)}, gider{' '}
        {money(view.totalOut)}.
      </p>

      <CashFlowChart points={view.points} height={230} negative={negative} />

      {negative && view.lowestDate && (
        <p className="mt-4 text-body text-negative">
          {fullDayLabel(view.lowestDate)} civarında {money(view.lowestBalance)} seviyesine iniyor.
        </p>
      )}

      {!forecast.hasOpeningBalance && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-4 min-h-[44px] text-left text-label font-medium text-accent-text underline-offset-4 hover:underline"
        >
          Sıfır çizgisi bugünü gösterir, bakiyeni değil. Bugünkü nakdini gir →
        </button>
      )}
    </Section>
  )
}

export function GoalSection({ goal, onOpenSettings }: { goal: GoalProgress; onOpenSettings: () => void }) {
  const [showTrajectory, setShowTrajectory] = useState(true)
  const onPace = goal.status === 'ahead' || goal.status === 'reached'
  const g = goal.goal

  return (
    <section className="neta-surface p-5">
      <Section
        title="Tasarruf hedefi"
        description={`${money(g.targetAmount)} · ${monthLabel(g.targetMonth)}`}
        actions={<Button size="sm" onClick={onOpenSettings}>Hedefi düzenle</Button>}
      >
        <Badge className="mb-3" tone={onPace ? 'positive' : 'negative'}>{GOAL_STATUS_LABEL[goal.status]}</Badge>
        <p className="mb-4 max-w-xl text-body text-muted">
          <span className="num font-semibold text-ink">{money(goal.currentActual)}</span> birikti, gereken{' '}
          <span className="num">{money(goal.requiredAtNow)}</span>.{' '}
          {goal.maxMonthlySpend !== null && (
            <>
              Bu ay en fazla{' '}
              <span className="num font-semibold text-ink">{money(goal.maxMonthlySpend)}</span> harca.
            </>
          )}
        </p>

        <details
          className="group"
          open={showTrajectory}
          onToggle={(event) => setShowTrajectory(event.currentTarget.open)}
        >
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-label font-medium text-accent-text">
            Hedefin gidişatını gör
            <ChevronDown size={15} className="transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
          </summary>
          {showTrajectory && (
            <div className="mt-3">
              <GoalTrajectoryChart points={goal.points} height={225} onPace={onPace} />
              <div className="mt-3 flex flex-wrap items-center gap-5 text-label text-muted">
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-4 rounded-full" style={{ background: 'var(--text-faint)' }} />
                  Gereken tempo
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-0.5 w-4 rounded-full"
                    style={{ background: onPace ? 'var(--positive)' : 'var(--negative)' }}
                  />
                  Gerçekleşen
                </span>
              </div>
            </div>
          )}
        </details>
      </Section>
    </section>
  )
}
