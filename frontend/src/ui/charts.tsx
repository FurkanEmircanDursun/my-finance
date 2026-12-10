import { useId, useMemo, useState, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { money, money2, moneyCompact } from '../core/money'
import { hapticTap } from '../platform/haptics'
import type { CommitmentMonth, DailyPoint, MonthlyPoint, WeekdayPoint } from '../analytics/types'
import type { ForecastPoint } from '../analytics/forecast'
import type { GoalPoint } from '../analytics/goal'

const AXIS = {
  stroke: 'transparent',
  tick: { fill: 'var(--text-faint)', fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const

function prefersMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function ChartTooltipShell({
  title,
  rows,
}: {
  title?: string
  rows: Array<{ label: string; value: ReactNode; color?: string }>
}) {
  return (
    <div className="mizan-chart-tooltip">
      {title && <p className="mizan-chart-tooltip__title">{title}</p>}
      <div className="mizan-chart-tooltip__rows">
        {rows.map((row) => (
          <div key={row.label} className="mizan-chart-tooltip__row">
            {row.color && (
              <span
                className="mizan-chart-tooltip__dot"
                style={{ background: row.color }}
              />
            )}
            <span className="mizan-chart-tooltip__label">{row.label}</span>
            <span className="mizan-chart-tooltip__value num">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Exploding Active Donut Shape ────────────────────────────────────────── */

interface ActiveSliceProps {
  cx: number
  cy: number
  innerRadius: number
  outerRadius: number
  startAngle: number
  endAngle: number
  fill: string
}

function ActiveDonutSector(props: unknown) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } =
    props as ActiveSliceProps
  return (
    <g>
      {/* Subtle outer halo arc */}
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={outerRadius + 9}
        outerRadius={outerRadius + 12}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        fillOpacity={0.35}
        cornerRadius={4}
      />
      {/* Exploded / scaled active slice */}
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={Math.max(0, innerRadius - 2)}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        stroke="var(--bg-raised)"
        strokeWidth={2.5}
        cornerRadius={6}
      />
    </g>
  )
}

/* ── Interactive Exploding Donut Chart ───────────────────────────────────── */

export interface DonutSlice {
  id: string
  label: string
  value: number
  color: string
}

export function InteractiveDonutChart({
  data,
  height = 228,
  activeId,
  onSelect,
  totalLabel = 'Toplam',
  totalValue,
  privateMode = false,
}: {
  data: DonutSlice[]
  height?: number
  activeId?: string | null
  onSelect?: (id: string | null) => void
  totalLabel?: string
  /** Optional explicit denominator / center total (e.g. monthly income in 50/30/20). */
  totalValue?: number
  privateMode?: boolean
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [localActiveId, setLocalActiveId] = useState<string | null>(null)
  const [animate] = useState(prefersMotion)

  const sliceTotal = useMemo(() => data.reduce((s, d) => s + d.value, 0), [data])
  const total = totalValue ?? sliceTotal
  const controlled = activeId !== undefined
  const selectedId = controlled ? activeId : localActiveId
  const focusedId = hoveredId ?? selectedId
  const activeIndex = useMemo(
    () => (focusedId ? data.findIndex((d) => d.id === focusedId) : -1),
    [data, focusedId],
  )
  const activeSlice = activeIndex >= 0 ? data[activeIndex] : null

  const handleClick = (sliceId: string) => {
    hapticTap()
    const next = selectedId === sliceId ? null : sliceId
    if (!controlled) setLocalActiveId(next)
    onSelect?.(next)
  }

  const shareText = activeSlice && total > 0
    ? (() => {
        const pct = (activeSlice.value / total) * 100
        return pct < 0.1
          ? '<%0,1'
          : `%${pct.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`
      })()
    : null

  return (
    <div className="mizan-donut" style={{ height }}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="64%"
            outerRadius="85%"
            paddingAngle={data.length > 1 ? 2.5 : 0}
            cornerRadius={5}
            stroke="var(--bg-raised)"
            strokeWidth={2}
            activeIndex={activeIndex >= 0 ? activeIndex : undefined}
            activeShape={ActiveDonutSector}
            isAnimationActive={animate}
            animationDuration={560}
            animationEasing="ease-out"
            onMouseEnter={(_entry, index) => {
              const target = data[index]
              if (target) setHoveredId(target.id)
            }}
            onMouseLeave={() => setHoveredId(null)}
            onClick={(_entry, index) => {
              const target = data[index]
              if (target) handleClick(target.id)
            }}
          >
            {data.map((slice) => (
              <Cell
                key={slice.id}
                fill={slice.color}
                fillOpacity={!focusedId || focusedId === slice.id ? 1 : 0.28}
                cursor="pointer"
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      {/* Dynamic Center Readout */}
      <div
        key={activeSlice?.id ?? 'total'}
        className="mizan-donut__center"
        aria-live="polite"
      >
        <span className="mizan-donut__center-label">
          {activeSlice ? activeSlice.label : totalLabel}
        </span>
        <span className="mizan-donut__center-value num" data-masked={privateMode ? 'true' : undefined}>
          {privateMode ? '••••' : money2(activeSlice ? activeSlice.value : total)}
        </span>
        {shareText && (
          <span className="mizan-donut__center-share num" data-masked={privateMode ? 'true' : undefined}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: activeSlice?.color }}
            />
            {privateMode ? '••%' : shareText}
          </span>
        )}
      </div>
    </div>
  )
}

/** Backwards-compatible alias for CategoryDonut consumers. */
export function CategoryDonut({
  data,
  height = 216,
  activeId,
  onSelect,
}: {
  data: DonutSlice[]
  height?: number
  activeId?: string | null
  onSelect?: (id: string) => void
}) {
  return (
    <InteractiveDonutChart
      data={data}
      height={height}
      activeId={activeId}
      onSelect={(id) => {
        if (id) onSelect?.(id)
      }}
    />
  )
}

/* ── Daily Spend Area Chart ──────────────────────────────────────────────── */

export function DailySpendChart({
  data,
  height = 210,
  privateMode = false,
}: {
  data: DailyPoint[]
  height?: number
  privateMode?: boolean
}) {
  const gradId = useId().replace(/:/g, '')
  const [animate] = useState(prefersMotion)
  const step = data.length > 400 ? Math.ceil(data.length / 400) : 1
  const series = step === 1 ? data : data.filter((_, i) => i % step === 0)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={series} margin={{ top: 8, right: 6, bottom: 0, left: -6 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-spend)" stopOpacity={0.28} />
            <stop offset="68%" stopColor="var(--series-spend)" stopOpacity={0.05} />
            <stop offset="100%" stopColor="var(--series-spend)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="label" {...AXIS} minTickGap={28} />
        <YAxis
          {...AXIS}
          width={54}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <Tooltip
          cursor={{ stroke: 'var(--line-strong)', strokeWidth: 1.5, strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as DailyPoint
            return (
              <ChartTooltipShell
                title={point.label}
                rows={[
                  {
                    label: 'Harcama',
                    value: privateMode ? '••••' : money(point.amount, { decimals: true }),
                    color: 'var(--series-spend)',
                  },
                  {
                    label: '7 günlük ortalama',
                    value: privateMode ? '••••' : money(point.trend),
                    color: 'var(--text-faint)',
                  },
                ]}
              />
            )
          }}
        />
        <Area
          type="monotone"
          dataKey="amount"
          stroke="var(--series-spend)"
          strokeWidth={2.2}
          fill={`url(#${gradId})`}
          activeDot={{ r: 5, fill: 'var(--series-spend)', stroke: 'var(--bg-raised)', strokeWidth: 2 }}
          isAnimationActive={animate}
          animationDuration={500}
        />
        <Line
          type="monotone"
          dataKey="trend"
          stroke="var(--text-faint)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ── Monthly Cash Flow Chart ─────────────────────────────────────────────── */

export function MonthlyFlowChart({
  data,
  height = 230,
  showIncome = false,
  privateMode = false,
}: {
  data: MonthlyPoint[]
  height?: number
  showIncome?: boolean
  privateMode?: boolean
}) {
  const gradId = useId().replace(/:/g, '')
  const [animate] = useState(prefersMotion)
  const hasIncome = showIncome && data.some((d) => d.income > 0)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: -6 }} barCategoryGap="28%">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-spend)" stopOpacity={0.95} />
            <stop offset="100%" stopColor="var(--series-spend)" stopOpacity={0.45} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis
          {...AXIS}
          width={54}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <Tooltip
          cursor={{ fill: 'var(--series-spend-soft)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as MonthlyPoint
            return (
              <ChartTooltipShell
                title={point.label + (point.partial ? ' (kısmi dönem)' : '')}
                rows={[
                  {
                    label: 'Harcama',
                    value: privateMode ? '••••' : money(point.spend),
                    color: 'var(--series-spend)',
                  },
                  ...(hasIncome
                    ? [
                        {
                          label: 'Gelir',
                          value: privateMode ? '••••' : money(point.income),
                          color: 'var(--series-income)',
                        },
                      ]
                    : []),
                  {
                    label: 'İade',
                    value: privateMode ? '••••' : money(point.refunds),
                    color: 'var(--series-income)',
                  },
                  { label: 'İşlem', value: point.count },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="spend" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={animate} animationDuration={480}>
          {data.map((point) => (
            <Cell
              key={point.month}
              fill={`url(#${gradId})`}
              fillOpacity={point.partial ? 0.45 : 1}
            />
          ))}
        </Bar>
        {hasIncome && (
          <Line
            type="monotone"
            dataKey="income"
            stroke="var(--series-income)"
            strokeWidth={2.2}
            dot={{ r: 3, fill: 'var(--series-income)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: 'var(--series-income)', stroke: 'var(--bg-raised)', strokeWidth: 2 }}
            isAnimationActive={animate}
            animationDuration={540}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/* ── Commitments Ladder ──────────────────────────────────────────────────── */

export function CommitmentChart({
  data,
  height = 220,
  privateMode = false,
}: {
  data: CommitmentMonth[]
  height?: number
  privateMode?: boolean
}) {
  const [animate] = useState(prefersMotion)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: -6 }} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis
          {...AXIS}
          width={54}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <Tooltip
          cursor={{ fill: 'var(--series-spend-soft)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as CommitmentMonth
            return (
              <ChartTooltipShell
                title={point.label}
                rows={[
                  {
                    label: 'Taksit',
                    value: privateMode ? '••••' : money(point.installments),
                    color: 'var(--series-spend)',
                  },
                  {
                    label: 'Düzenli ödeme',
                    value: privateMode ? '••••' : money(point.recurring),
                    color: 'var(--info)',
                  },
                  { label: 'Toplam', value: privateMode ? '••••' : money(point.total) },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="installments" stackId="c" fill="var(--series-spend)" maxBarSize={42} isAnimationActive={animate} animationDuration={460} />
        <Bar dataKey="recurring" stackId="c" fill="var(--info)" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={animate} animationDuration={520} />
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Weekday Profile ─────────────────────────────────────────────────────── */

export function WeekdayChart({
  data,
  height = 170,
  privateMode = false,
}: {
  data: WeekdayPoint[]
  height?: number
  privateMode?: boolean
}) {
  const [animate] = useState(prefersMotion)
  const max = Math.max(...data.map((d) => d.total), 1)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -6 }} barCategoryGap="26%">
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="short" {...AXIS} />
        <YAxis
          {...AXIS}
          width={54}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <Tooltip
          cursor={{ fill: 'var(--series-spend-soft)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as WeekdayPoint
            return (
              <ChartTooltipShell
                title={point.label}
                rows={[
                  {
                    label: 'Toplam',
                    value: privateMode ? '••••' : money(point.total),
                    color: 'var(--series-spend)',
                  },
                  { label: 'İşlem', value: point.count },
                  { label: 'Ortalama', value: privateMode ? '••••' : money(point.average) },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={animate} animationDuration={460}>
          {data.map((point) => (
            <Cell
              key={point.index}
              fill={point.index >= 5 ? 'var(--gold)' : 'var(--series-spend)'}
              fillOpacity={0.38 + 0.62 * (point.total / max)}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Cash-Flow Forecast ──────────────────────────────────────────────────── */

export function CashFlowChart({
  points,
  height = 230,
  negative,
  privateMode = false,
}: {
  points: ForecastPoint[]
  height?: number
  negative: boolean
  privateMode?: boolean
}) {
  const gradId = useId().replace(/:/g, '')
  const [animate] = useState(prefersMotion)
  const tone = negative ? 'var(--negative)' : 'var(--positive)'

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 10, right: 6, bottom: 0, left: -6 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tone} stopOpacity={0.30} />
            <stop offset="72%" stopColor={tone} stopOpacity={0.04} />
            <stop offset="100%" stopColor={tone} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="label" {...AXIS} minTickGap={28} />
        <YAxis
          {...AXIS}
          width={56}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <ReferenceLine y={0} stroke="var(--line-strong)" strokeDasharray="4 4" />
        <Tooltip
          cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as ForecastPoint
            return (
              <ChartTooltipShell
                title={point.label}
                rows={[
                  { label: 'Bakiye', value: privateMode ? '••••' : money(point.balance), color: tone },
                  {
                    label: 'Beklenen gelir',
                    value: privateMode ? '••••' : money(point.in),
                    color: 'var(--series-income)',
                  },
                  {
                    label: 'Beklenen gider',
                    value: privateMode ? '••••' : money(point.out),
                    color: 'var(--series-spend)',
                  },
                ]}
              />
            )
          }}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke={tone}
          strokeWidth={2.4}
          fill={`url(#${gradId})`}
          activeDot={{ r: 5, fill: tone, stroke: 'var(--bg-raised)', strokeWidth: 2 }}
          isAnimationActive={animate}
          animationDuration={520}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ── Savings Goal Trajectory ─────────────────────────────────────────────── */

export function GoalTrajectoryChart({
  points,
  height = 230,
  onPace,
  privateMode = false,
}: {
  points: GoalPoint[]
  height?: number
  onPace: boolean
  privateMode?: boolean
}) {
  const [animate] = useState(prefersMotion)
  const actualTone = onPace ? 'var(--positive)' : 'var(--negative)'

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={points} margin={{ top: 10, right: 6, bottom: 0, left: -6 }}>
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
        <XAxis dataKey="label" {...AXIS} minTickGap={24} />
        <YAxis
          {...AXIS}
          width={56}
          tickFormatter={(v: number) => (privateMode ? '••' : moneyCompact(v))}
        />
        <Tooltip
          cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0].payload as GoalPoint
            return (
              <ChartTooltipShell
                title={point.label}
                rows={[
                  {
                    label: 'Gereken birikim',
                    value: privateMode ? '••••' : money(point.required),
                    color: 'var(--text-faint)',
                  },
                  ...(point.actual !== null
                    ? [
                        {
                          label: 'Gerçekleşen',
                          value: privateMode ? '••••' : money(point.actual),
                          color: actualTone,
                        },
                      ]
                    : []),
                ]}
              />
            )
          }}
        />
        <Line
          type="monotone"
          dataKey="required"
          stroke="var(--text-faint)"
          strokeWidth={1.6}
          strokeDasharray="4 4"
          dot={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="actual"
          stroke={actualTone}
          strokeWidth={2.5}
          dot={{ r: 3.5, strokeWidth: 2, stroke: 'var(--bg-raised)', fill: actualTone }}
          activeDot={{ r: 5.5, fill: actualTone, stroke: 'var(--bg-raised)', strokeWidth: 2 }}
          connectNulls={false}
          isAnimationActive={animate}
          animationDuration={540}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/* ── Category 6-Month Micro Sparkline ────────────────────────────────────── */

export function CategorySparkline({
  values,
  color = 'var(--series-spend)',
  width = 56,
  height = 20,
  privateMode = false,
}: {
  values: readonly number[]
  color?: string
  width?: number
  height?: number
  privateMode?: boolean
}) {
  if (privateMode || values.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="mizan-sparkline"
        aria-hidden="true"
      >
        <line
          x1="2"
          y1={height / 2}
          x2={width - 2}
          y2={height / 2}
          stroke="var(--line-strong)"
          strokeWidth="1.2"
          strokeDasharray="2 3"
        />
      </svg>
    )
  }

  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = Math.max(1, max - min)
  const stepX = (width - 6) / (values.length - 1)
  const pts = values.map((v, i) => {
    const x = 3 + i * stepX
    const y = height - 3 - ((v - min) / span) * (height - 6)
    return { x, y }
  })
  const d = pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')
  const last = pts[pts.length - 1]

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="mizan-sparkline"
      aria-hidden="true"
    >
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="2.1" fill={color} />
    </svg>
  )
}
