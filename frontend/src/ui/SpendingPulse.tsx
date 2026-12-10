import { useId, useMemo, useState } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DailyPoint } from '../analytics/types'
import { money2, moneyCompact } from '../core/money'
import { hapticTap } from '../platform/haptics'
import { Badge, Segmented } from './primitives'
import { resolveBudgetTone } from './motion'
import { ChartTooltipShell } from './charts'

export interface BudgetPaceRow {
  date: string
  label: string
  amount: number
  cumulative: number | null
  idealPace: number | null
  projected: number | null
}

/**
 * Builds cumulative burn-down data overlaid with linear ideal pace and end-of-month projection.
 * Pure helper exported for deterministic unit tests.
 */
export function buildBudgetPaceSeries({
  daily,
  budgetLimit = 0,
  totalDays,
}: {
  daily: readonly DailyPoint[]
  budgetLimit?: number
  totalDays?: number
}): {
  rows: BudgetPaceRow[]
  currentSpend: number
  projectedMonthEnd: number | null
  paceRatio: number
} {
  const n = Math.max(daily.length, totalDays ?? daily.length)
  let running = 0
  const rows: BudgetPaceRow[] = []

  for (let i = 0; i < daily.length; i++) {
    const day = daily[i]
    running += day.amount
    const idealPace = budgetLimit > 0 && n > 0 ? Math.round((budgetLimit * (i + 1)) / n) : null
    rows.push({
      date: day.date,
      label: day.label,
      amount: day.amount,
      cumulative: running,
      idealPace,
      projected: i === daily.length - 1 ? running : null,
    })
  }

  const elapsed = daily.length
  const projectedMonthEnd =
    budgetLimit > 0 && elapsed > 0 && n > elapsed
      ? Math.round((running / elapsed) * n)
      : budgetLimit > 0 && elapsed > 0
        ? running
        : null

  if (projectedMonthEnd !== null && n > elapsed && daily.length > 0) {
    const slope = (projectedMonthEnd - running) / (n - elapsed)
    for (let i = elapsed; i < n; i++) {
      const step = i - elapsed + 1
      rows.push({
        date: `proj-${i + 1}`,
        label: `${i + 1}. gün`,
        amount: 0,
        cumulative: null,
        idealPace: budgetLimit > 0 ? Math.round((budgetLimit * (i + 1)) / n) : null,
        projected: Math.round(running + slope * step),
      })
    }
  }

  const paceRatio = budgetLimit > 0 ? (projectedMonthEnd ?? running) / budgetLimit : 0
  return { rows, currentSpend: running, projectedMonthEnd, paceRatio }
}

