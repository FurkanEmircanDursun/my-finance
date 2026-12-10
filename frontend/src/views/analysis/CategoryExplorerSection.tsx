import { useId } from 'react'
import { ArrowUpRight, BarChart3, ChevronRight } from 'lucide-react'
import { clsx } from 'clsx'
import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { LongitudinalAnalysis } from '../../analytics/longitudinal'
import { fullDayLabel, monthLabel } from '../../core/date'
import { count, money2, moneyCompact } from '../../core/money'
import { sortCategoriesTr, type CategoryId } from '../../domain/categories'
import type { Transaction } from '../../domain/types'
import { Field } from '../../ui/primitives'
import { Select } from '../../ui/Select'
import { CategoryIcon } from '../../ui/CategoryIcon'
import { CategorySparkline, InteractiveDonutChart, type DonutSlice } from '../../ui/charts'
import { MoneyTooltip, Panel, amount, axis, pct, percentNumber, shortMonth } from './analysisHelpers'

export function CategoryExplorerPanel({
  report,
  donutSlices,
  selectedCategory,
  explorerTransactions,
  overallScope,
  privateMode = false,
  onSelectCategory,
  onOpenTransactions,
}: {
  report: LongitudinalAnalysis
  donutSlices: DonutSlice[]
  selectedCategory: CategoryId | null
  explorerTransactions: readonly Transaction[]
  overallScope: boolean
  privateMode?: boolean
  onSelectCategory: (id: CategoryId) => void
  onOpenTransactions: (query: { category: CategoryId; title?: string; overall: boolean }) => void
}) {
  const selectedRow = report.categories.find((row) => row.id === selectedCategory) ?? null
  const recentSixMonths = report.monthly.filter((m) => m.hasSpendingEvidence).slice(-6)
  const moverMap = new Map(report.categoryMovers.map((m) => [m.id, m.deltaPct]))

  return (
    <Panel
      title="Kategori keşfi ve harcamalar"
      description="Bir dilim veya kategori seç; 6 aylık eğilim, pay ve harcama defteri çift yönlü senkronize olur."
    >
      <div className="analysis-explorer-grid">
        <div className="analysis-explorer-left">
          {donutSlices.length > 0 && (
            <InteractiveDonutChart
              data={donutSlices}
              height={208}
              activeId={selectedCategory}
              privateMode={privateMode}
              onSelect={(id) => {
                if (id) onSelectCategory(id as CategoryId)
              }}
              totalLabel="Net dağılım"
            />
          )}
          <ul className="analysis-key mizan-scroll-box mizan-scroll-box--sm">
            {report.categories.map((row) => {
              const sparkValues = recentSixMonths.map((m) => m.categories[row.id] ?? 0)
              const deltaPct = moverMap.get(row.id) ?? null
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(row.id)}
                    aria-pressed={selectedCategory === row.id}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0" style={{ color: row.color }}>
                        <CategoryIcon category={row.id} size={14} />
                      </span>
                      <span className="truncate">{row.label}</span>
                    </span>
                    <CategorySparkline
                      values={sparkValues}
                      color={row.color}
                      width={48}
                      height={18}
                      privateMode={privateMode}
                    />
                    <strong className="num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : amount(row.net)}
                    </strong>
                    <span className="analysis-key-share num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode
                        ? '••'
                        : deltaPct !== null
                          ? pct(deltaPct)
                          : row.pieValue > 0
                            ? row.share < 0.001
                              ? '<%0,1'
                              : '%' + percentNumber.format(row.share * 100)
                            : 'İade'}
                    </span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
          {report.categoryRefundCredit > 0 && (
            <p className="analysis-caption">
              Negatif kategori bakiyeleri pastaya eklenmez.{' '}
              <span className="num font-semibold text-positive" data-masked={privateMode ? 'true' : undefined}>
                {privateMode ? '••••' : amount(report.categoryRefundCredit)}
              </span>{' '}
              iade kredisi toplamdan ayrıca düşülür.
            </p>
          )}
        </div>

        <div className="analysis-explorer-right">
          <div className="analysis-explorer-right__head">
            <div className="flex min-w-0 items-center gap-2.5">
              {selectedRow && (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background: `${selectedRow.color}1F`,
                    color: selectedRow.color,
                  }}
                >
                  <CategoryIcon category={selectedRow.id} size={17} />
                </span>
              )}
              <div className="min-w-0">
                <h3 className="truncate text-body font-semibold text-ink">
                  {selectedRow ? selectedRow.label : 'Kategori seç'}
                </h3>
                <p className="text-xs text-muted num" data-masked={privateMode ? 'true' : undefined}>
                  {count(explorerTransactions.length)} işlem
                  {selectedRow ? ` · Net ${privateMode ? '••••' : amount(selectedRow.net)}` : ''}
                </p>
              </div>
            </div>
            {selectedCategory && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  onOpenTransactions({
                    category: selectedCategory,
                    title: selectedRow?.label,
                    overall: overallScope,
                  })
                }
              >
                Tümünü aç <ArrowUpRight size={14} />
              </button>
            )}
          </div>

          {explorerTransactions.length > 0 ? (
            <ul className="analysis-explorer-txs mizan-scroll-box mizan-scroll-box--lg">
              {explorerTransactions.map((tx) => {
                const isRefund = tx.kind === 'refund'
                return (
                  <li key={tx.id} className="analysis-explorer-tx">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink" title={tx.description}>
                        {tx.description}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {fullDayLabel(tx.date)}
                        {tx.accountLabel ? ` · ${tx.accountLabel}` : ''}
                        {tx.installment ? ` · ${tx.installment}` : ''}
                      </span>
                    </div>
                    <strong
                      data-masked={privateMode ? 'true' : undefined}
                      className={clsx(
                        'num shrink-0 text-body font-semibold',
                        isRefund ? 'text-positive' : 'text-ink',
                      )}
                    >
                      {privateMode ? '••••' : `${isRefund ? '+' : '−'}${money2(tx.amount)}`}
                    </strong>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="py-10 text-center text-label text-muted">
              Bu dönemde seçili kategoride listelenecek harcama bulunamadı.
            </p>
          )}
        </div>
      </div>
    </Panel>
  )
}

export function MonthlyCategoryTrendPanel({
  report,
  activeCategory,
  privateMode = false,
  onCategoryChange,
}: {
  report: LongitudinalAnalysis
  activeCategory: CategoryId | 'all'
  privateMode?: boolean
  onCategoryChange: (next: CategoryId | 'all') => void
}) {
  const gradCatId = useId().replace(/:/g, '')
  const selectedRow = report.categories.find((row) => row.id === activeCategory)
  const strokeColor = selectedRow?.color ?? 'var(--series-spend)'

  return (
    <Panel
      title="Aylık kategori trendi"
      description={
        report.comparison
          ? monthLabel(report.comparison.previousMonth) +
            ' ile ' +
            monthLabel(report.comparison.currentMonth) +
            ' karşılaştırması'
          : 'Kategori trendini izle. Karşılaştırma için art arda kayıt bulunan iki ay gerekir.'
      }
    >
      {report.categories.length > 0 && (
        <div className="analysis-category-control">
          <Field label="Trend kategorisi">
            <Select
              ariaLabel="Trend kategorisi"
              value={activeCategory}
              onChange={(next) => onCategoryChange(next as CategoryId | 'all')}
              options={[
                {
                  value: 'all',
                  label: 'Toplam net harcama',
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
        </div>
      )}

      {report.categories.length > 0 && (
        <div className="analysis-chart" data-private={privateMode ? 'true' : undefined} role="img" aria-label="Seçilen kategorinin aylık harcama trendi.">
          <ResponsiveContainer width="100%" height={195}>
            <ComposedChart
              data={report.monthly.map((row) => ({
                month: row.month,
                value: row.hasSpendingEvidence
                  ? activeCategory === 'all'
                    ? row.netSpend
                    : (row.categories[activeCategory] ?? 0)
                  : null,
              }))}
              margin={{ top: 10, right: 12, bottom: 0, left: -6 }}
            >
              <defs>
                <linearGradient id={gradCatId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
              <XAxis {...axis} dataKey="month" tickFormatter={shortMonth} minTickGap={28} />
              <YAxis {...axis} width={60} tickFormatter={(value) => (privateMode ? '••' : moneyCompact(value))} />
              <Tooltip content={<MoneyTooltip privateMode={privateMode} />} />
              <Area
                type="monotone"
                name={activeCategory === 'all' ? 'Net harcama' : (selectedRow?.label ?? 'Kategori')}
                dataKey="value"
                stroke={strokeColor}
                strokeWidth={2.2}
                fill={`url(#${gradCatId})`}
                dot={{ r: 3 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {report.categoryMovers.length > 0 ? (
        <div
          className="analysis-table-scroll mizan-scroll-box mizan-scroll-box--md overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Kategori değişimleri tablosu"
        >
          <table className="analysis-table">
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Önceki ay</th>
                <th>Son ay</th>
                <th>Fark</th>
                <th>Değişim</th>
              </tr>
            </thead>
            <tbody>
              {report.categoryMovers.map((row) => (
                <tr key={row.id}>
                  <th>
                    <i style={{ background: row.color }} />
                    {row.label}
                  </th>
                  <td className="num" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : amount(row.previous)}
                  </td>
                  <td className="num" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : amount(row.current)}
                  </td>
                  <td className="num" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : money2(row.delta, { sign: true })}
                  </td>
                  <td
                    data-masked={privateMode ? 'true' : undefined}
                    className={`num font-semibold ${
                      row.deltaPct && row.deltaPct > 0
                        ? 'text-negative'
                        : row.deltaPct && row.deltaPct < 0
                          ? 'text-positive'
                          : ''
                    }`}
                  >
                    {privateMode ? '••%' : pct(row.deltaPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="analysis-caption">
          Bir önceki ayın verisi yoksa değişim yüzdesi hesaplanmaz.
        </p>
      )}
    </Panel>
  )
}
