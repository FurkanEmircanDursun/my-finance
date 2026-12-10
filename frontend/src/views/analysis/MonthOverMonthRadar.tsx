import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react'
import { clsx } from 'clsx'
import type { LongitudinalMonth } from '../../analytics/longitudinal'
import { monthLabel } from '../../core/date'
import { count, money2 } from '../../core/money'
import { CATEGORIES, type CategoryId } from '../../domain/categories'
import { hapticTap } from '../../platform/haptics'
import { CategoryIcon } from '../../ui/CategoryIcon'
import { pct, shortMonth } from './analysisHelpers'

export function MonthOverMonthCategoryRadar({
  monthly,
  privateMode = false,
  onSelectCategory,
}: {
  monthly: readonly LongitudinalMonth[]
  privateMode?: boolean
  onSelectCategory: (category: CategoryId) => void
}) {
  const spendingMonths = useMemo(
    () => monthly.filter((m) => m.hasSpendingEvidence),
    [monthly],
  )

  const [pairOffset, setPairOffset] = useState(0)
  const [filter, setFilter] = useState<'all' | 'up' | 'down'>('all')

  const maxOffset = Math.max(0, spendingMonths.length - 2)
  const clampedOffset = Math.min(pairOffset, maxOffset)
  const currentIdx = spendingMonths.length - 1 - clampedOffset
  const prevIdx = currentIdx - 1

  const currentMonth = currentIdx >= 0 ? spendingMonths[currentIdx] : null
  const prevMonth = prevIdx >= 0 ? spendingMonths[prevIdx] : null

  const movers = useMemo(() => {
    if (!currentMonth || !prevMonth) return []
    return CATEGORIES.map((cat) => {
      const before = prevMonth.categories[cat.id] ?? 0
      const after = currentMonth.categories[cat.id] ?? 0
      const delta = after - before
      const deltaPct = before > 0 ? (delta / before) * 100 : after > 0 ? null : 0
      return {
        id: cat.id,
        label: cat.label,
        color: cat.color,
        before,
        after,
        delta,
        deltaPct,
      }
    })
      .filter((row) => row.before !== 0 || row.after !== 0)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  }, [currentMonth, prevMonth])

  if (!currentMonth || !prevMonth) {
    return (
      <section className="analysis-panel">
        <header>
          <div>
            <h2>Aydan Aya Kategorisel Değişim (%)</h2>
            <p>
              Kategorilerdeki artış ve azalışları yüzdesel olarak karşılaştırmak için seçili dönemde en az 2 harcama ayı gerekir.
            </p>
          </div>
        </header>
      </section>
    )
  }

  const totalDelta = currentMonth.netSpend - prevMonth.netSpend
  const totalPct =
    prevMonth.netSpend > 0 ? (totalDelta / prevMonth.netSpend) * 100 : null
  const upItems = movers.filter((m) => m.delta > 0)
  const downItems = movers.filter((m) => m.delta < 0)

  const visibleMovers =
    filter === 'up' ? upItems : filter === 'down' ? downItems : movers
  const maxAbsDelta = Math.max(1, ...movers.map((m) => Math.abs(m.delta)))

  return (
    <section className="analysis-panel" aria-labelledby="mom-radar-heading">
      <div className="mom-header">
        <div>
          <h2 id="mom-radar-heading">
            Aydan aya kategori değişimi
          </h2>
          <p className="mt-1 text-label text-muted">
            Bir önceki aya göre kategorilerdeki yüzdesel ve TL değişimi; satıra dokunup detaya in.
          </p>
        </div>

        <div className="mom-pair-nav" role="group" aria-label="Karşılaştırılan aylar">
          <button
            type="button"
            disabled={clampedOffset >= maxOffset}
            aria-label="Önceki ay çiftine git"
            onClick={() => {
              hapticTap()
              setPairOffset((v) => Math.min(maxOffset, v + 1))
            }}
          >
            <ChevronLeft size={17} />
          </button>
          <span className="mom-pair-label">
            {shortMonth(prevMonth.month)} → {shortMonth(currentMonth.month)}
          </span>
          <button
            type="button"
            disabled={clampedOffset <= 0}
            aria-label="Sonraki ay çiftine git"
            onClick={() => {
              hapticTap()
              setPairOffset((v) => Math.max(0, v - 1))
            }}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className="mom-summary-strip">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <span className="block text-xs font-medium text-muted">
              Toplam Net Harcama ({monthLabel(prevMonth.month)} → {monthLabel(currentMonth.month)})
            </span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="num text-body font-medium text-muted" data-masked={privateMode ? 'true' : undefined}>
                {privateMode ? '••••' : money2(prevMonth.netSpend)}
              </span>
              <span className="text-faint">→</span>
              <strong className="num text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                {privateMode ? '••••' : money2(currentMonth.netSpend)}
              </strong>
              <span
                data-masked={privateMode ? 'true' : undefined}
                className={clsx(
                  'mom-pct-badge num',
                  totalDelta > 0 ? 'is-up' : totalDelta < 0 ? 'is-down' : 'is-flat',
                )}
              >
                {totalDelta > 0 ? (
                  <TrendingUp size={13} />
                ) : totalDelta < 0 ? (
                  <TrendingDown size={13} />
                ) : null}
                {privateMode
                  ? '••%'
                  : `${totalPct !== null ? pct(totalPct) : 'Yeni'} (${money2(totalDelta, { sign: true })})`}
              </span>
            </div>
          </div>
        </div>

        <div className="mom-filter-tabs" role="group" aria-label="Değişim yönü filtresi">
          <button
            type="button"
            aria-pressed={filter === 'all'}
            className={clsx('mom-filter-tab', filter === 'all' && 'is-active')}
            onClick={() => {
              hapticTap()
              setFilter('all')
            }}
          >
            Tümü ({count(movers.length)})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'up'}
            className={clsx('mom-filter-tab', filter === 'up' && 'is-active')}
            onClick={() => {
              hapticTap()
              setFilter('up')
            }}
          >
            <ArrowUp size={13} className="text-negative" /> Artanlar ({count(upItems.length)})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'down'}
            className={clsx('mom-filter-tab', filter === 'down' && 'is-active')}
            onClick={() => {
              hapticTap()
              setFilter('down')
            }}
          >
            <ArrowDown size={13} className="text-positive" /> Azalanlar ({count(downItems.length)})
          </button>
        </div>
      </div>

      {visibleMovers.length > 0 ? (
        <ul className="mom-list">
          {visibleMovers.map((row) => {
            const isUp = row.delta > 0
            const isDown = row.delta < 0
            const widthPct = Math.max(6, Math.round((Math.abs(row.delta) / maxAbsDelta) * 100))
            return (
              <li key={row.id}>
                <button
                  type="button"
                  className="mom-row"
                  onClick={() => {
                    hapticTap()
                    onSelectCategory(row.id)
                  }}
                >
                  <div className="mom-row__cat">
                    <span
                      className="mom-row__icon"
                      style={{
                        background: `${row.color}18`,
                        borderColor: `${row.color}36`,
                        color: row.color,
                      }}
                    >
                      <CategoryIcon category={row.id} size={16} />
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-body font-medium text-ink">
                        {row.label}
                      </strong>
                      <span className="num block text-xs text-muted" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? (
                          '•••• → ••••'
                        ) : (
                          <>
                            {money2(row.before)} → <strong className="font-medium text-ink">{money2(row.after)}</strong>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="mom-row__bar-track" aria-hidden="true">
                    <div
                      className="mom-row__bar-fill"
                      style={{
                        width: '100%',
                        transform: `scaleX(${privateMode ? 0 : widthPct / 100})`,
                        transformOrigin: 'left',
                        background: isUp
                          ? 'var(--negative)'
                          : isDown
                            ? 'var(--positive)'
                            : 'var(--text-faint)',
                      }}
                    />
                  </div>

                  <div className="mom-row__delta">
                    <span
                      data-masked={privateMode ? 'true' : undefined}
                      className={clsx(
                        'mom-pct-badge num',
                        isUp ? 'is-up' : isDown ? 'is-down' : 'is-flat',
                      )}
                    >
                      {isUp ? <ArrowUp size={12} /> : isDown ? <ArrowDown size={12} /> : null}
                      {privateMode
                        ? '••%'
                        : row.before === 0 && row.after > 0
                          ? 'Yeni'
                          : row.after === 0 && row.before > 0
                            ? '−%100'
                            : pct(row.deltaPct)}
                    </span>
                    <span
                      data-masked={privateMode ? 'true' : undefined}
                      className={clsx(
                        'num text-xs font-medium',
                        isUp ? 'text-negative' : isDown ? 'text-positive' : 'text-muted',
                      )}
                    >
                      {privateMode ? '••••' : money2(row.delta, { sign: true })}
                    </span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="py-4 text-center text-label text-muted">
          Bu yönde değişim gösteren kategori bulunmuyor.
        </p>
      )}
    </section>
  )
}
