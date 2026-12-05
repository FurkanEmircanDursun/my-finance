import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, ChevronLeft, ChevronRight, CreditCard, Repeat } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, Skeleton } from '../../ui/primitives'
import { MoneyValue } from '../../ui/MoneyValue'
import { count, money2, moneyCompact } from '../../core/money'
import {
  WEEKDAY_SHORT,
  addMonths,
  daysInMonth,
  fullDayLabel,
  makeDayKey,
  monthIndexOf,
  monthLabel,
  monthOf,
  todayKey,
  weekdayIndex,
  yearOf,
  type DayKey,
  type MonthKey,
} from '../../core/date'
import { cardDisplayName } from '../../domain/cards'
import { effectiveDate, spendAmount, type Transaction } from '../../domain/types'
import { useAuthSync, useDerivedAnalytics, useFinancialData, usePeriodStore } from '../../store/AppStore'
import { hapticTap } from '../../platform/haptics'
import { TransactionRow } from './TransactionList'

interface CalendarDayEvent {
  type: 'cutoff' | 'due' | 'recurring' | 'income'
  label: string
  amount?: number
}

export function FinancialCalendarView({ privateMode }: { privateMode: boolean }) {
  const { transactions, profile, statements } = useFinancialData()
  const { filters, historyReady, loadedPeriods, requestPeriod } = usePeriodStore()
  const { overall } = useDerivedAnalytics()
  const { sync, syncNow } = useAuthSync()
  const today = todayKey()
  const initialMonth: MonthKey =
    filters.month === 'all' ? monthOf(today) : filters.month
  const [calMonth, setCalMonth] = useState<MonthKey>(initialMonth)
  const [selectedDay, setSelectedDay] = useState<DayKey>(() =>
    initialMonth === monthOf(today) ? today : `${initialMonth}-01`,
  )
  const [expandedTx, setExpandedTx] = useState<string | null>(null)
  const monthReady = historyReady || loadedPeriods.has(calMonth)

  useEffect(() => {
    if (!monthReady) requestPeriod(calMonth)
  }, [calMonth, monthReady, requestPeriod])

  useEffect(() => {
    if (filters.month !== 'all') {
      setCalMonth(filters.month)
      setSelectedDay(
        filters.month === monthOf(today) ? today : `${filters.month}-01`,
      )
    }
  }, [filters.month, today])

  const changeMonth = (delta: number) => {
    hapticTap()
    const next = addMonths(calMonth, delta)
    setCalMonth(next)
    setSelectedDay(next === monthOf(today) ? today : `${next}-01`)
  }

  const totalDays = daysInMonth(calMonth)
  const firstDayKey = `${calMonth}-01`
  const leadingBlanks = weekdayIndex(firstDayKey) // 0=Mon..6=Sun

  const monthTxs = useMemo(
    () =>
      transactions.filter((tx) => {
        const eff = effectiveDate(tx)
        return eff.slice(0, 7) === calMonth
      }),
    [transactions, calMonth],
  )

  const byDay = useMemo(() => {
    const map = new Map<
      DayKey,
      {
        txs: Transaction[]
        spend: number
        income: number
        events: CalendarDayEvent[]
      }
    >()

    const yr = yearOf(calMonth)
    const mo1 = monthIndexOf(calMonth) + 1
    for (let d = 1; d <= totalDays; d++) {
      const key = makeDayKey(yr, mo1, d)
      map.set(key, { txs: [], spend: 0, income: 0, events: [] })
    }

    for (const tx of monthTxs) {
      const key = effectiveDate(tx)
      const cell = map.get(key)
      if (!cell) continue
      cell.txs.push(tx)
      if (tx.kind === 'income') {
        cell.income += tx.amount
        cell.events.push({ type: 'income', label: tx.description, amount: tx.amount })
      } else if (tx.kind !== 'payment') {
        cell.spend += spendAmount(tx)
      }
    }

    for (const card of profile.cards ?? []) {
      const cutoffDay = Math.min(totalDays, Math.max(1, card.statementDay))
      const key = makeDayKey(yr, mo1, cutoffDay)
      map.get(key)?.events.push({
        type: 'cutoff',
        label: `${cardDisplayName(card)} ekstre kesimi`,
      })
    }

    for (const st of statements) {
      if (st.dueDate && st.dueDate.slice(0, 7) === calMonth) {
        map.get(st.dueDate)?.events.push({
          type: 'due',
          label: `${st.accountLabel ?? st.bank} son ödeme`,
          amount: st.summary?.totalDebt ?? st.reconciliation?.printedDebt ?? undefined,
        })
      }
    }

    for (const rec of overall.recurring) {
      if (rec.status === 'active' && rec.nextExpected.slice(0, 7) === calMonth) {
        map.get(rec.nextExpected)?.events.push({
          type: 'recurring',
          label: `${rec.label} (beklenen abonelik)`,
          amount: rec.lastAmount,
        })
      }
    }

    return map
  }, [calMonth, totalDays, monthTxs, profile.cards, statements, overall.recurring])

  const { monthSpend, monthIncome, activeDaysCount, peakSpend, milestoneCount } = useMemo(() => {
    let s = 0
    let inc = 0
    let active = 0
    let peak = 0
    let milestones = 0
    for (const cell of byDay.values()) {
      s += cell.spend
      inc += cell.income
      if (cell.txs.length > 0) active++
      if (cell.spend > peak) peak = cell.spend
      milestones += cell.events.filter((e) => e.type !== 'income').length
    }
    return {
      monthSpend: s,
      monthIncome: inc,
      activeDaysCount: active,
      peakSpend: peak,
      milestoneCount: milestones,
    }
  }, [byDay])

  const selectedCell = byDay.get(selectedDay)
  const unavailable = sync.status === 'error' || sync.status === 'offline'

  return (
    <div className="space-y-4">
      <section className="bento-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="toolbar-icon"
              onClick={() => changeMonth(-1)}
              aria-label="Önceki ay"
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <h2 className="min-w-[140px] text-center text-title font-semibold text-ink" aria-live="polite">
              {monthLabel(calMonth)}
            </h2>
            <button
              type="button"
              className="toolbar-icon"
              onClick={() => changeMonth(1)}
              aria-label="Sonraki ay"
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>

          {monthReady && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-positive" /> Gelir / Maaş
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-warning" /> Ekstre Kesim
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-negative" /> Son Ödeme
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" /> Abonelik
              </span>
            </div>
          )}
        </div>

        {!monthReady && (
          <div className="mt-4 space-y-3">
            <p className="text-body text-muted" role="status">
              {unavailable ? 'Bu ayın kayıtları yüklenemedi.' : 'Takvim kayıtları yükleniyor…'}
            </p>
            {unavailable ? (
              <Button size="sm" onClick={syncNow}>Yeniden dene</Button>
            ) : (
              <div aria-hidden="true" className="space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-16 w-full" />)}
                </div>
                <Skeleton className="h-64 w-full" />
              </div>
            )}
          </div>
        )}

        {monthReady && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
                <span className="text-label text-muted">Net harcama</span>
                <strong className="mt-1 block break-words text-body font-semibold text-ink">
                  {privateMode ? 'Gizli' : <MoneyValue value={monthSpend} />}
                </strong>
              </div>
              <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
                <span className="text-label text-muted">Kaydedilen gelir</span>
                <strong className="mt-1 block break-words text-body font-semibold text-positive">
                  {privateMode ? 'Gizli' : monthIncome > 0 ? <MoneyValue value={monthIncome} /> : '—'}
                </strong>
              </div>
              <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
                <span className="text-label text-muted">Kayıt olan gün</span>
                <strong className="mt-1 block text-body font-semibold tabular-nums text-ink">
                  {activeDaysCount} / {totalDays} gün
                </strong>
              </div>
              <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
                <span className="text-label text-muted">Ödeme ve kesim</span>
                <strong className="mt-1 block text-body font-semibold tabular-nums text-warning">
                  {milestoneCount} önemli tarih
                </strong>
              </div>
            </div>

            <div className="mizan-cal-window" role="region" aria-label="Takvim günleri" tabIndex={0}>
              <div className="mizan-cal-weekdays" aria-hidden="true">
                {WEEKDAY_SHORT.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="mizan-cal-grid" role="group" aria-label={`${monthLabel(calMonth)} günleri`}>
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <span key={`blank-${i}`} className="mizan-cal-blank" aria-hidden="true" />
                ))}

                {Array.from({ length: totalDays }).map((_, i) => {
                  const dayNum = i + 1
                  const key = makeDayKey(yearOf(calMonth), monthIndexOf(calMonth) + 1, dayNum)
                  const cell = byDay.get(key)
                  const spend = cell?.spend ?? 0
                  const income = cell?.income ?? 0
                  const events = cell?.events ?? []
                  const isToday = key === today
                  const isSelected = key === selectedDay

                  const ratio = peakSpend > 0 && spend > 0 ? spend / peakSpend : 0
                  const heat =
                    privateMode || spend <= 0 ? 0 : ratio > 0.7 ? 4 : ratio > 0.4 ? 3 : ratio > 0.15 ? 2 : 1

                  const hasCutoff = events.some((e) => e.type === 'cutoff')
                  const hasDue = events.some((e) => e.type === 'due')
                  const hasRecurring = events.some((e) => e.type === 'recurring')

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        hapticTap()
                        setSelectedDay(key)
                      }}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={[
                        fullDayLabel(key),
                        !privateMode && spend !== 0 && `net harcama ${money2(spend)}`,
                        income > 0 && (privateMode ? 'gelir kaydı' : `gelir ${money2(income)}`),
                        hasDue && 'son ödeme günü',
                        hasCutoff && 'ekstre kesim günü',
                        hasRecurring && 'beklenen abonelik',
                      ].filter(Boolean).join(', ')}
                      className={clsx(
                        'mizan-cal-day',
                        heat > 0 && `mizan-cal-day--heat-${heat}`,
                        isToday && 'is-today',
                        isSelected && 'is-selected',
                      )}
                    >
                      <div className="mizan-cal-day__top" aria-hidden="true">
                        <span className="mizan-cal-day__num tabular-nums">{dayNum}</span>
                        <span className="mizan-cal-day__dots">
                          {income > 0 && <i className="bg-positive" title="Gelir" />}
                          {hasCutoff && <i className="bg-warning" title="Kart ekstre kesimi" />}
                          {hasDue && <i className="bg-negative" title="Son ödeme tarihi" />}
                          {hasRecurring && <i className="bg-[#38BDF8]" title="Beklenen abonelik" />}
                        </span>
                      </div>

                      <div className="mizan-cal-day__amount tabular-nums" aria-hidden="true">
                        {!privateMode && spend !== 0 ? (
                          <span>{moneyCompact(spend)}</span>
                        ) : !privateMode && income > 0 ? (
                          <span className="text-positive">+{moneyCompact(income)}</span>
                        ) : hasDue && hasCutoff ? (
                          <span className="text-negative">Kesim · Ödeme</span>
                        ) : hasDue ? (
                          <span className="text-negative">Son Ödeme</span>
                        ) : hasCutoff ? (
                          <span className="text-warning">Kesim</span>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </section>

      {monthReady && (
        <section className="bento-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
            <h2 className="text-title font-semibold text-ink" aria-live="polite">{fullDayLabel(selectedDay)}</h2>
          </div>

          {selectedCell && selectedCell.events.filter((e) => e.type !== 'income').length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {selectedCell.events
                .filter((e) => e.type !== 'income')
                .map((ev, idx) => (
                  <div
                    key={`${ev.label}-${idx}`}
                    className={clsx(
                      'flex items-center justify-between gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-label',
                      ev.type === 'due'
                        ? 'border-negative/30 bg-negative-soft/45'
                        : 'border-line bg-sunken',
                    )}
                  >
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      {ev.type === 'recurring' ? (
                        <Repeat size={15} className="text-[#38BDF8]" />
                      ) : ev.type === 'due' ? (
                        <CalendarClock size={15} className="text-negative" />
                      ) : (
                        <CreditCard size={15} className="text-warning" />
                      )}
                      {ev.label}
                    </span>
                    {!privateMode && ev.amount !== undefined && (
                      <strong className="num text-ink">{money2(ev.amount)}</strong>
                    )}
                  </div>
                ))}
            </div>
          )}

          {selectedCell && selectedCell.txs.length > 0 ? (
            <div className="mt-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-label text-muted">
                <span>{count(selectedCell.txs.length)} kayıt</span>
                {!privateMode && (
                  <span className="num font-semibold text-ink">
                    Günlük net harcama: {money2(selectedCell.spend)}
                  </span>
                )}
              </div>
              <ul className="divide-y divide-line">
                {selectedCell.txs.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    hideAmount={privateMode}
                    open={expandedTx === tx.id}
                    onToggle={() => {
                      hapticTap()
                      setExpandedTx((prev) => (prev === tx.id ? null : tx.id))
                    }}
                    onDone={() => setExpandedTx(null)}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-4 text-label text-muted">
              Bu güne ait harcama veya gelir kaydı bulunmuyor.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
