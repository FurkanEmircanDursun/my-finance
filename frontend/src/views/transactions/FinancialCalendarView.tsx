import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, ChevronLeft, ChevronRight, CreditCard, Repeat } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, Skeleton } from '../../ui/primitives'
import { Modal } from '../../ui/Modal'
import { MoneyValue } from '../../ui/MoneyValue'
import { useMobileWorkspace } from '../../app/ResponsiveFlowHost'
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
  const mobile = useMobileWorkspace()
  const today = todayKey()
  const initialMonth: MonthKey =
    filters.month === 'all' ? monthOf(today) : filters.month
  const [calMonth, setCalMonth] = useState<MonthKey>(initialMonth)
  const [selectedDay, setSelectedDay] = useState<DayKey>(() =>
    initialMonth === monthOf(today) ? today : `${initialMonth}-01`,
  )
  const [mobileDayDrawer, setMobileDayDrawer] = useState(false)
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
  const leadingBlanks = weekdayIndex(firstDayKey)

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
    <div className="tx-calendar-layout">
      {/* Compact Hairline Month Summary Strip (replaces 4 card-in-card boxes) */}
      {monthReady && (
        <dl className="tx-cal-strip">
          <div>
            <dt>Net harcama</dt>
            <dd className="num">
              {privateMode ? '••••' : <MoneyValue value={monthSpend} duration={0} />}
            </dd>
          </div>
          <div>
            <dt>Gelir</dt>
            <dd className="num text-positive">
              {privateMode ? '••••' : monthIncome > 0 ? <MoneyValue value={monthIncome} duration={0} /> : '—'}
            </dd>
          </div>
          <div>
            <dt>Aktif gün</dt>
            <dd className="num">
              {activeDaysCount}/{totalDays}
            </dd>
          </div>
          <div>
            <dt>Önemli tarih</dt>
            <dd className="num text-warning">{milestoneCount}</dd>
          </div>
        </dl>
      )}

      <div className="tx-cal-grid-wrap">
        <section className="neta-surface tx-cal-card">
          <div className="tx-cal-head">
            <div className="tx-cal-nav">
              <button
                type="button"
                className="toolbar-icon"
                onClick={() => changeMonth(-1)}
                aria-label="Önceki ay"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <h2 className="tx-cal-month" aria-live="polite">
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
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="tx-cal-legend">
                  <span><i className="bg-positive" /> Gelir</span>
                  <span><i className="bg-warning" /> Kesim</span>
                  <span><i className="bg-negative" /> Ödeme</span>
                  <span><i className="bg-info" /> Abonelik</span>
                </div>
                <div className="tx-cal-heat-legend" aria-label="Harcama yoğunluk ölçeği: Az'dan Yoğun'a">
                  <span>Az</span>
                  <i style={{ background: 'var(--bg-sunken)' }} aria-hidden="true" />
                  <i style={{ background: 'var(--heat-1)' }} aria-hidden="true" />
                  <i style={{ background: 'var(--heat-2)' }} aria-hidden="true" />
                  <i style={{ background: 'var(--heat-3)' }} aria-hidden="true" />
                  <i style={{ background: 'var(--heat-4)' }} aria-hidden="true" />
                  <span>Yoğun</span>
                </div>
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
                <Skeleton className="h-64 w-full" />
              )}
            </div>
          )}

          {monthReady && (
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
                        if (mobile) setMobileDayDrawer(true)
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
                          {hasRecurring && <i className="bg-info" title="Beklenen abonelik" />}
                        </span>
                      </div>

                      <div className="mizan-cal-day__amount tabular-nums" aria-hidden="true">
                        {!privateMode && spend !== 0 ? (
                          <span>{moneyCompact(spend)}</span>
                        ) : !privateMode && income > 0 ? (
                          <span className="text-positive">+{moneyCompact(income)}</span>
                        ) : hasDue ? (
                          <span className="text-negative">Ödeme</span>
                        ) : hasCutoff ? (
                          <span className="text-warning">Kesim</span>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {monthReady && (
          <section className="neta-surface tx-cal-detail">
            <header className="tx-cal-detail__head">
              <h2 aria-live="polite">{fullDayLabel(selectedDay)}</h2>
              {selectedCell && !privateMode && selectedCell.spend > 0 && (
                <span className="num tx-cal-detail__sum">−{money2(selectedCell.spend)}</span>
              )}
            </header>

            {selectedCell && selectedCell.events.filter((e) => e.type !== 'income').length > 0 && (
              <ul className="tx-cal-events">
                {selectedCell.events
                  .filter((e) => e.type !== 'income')
                  .map((ev, idx) => (
                    <li
                      key={`${ev.label}-${idx}`}
                      className={clsx('tx-cal-event', ev.type === 'due' && 'is-due')}
                    >
                      <span className="tx-cal-event__label">
                        {ev.type === 'recurring' ? (
                          <Repeat size={15} className="text-info" />
                        ) : ev.type === 'due' ? (
                          <CalendarClock size={15} className="text-negative" />
                        ) : (
                          <CreditCard size={15} className="text-warning" />
                        )}
                        <span>{ev.label}</span>
                      </span>
                      {!privateMode && ev.amount !== undefined && (
                        <strong className="num">{money2(ev.amount)}</strong>
                      )}
                    </li>
                  ))}
              </ul>
            )}

            {selectedCell && selectedCell.txs.length > 0 ? (
              <div className="tx-cal-txs">
                <p className="tx-cal-txs__count">{count(selectedCell.txs.length)} kayıt</p>
                <ul className="divide-y divide-line">
                  {selectedCell.txs.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      hideAmount={privateMode}
                      hideDate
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
              <p className="tx-cal-empty">
                Bu güne ait harcama veya gelir kaydı bulunmuyor.
              </p>
            )}
          </section>
        )}
      </div>

      {/* Mobile Instant Day Detail Drawer (velocity-dismissible Apple-momentum sheet) */}
      <Modal
        open={mobile && mobileDayDrawer && monthReady}
        onClose={() => setMobileDayDrawer(false)}
        title={fullDayLabel(selectedDay)}
        description={
          selectedCell && !privateMode && selectedCell.spend > 0
            ? `Günlük net harcama: −${money2(selectedCell.spend)}`
            : privateMode
              ? 'Günlük tutarlar gizli'
              : undefined
        }
      >
        <div className="space-y-4">
          {selectedCell && selectedCell.events.filter((e) => e.type !== 'income').length > 0 && (
            <ul className="tx-cal-events">
              {selectedCell.events
                .filter((e) => e.type !== 'income')
                .map((ev, idx) => (
                  <li
                    key={`mob-${ev.label}-${idx}`}
                    className={clsx('tx-cal-event', ev.type === 'due' && 'is-due')}
                  >
                    <span className="tx-cal-event__label">
                      {ev.type === 'recurring' ? (
                        <Repeat size={15} className="text-info" />
                      ) : ev.type === 'due' ? (
                        <CalendarClock size={15} className="text-negative" />
                      ) : (
                        <CreditCard size={15} className="text-warning" />
                      )}
                      <span>{ev.label}</span>
                    </span>
                    {!privateMode && ev.amount !== undefined && (
                      <strong className="num">{money2(ev.amount)}</strong>
                    )}
                  </li>
                ))}
            </ul>
          )}

          {selectedCell && selectedCell.txs.length > 0 ? (
            <div className="tx-cal-txs">
              <p className="tx-cal-txs__count">{count(selectedCell.txs.length)} kayıt</p>
              <ul className="divide-y divide-line">
                {selectedCell.txs.map((tx) => (
                  <TransactionRow
                    key={`mob-${tx.id}`}
                    tx={tx}
                    hideAmount={privateMode}
                    hideDate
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
            <p className="tx-cal-empty">
              Bu güne ait harcama veya gelir kaydı bulunmuyor.
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}
