import { useMemo } from 'react'
import { useExplore } from '../app/ExploreContext'
import { useStore } from '../store/AppStore'
import { applyFilters } from '../store/selectors'
import { effectiveDate, spendAmount } from '../domain/types'
import { demoTransactions } from '../domain/demo'
import { nextCardDate } from '../domain/cards'
import { statementMonth } from '../domain/cardLifecycle'
import { defaultProfile } from '../store/defaults'
import { analyze } from '../analytics/engine'
import { buildLedgers } from '../analytics/ledger'
import { monthLabel, monthOf, todayKey } from '../core/date'
import { biggestBudgetOverrun, overviewSpending, spendingHabits } from './overviewSpending'

/** The period summary keeps sample records outside the store. */
export function useOverviewPeriod() {
  const { state, analysis, historyReady } = useStore()
  const { exploring: demo, setExploring: setDemo } = useExplore()
  const today = todayKey()
  const demoMonth = monthOf(today)
  const sampleRows = useMemo(() => demoTransactions(demoMonth), [demoMonth])
  const realRows = useMemo(() => applyFilters(
    state.transactions, { ...state.filters, includeNonSpend: true },
    { periodGrouping: state.settings.periodGrouping, statements: state.statements },
  ), [state.transactions, state.filters, state.settings.periodGrouping, state.statements])
  const rows = demo ? sampleRows : realRows
  const { spend, income } = useMemo(() => {
    let spend = 0
    let income = 0
    for (const tx of rows) {
      spend += spendAmount(tx)
      if (tx.kind === 'income') income += tx.amount
    }
    return { spend, income }
  }, [rows])
  const month = demo ? demoMonth : state.filters.month
  const period = demo ? monthLabel(demoMonth) : state.filters.month === 'all' ? 'Tüm dönemler' : monthLabel(state.filters.month)
  return { state, analysis, historyReady, demo, setDemo, today, sampleRows, rows, spend, income, month, period }
}

export function useOverviewModel() {
  const { state, analysis, historyReady, demo, setDemo, today, sampleRows, rows, spend, income, month, period } = useOverviewPeriod()
  const demoProfile = useMemo(() => ({ ...defaultProfile, spendingLimit: 3000000 }), [])
  const demoAnalysis = useMemo(() => demo ? analyze(sampleRows, demoProfile) : null, [demo, sampleRows, demoProfile])
  const current = demoAnalysis ?? analysis
  const profile = demo ? demoProfile : state.profile
  const scopedBudget = demo || (state.filters.month !== 'all' && !state.filters.cards.length && !state.filters.categories.length && !state.filters.query)
  const limit = scopedBudget ? profile.spendingLimit : 0
  const recent = useMemo(() => [...rows].filter(tx => tx.kind !== 'payment')
    .sort((a, b) => effectiveDate(b).localeCompare(effectiveDate(a))).slice(0, 4), [rows])
  const unknown = rows.filter(tx => tx.kind === 'expense' && tx.category === 'other')
  const spending = useMemo(() => overviewSpending(rows, month, today), [rows, month, today])
  const habit = spendingHabits(spend, spending.gross, income, limit,
    spending.categories.find(item => item.id === 'other')?.total ?? 0, scopedBudget)
  const budgetOverrun = scopedBudget ? biggestBudgetOverrun(rows, profile.budgets) : undefined
  const statementLedgers = useMemo(() => buildLedgers(state.statements.filter(statement =>
    state.filters.month === 'all' || statementMonth(statement) === state.filters.month,
  ), historyReady ? state.transactions : []), [state.statements, state.transactions, state.filters.month, historyReady])
  const upcoming = (state.profile.cards ?? [])
    .map(card => ({ card, date: nextCardDate(card.statementDay) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 2)
  const methods = [
    { label: 'Kart ve içe aktarılan', value: rows.filter(tx => tx.source !== 'manual').reduce((sum, tx) => sum + spendAmount(tx), 0) },
    { label: 'Kira ve aidat', value: rows.filter(tx => tx.source === 'manual' && tx.category === 'rent').reduce((sum, tx) => sum + spendAmount(tx), 0) },
    { label: 'Diğer kart dışı giderler', value: rows.filter(tx => tx.source === 'manual' && tx.category !== 'rent').reduce((sum, tx) => sum + spendAmount(tx), 0) },
  ]
  return { state, demo, setDemo, sampleRows, rows, current, profile, spend, income, scopedBudget, limit, period, recent, unknown, statementLedgers, upcoming, methods, historyReady, today, month, spending, habit, budgetOverrun }
}
