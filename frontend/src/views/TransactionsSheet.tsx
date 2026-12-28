import { useId, useMemo, useState, type ReactNode } from 'react'
import { CalendarDays, List, Plus } from 'lucide-react'
import { FlowScreen } from '../ui/Modal'
import type { Transaction } from '../domain/types'
import { useFinancialData, usePeriodStore } from '../store/AppStore'
import { applyFilters } from '../store/selectors'
import { useSheets } from '../app/sheets'
import { hapticTap } from '../platform/haptics'
import { FinancialCalendarView } from './transactions/FinancialCalendarView'
import { TransactionList } from './transactions/TransactionList'
import './transactions-filter.css'

const transactionModes = [
  { id: 'list', label: 'Liste', icon: List },
  { id: 'calendar', label: 'Takvim', icon: CalendarDays },
] as const

export function TransactionsSheet({
  open,
  onClose,
  title,
  transactions,
  pending,
  privateMode = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  transactions: Transaction[]
  pending?: ReactNode
  privateMode?: boolean
}) {
  const { openEntry } = useSheets()
  return (
    <FlowScreen open={open} onClose={onClose} title={title} size="wide" pending={pending}>
      <TransactionList transactions={transactions} onAdd={openEntry} privateMode={privateMode} />
    </FlowScreen>
  )
}

export function TransactionsView({ privateMode = false }: { privateMode?: boolean }) {
  const { transactions: allTransactions, statements, settings } = useFinancialData()
  const { filters } = usePeriodStore()
  const { openEntry } = useSheets()
  const [mode, setMode] = useState<'list' | 'calendar'>('list')
  const [calendarVisited, setCalendarVisited] = useState(false)
  const panelId = useId()

  const transactions = useMemo(
    () =>
      applyFilters(
        allTransactions,
        { ...filters, includeNonSpend: true },
        { periodGrouping: settings.periodGrouping, statements },
      ),
    [allTransactions, filters, settings.periodGrouping, statements],
  )

  return (
    <div className="transactions-page">
      <header className="tx-page-head">
        <h1 className="tx-page-head__title">İşlemler</h1>

        <div className="tx-page-head__controls">
          <div className="tx-mode-switch" role="group" aria-label="İşlem görünümü">
            {transactionModes.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                aria-controls={`${panelId}-${id}`}
                className={mode === id ? 'is-active' : ''}
                onClick={() => {
                  if (mode === id) return
                  hapticTap()
                  setMode(id)
                  if (id === 'calendar') setCalendarVisited(true)
                }}
              >
                <Icon size={15} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-button tx-page-head__add"
            onClick={() => {
              hapticTap()
              openEntry()
            }}
          >
            <Plus size={16} aria-hidden="true" /> Ekle
          </button>
        </div>
      </header>

      <div id={`${panelId}-list`} hidden={mode !== 'list'}>
        <TransactionList
          transactions={transactions}
          scopeKey={JSON.stringify(filters)}
          privateMode={privateMode}
        />
      </div>
      <div id={`${panelId}-calendar`} hidden={mode !== 'calendar'}>
        {calendarVisited && <FinancialCalendarView privateMode={privateMode} />}
      </div>
    </div>
  )
}
