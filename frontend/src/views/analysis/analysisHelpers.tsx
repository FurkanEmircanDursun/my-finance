import type { ReactNode } from 'react'
import type { MonthCoverage } from '../../analytics/longitudinal'
import { fullDayLabel, monthLabel } from '../../core/date'
import { money2 } from '../../core/money'
import { ChartTooltipShell } from '../../ui/charts'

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

export function Summary({ label, value, note }: { label: string; value: ReactNode; note: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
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
}: {
  active?: boolean
  payload?: readonly { value?: unknown; name?: string; color?: string }[]
  label?: unknown
  pie?: boolean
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
          value: amount(Number(row.value)),
          color: row.color,
        }))}
    />
  )
}
