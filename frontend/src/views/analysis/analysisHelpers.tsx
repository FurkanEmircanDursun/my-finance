import type { ReactNode } from 'react'
import type { MonthCoverage } from '../../analytics/longitudinal'
import type { ViewId } from '../../app/navigation'
import { hapticTap } from '../../platform/haptics'
import { fullDayLabel, monthLabel } from '../../core/date'
import { money2 } from '../../core/money'
import { ChartTooltipShell } from '../../ui/charts'
import { Segmented } from '../../ui/primitives'

export const axis = { axisLine: false, tickLine: false, tick: { fill: 'var(--text-faint)', fontSize: 11 } } as const

export const coverageLabels: Record<MonthCoverage, string> = {
  complete: 'Ekstre günleri kapsanıyor',
  current: 'Ay sürüyor',
  partial: 'Kısmi ekstre kapsamı',
  unverified: 'Kapsam bilinmiyor',
  missing: 'Kayıt yok',
}

export const percentNumber = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

export const pct = (value: number | null) =>
  value === null || !Number.isFinite(value)
    ? '—'
    : `${value > 0 ? '+' : value < 0 ? '−' : ''}%${percentNumber.format(Math.abs(value))}`

export const amount = (value: number | null) => (value === null ? '—' : money2(value))
export const shortMonth = (value: string) => monthLabel(value, true)
export const weekdayShort = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const

export type AnalysisHubTab = 'trends' | 'spending' | 'assets'

const HUB_OPTIONS: Array<{ value: AnalysisHubTab; label: string }> = [
  { value: 'trends', label: 'Trendler' },
  { value: 'spending', label: 'Ay & Harcama' },
  { value: 'assets', label: 'Varlıklar' },
]

export function AnalysisSegmentSwitch({
  active,
  onNavigate,
}: {
  active: AnalysisHubTab
  onNavigate: (view: ViewId) => void
}) {
  return (
    <div role="navigation" aria-label="Analiz bölümleri" className="analysis-hub-switch">
      <Segmented
        options={HUB_OPTIONS}
        value={active}
        className="w-full md:w-auto"
        onChange={(next) => {
          if (next === active) return
          hapticTap()
          if (next === 'trends') onNavigate('analysis')
          else if (next === 'spending') onNavigate('spending')
          else onNavigate('assets')
        }}
      />
    </div>
  )
}

export function Summary({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: ReactNode
  note: string
  tone?: 'positive' | 'negative'
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={`num ${tone === 'positive' ? 'is-positive' : tone === 'negative' ? 'is-negative' : ''}`.trim()}>
        {value}
      </dd>
      <dd className="analysis-metric-note">{note}</dd>
    </div>
  )
}

export function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="analysis-panel">
      <header>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function MoneyTooltip({
  active,
  payload,
  label,
  pie,
  privateMode = false,
}: {
  active?: boolean
  payload?: readonly { value?: unknown; name?: string; color?: string }[]
  label?: unknown
  pie?: boolean
  privateMode?: boolean
}) {
  if (!active || !payload?.length) return null
  const title =
    !pie && typeof label === 'string'
      ? /^\d{4}-\d{2}$/.test(label)
        ? monthLabel(label)
        : /^\d{4}-\d{2}-\d{2}$/.test(label)
          ? fullDayLabel(label)
          : label
      : undefined
  return (
    <ChartTooltipShell
      title={title}
      rows={payload
        .filter((row) => row.value !== null && row.value !== undefined)
        .map((row) => ({
          label: row.name ?? '',
          value: privateMode ? '••••' : amount(Number(row.value)),
          color: row.color,
        }))}
    />
  )
}
