import { useId, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, BarChart3, CalendarRange, Minus } from 'lucide-react'
import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compareMonthlySpending, dailyNetSpending, type LongitudinalAnalysis } from '../../analytics/longitudinal'
import { monthLabel } from '../../core/date'
import { count, money2, moneyCompact } from '../../core/money'
import { categoryLabel, sortCategoriesTr, type CategoryId } from '../../domain/categories'
import type { Transaction } from '../../domain/types'
import { hapticTap } from '../../platform/haptics'
import { Field, Segmented } from '../../ui/primitives'
import { Select } from '../../ui/Select'
import { CategoryIcon } from '../../ui/CategoryIcon'
import { MoneyTooltip, amount, axis, pct, shortMonth } from './analysisHelpers'

export function DailySpending({
  report,
  transactions,
  category,
  asOf,
  privateMode = false,
  onCategory,
}: {
  report: LongitudinalAnalysis
  transactions: readonly Transaction[]
  category: CategoryId | 'all'
  asOf: string
  privateMode?: boolean
  onCategory: (category: CategoryId | 'all') => void
}) {
  const [selectedMonth, setSelectedMonth] = useState('')
  const [chart, setChart] = useState<'line' | 'bar'>('line')
  const gradId = useId().replace(/:/g, '')
  const months = report.monthly.filter((row) => row.hasSpendingEvidence)
  const isLongTerm = selectedMonth === 'all'
  const focus = months.find((row) => row.month === selectedMonth) ?? months[months.length - 1]
  const month = isLongTerm ? 'all' : (focus?.month ?? '')

  const days = useMemo(
    () => (isLongTerm ? [] : dailyNetSpending(transactions, month, asOf, category)),
    [transactions, month, asOf, category, isLongTerm],
  )

  const longTermPoints = useMemo(() => {
    if (!isLongTerm) return []
    return months.map((row) => ({
      date: row.month,
      net: category === 'all' ? row.netSpend : (row.categories[category] ?? 0),
      count: row.purchaseCount,
    }))
  }, [isLongTerm, months, category])

  const chartData = isLongTerm ? longTermPoints : days
  const categoryName = category === 'all' ? 'Net harcama' : categoryLabel(category)
  const chartColor = report.categories.find((row) => row.id === category)?.color ?? 'var(--series-spend)'
  const total = !isLongTerm ? compareMonthlySpending(report.monthly, month, 'all') : null
  const selected = !isLongTerm && category !== 'all' ? compareMonthlySpending(report.monthly, month, category) : null

  const longTermTotal = useMemo(
    () => longTermPoints.reduce((sum, p) => sum + (p.net ?? 0), 0),
    [longTermPoints],
  )
  const longTermAverage =
    longTermPoints.length > 0 ? Math.round(longTermTotal / longTermPoints.length) : 0

  return (
    <section className="analysis-panel" aria-labelledby="daily-spending-heading">
      <header>
        <div>
          <h2 id="daily-spending-heading" tabIndex={-1}>
            {isLongTerm ? 'Uzun dönem harcamalar' : 'Günlük harcamalar'}
          </h2>
          <p>
            {isLongTerm
              ? 'Seçili analiz dönemindeki tüm ayların uzun dönem harcama seyri.'
              : 'Kesim dönemine yansıtılan taksitler, kaydedilen harcamalar ve iadeler.'}
          </p>
        </div>
      </header>
      {months.length > 0 ? (
        <>
          <div className="analysis-daily-controls">
            <Field label="Harcama dönemi">
              <Select
                ariaLabel="Harcama dönemi"
                value={month}
                onChange={(next) => setSelectedMonth(next)}
                options={[
                  {
                    value: 'all',
                    label: 'Tüm dönem (Uzun dönem)',
                    icon: <CalendarRange size={14} />,
                    badge: `${count(months.length)} ay`,
                  },
                  ...[...months].reverse().map((row) => ({
                    value: row.month,
                    label: row.label,
                  })),
                ]}
              />
            </Field>
            <Field label="Kategori">
              <Select
                ariaLabel="Kategori"
                value={category}
                onChange={(next) => onCategory(next as CategoryId | 'all')}
                options={[
                  {
                    value: 'all',
                    label: 'Tüm kategoriler',
                    icon: <BarChart3 size={14} />,
                  },
                  ...sortCategoriesTr(report.categories).map((row) => ({
                    value: row.id,
                    label: row.label,
                    icon: (
                      <span style={{ color: row.color }}>
                        <CategoryIcon category={row.id} size={14} />
                      </span>
                    ),
                  })),
                ]}
              />
            </Field>
            <Segmented
              value={chart}
              onChange={(next) => {
                hapticTap()
                setChart(next)
              }}
              options={[
                { value: 'line', label: 'Çizgi' },
                { value: 'bar', label: 'Sütun' },
              ]}
            />
          </div>

          {chartData.some((pt) => pt.count > 0 || (pt.net ?? 0) !== 0) ? (
            <figure>
              <div
                className="analysis-chart"
                data-private={privateMode ? 'true' : undefined}
                role="img"
                aria-label={`${isLongTerm ? 'Tüm dönem' : monthLabel(month)}, ${categoryName}, ${chart === 'line' ? 'çizgi' : 'sütun'} grafiği`}
              >
                <ResponsiveContainer width="100%" height={230}>
                  <ComposedChart data={chartData} margin={{ top: 14, right: 10, bottom: 0, left: -6 }}>
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartColor} stopOpacity={0.30} />
                        <stop offset="100%" stopColor={chartColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                    <XAxis
                      {...axis}
                      dataKey="date"
                      tickFormatter={(value: string) =>
                        isLongTerm ? shortMonth(value) : String(Number(value.slice(-2)))
                      }
                      minTickGap={isLongTerm ? 24 : 14}
                    />
                    <YAxis {...axis} width={60} tickFormatter={(value: number) => (privateMode ? '••' : moneyCompact(value))} />
                    <ReferenceLine y={0} stroke="var(--line-strong)" />
                    <Tooltip content={<MoneyTooltip privateMode={privateMode} />} />
                    {chart === 'line' ? (
                      <Area
                        type="monotone"
                        dataKey="net"
                        name={categoryName}
                        stroke={chartColor}
                        strokeWidth={2.4}
                        fill={`url(#${gradId})`}
                        dot={isLongTerm ? { r: 3.5, fill: chartColor, stroke: 'var(--bg-raised)', strokeWidth: 1.5 } : false}
                        activeDot={{ r: 5, fill: chartColor, stroke: 'var(--bg-raised)', strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                    ) : (
                      <Bar
                        dataKey="net"
                        name={categoryName}
                        fill={chartColor}
                        radius={[5, 5, 0, 0]}
                        maxBarSize={isLongTerm ? 36 : 22}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="analysis-caption">
                {isLongTerm
                  ? privateMode
                    ? `${count(months.length)} harcama ayı · Toplam ve ortalama gizli.`
                    : `${count(months.length)} harcama ayı · Toplam ${money2(longTermTotal)} · Aylık ortalama ${money2(longTermAverage)}.`
                  : 'Gün numarası yatay eksendedir. Kayıt bulunmayan günler grafikte sıfır görünür.'}
              </figcaption>
            </figure>
          ) : (
            <p className="analysis-placeholder">
              {isLongTerm
                ? 'Seçili uzun dönemde bu kategori için kayıt yok.'
                : 'Bu ay bu seçimde harcama veya iade kaydı yok.'}
            </p>
          )}

          {total && (
            <>
              <div className="analysis-daily-comparisons">
                <MonthlyBaselines label="Toplam net harcama" comparison={total} privateMode={privateMode} />
                {selected && <MonthlyBaselines label={categoryName} comparison={selected} privateMode={privateMode} />}
              </div>
              <p className="analysis-caption">
                Ortalama, seçili aralıktaki önceki kayıtlı harcama aylarını kapsar. Kısmi aylar ve kapsamı bilinmeyen aylar dahil.
              </p>
            </>
          )}
        </>
      ) : (
        <p className="analysis-placeholder">
          İlk harcamandan veya ekstrenden sonra günlük tutarları ve aylık değişimi burada görebilirsin.
        </p>
      )}
    </section>
  )
}

function MonthlyBaselines({
  label,
  comparison,
  privateMode = false,
}: {
  label: string
  comparison: NonNullable<ReturnType<typeof compareMonthlySpending>>
  privateMode?: boolean
}) {
  return (
    <div>
      <h3>
        {label}{' '}
        <span className="num" data-masked={privateMode ? 'true' : undefined}>
          {privateMode ? '••••' : amount(comparison.current)}
        </span>
      </h3>
      <dl>
        <Baseline label="Önceki aya göre" data={comparison.previous} missing="Önceki ayda kayıt yok" privateMode={privateMode} />
        <Baseline label="Geçmiş ortalamaya göre" data={comparison.average} missing="Önceki aylarda kayıt yok" privateMode={privateMode} />
      </dl>
    </div>
  )
}

function Baseline({
  label,
  data,
  missing,
  privateMode = false,
}: {
  label: string
  data: { value: number | null; percent: number | null }
  missing: string
  privateMode?: boolean
}) {
  const change = data.percent
  const tone = change === null || change === 0 ? '' : change > 0 ? 'text-negative' : 'text-positive'
  const Icon = change === null || change === 0 ? Minus : change > 0 ? ArrowUp : ArrowDown
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {data.value === null ? (
          <span>{missing}</span>
        ) : (
          <>
            <span className="num" data-masked={privateMode ? 'true' : undefined}>
              {privateMode ? '••••' : amount(Math.round(data.value))}
            </span>
            {change === null ? (
              <span>Baz tutar sıfır veya negatif</span>
            ) : (
              <strong className={`analysis-delta num ${tone}`} data-masked={privateMode ? 'true' : undefined}>
                <Icon size={13} aria-hidden="true" />
                {privateMode ? '••%' : pct(change)}
              </strong>
            )}
          </>
        )}
      </dd>
    </div>
  )
}