export function SpendingPulse({
  daily,
  budgetLimit = 0,
  totalDays,
  privateMode = false,
}: {
  daily: DailyPoint[]
  budgetLimit?: number
  totalDays?: number
  privateMode?: boolean
}) {
  const [mode, setMode] = useState<'daily' | 'cumulative'>('cumulative')
  const [motion] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const gradientId = useId().replace(/:/g, '')

  const pace = useMemo(
    () => buildBudgetPaceSeries({ daily, budgetLimit, totalDays }),
    [daily, budgetLimit, totalDays],
  )

  const chartData = mode === 'daily' ? daily : pace.rows
  const tone = resolveBudgetTone(pace.paceRatio)
  const badgeTone = tone === 'critical' ? 'negative' : tone === 'caution' ? 'warning' : 'positive'
  const paceStatusLabel =
    tone === 'critical'
      ? 'Limit aşımı riski'
      : tone === 'caution'
        ? 'Dikkat · %75–95 bandı'
        : 'Güvenli tempo'

  return (
    <div className="spending-pulse" data-private={privateMode ? 'true' : undefined}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title font-semibold text-ink">
              {budgetLimit > 0 && mode === 'cumulative' ? 'Bütçe temposu ve projeksiyon' : 'Harcama akışın'}
            </h2>
            {budgetLimit > 0 && pace.projectedMonthEnd !== null && (
              <Badge tone={badgeTone}>
                {privateMode ? 'Tempo gizli' : paceStatusLabel}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-label text-muted">
            {mode === 'daily'
              ? 'Hangi gün, ne kadar?'
              : budgetLimit > 0 && pace.projectedMonthEnd !== null
                ? privateMode
                  ? 'Ay sonu tahmini gizli.'
                  : `Mevcut tempoyla ay sonu tahmini: ${money2(pace.projectedMonthEnd)}`
                : 'Dönem boyunca biriken net harcama.'}
          </p>
        </div>
        <Segmented
          value={mode}
          onChange={(next) => {
            hapticTap()
            setMode(next)
          }}
          options={[
            { value: 'daily', label: 'Günlük' },
            { value: 'cumulative', label: 'Tempo' },
          ]}
        />
      </div>

      {chartData.length ? (
        <div
          className="pulse-chart"
          role="img"
          aria-label={
            privateMode
              ? 'Harcama grafiği, tutarlar gizli.'
              : mode === 'daily'
                ? 'Günlük net harcama sütun grafiği.'
                : 'Birikimli harcama ve ideal bütçe temposu grafiği.'
          }
        >
          <ResponsiveContainer width="100%" height={212}>
            <ComposedChart data={chartData} margin={{ left: -8, top: 12, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--series-spend)" stopOpacity={0.28} />
                  <stop offset="72%" stopColor="var(--series-spend)" stopOpacity={0.05} />
                  <stop offset="100%" stopColor="var(--series-spend)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
                minTickGap={28}
              />
              <YAxis
                width={58}
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
                tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
              />
              {mode === 'cumulative' && budgetLimit > 0 && (
                <ReferenceLine
                  y={budgetLimit}
                  stroke="var(--warning)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                />
              )}
              <Tooltip
                cursor={{ fill: 'var(--series-spend-soft)', stroke: 'var(--line-strong)' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as BudgetPaceRow
                  if (mode === 'daily') {
                    return (
                      <ChartTooltipShell
                        title={row.label}
                        rows={[
                          {
                            label: 'Günlük',
                            value: privateMode ? '••••' : money2(Number(row.amount)),
                            color: 'var(--series-spend)',
                          },
                        ]}
                      />
                    )
                  }
                  const rows: Array<{ label: string; value: string; color?: string }> = []
                  if (row.cumulative !== null) {
                    rows.push({
                      label: 'Birikimli harcama',
                      value: privateMode ? '••••' : money2(row.cumulative),
                      color: 'var(--series-spend)',
                    })
                  }
                  if (row.projected !== null && row.cumulative === null) {
                    rows.push({
                      label: 'Doğrusal tahmin',
                      value: privateMode ? '••••' : money2(row.projected),
                      color: 'var(--warning)',
                    })
                  }
                  if (row.idealPace !== null) {
                    rows.push({
                      label: 'İdeal tempo',
                      value: privateMode ? '••••' : money2(row.idealPace),
                      color: 'var(--text-faint)',
                    })
                  }
                  return <ChartTooltipShell title={row.label} rows={rows} />
                }}
              />
              {mode === 'daily' ? (
                <Bar
                  dataKey="amount"
                  fill="var(--series-spend)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={motion}
                  animationDuration={450}
                  animationEasing="ease-out"
                />
              ) : (
                <>
                  {budgetLimit > 0 && (
                    <Line
                      type="monotone"
                      dataKey="idealPace"
                      stroke="var(--text-faint)"
                      strokeWidth={1.5}
                      strokeDasharray="5 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  {budgetLimit > 0 && (
                    <Line
                      type="monotone"
                      dataKey="projected"
                      stroke="var(--warning)"
                      strokeWidth={2}
                      strokeDasharray="3 4"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke="var(--series-spend)"
                    strokeWidth={2.4}
                    fill={`url(#${gradientId})`}
                    activeDot={{ r: 5, fill: 'var(--series-spend)', stroke: 'var(--bg-raised)', strokeWidth: 2 }}
                    isAnimationActive={motion}
                    animationDuration={450}
                    animationEasing="ease-out"
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex min-h-[180px] flex-col items-start justify-center rounded-[var(--radius)] border border-dashed border-line bg-sunken/50 p-6">
          <span className="text-title font-semibold text-ink">Her kayıt, resmin bir parçası.</span>
          <p className="mt-1.5 max-w-sm text-label text-muted">
            İlk giderini eklediğinde harcama akışın burada oluşur.
          </p>
        </div>
      )}

      {chartData.length > 0 && (
        <details className="mizan-a11y-table">
          <summary>Grafik verilerini tablo olarak aç</summary>
          <div className="max-h-52 overflow-auto">
            <table>
              <thead>
                <tr>
                  <th scope="col">Gün</th>
                  <th scope="col">{mode === 'daily' ? 'Net harcama' : 'Birikimli harcama'}</th>
                  {mode === 'cumulative' && budgetLimit > 0 && <th scope="col">İdeal tempo</th>}
                </tr>
              </thead>
              <tbody>
                {pace.rows
                  .filter((row) => (mode === 'daily' ? !row.date.startsWith('proj-') : true))
                  .map((day) => (
                    <tr key={day.date}>
                      <td>{day.label}</td>
                      <td className="num">
                        {privateMode
                          ? '••••'
                          : mode === 'daily'
                            ? money2(day.amount)
                            : day.cumulative !== null
                              ? money2(day.cumulative)
                              : day.projected !== null
                                ? `${money2(day.projected)} (tahmin)`
                                : '—'}
                      </td>
                      {mode === 'cumulative' && budgetLimit > 0 && (
                        <td className="num">
                          {privateMode ? '••••' : day.idealPace !== null ? money2(day.idealPace) : '—'}
                        </td>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}
