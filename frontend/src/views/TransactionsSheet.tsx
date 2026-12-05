import { useId, useMemo, useState, type ReactNode } from 'react'
import { CalendarDays, List, Plus } from 'lucide-react'
import { Button } from '../ui/primitives'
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
}: {
  open: boolean
  onClose: () => void
  title: string
  transactions: Transaction[]
  pending?: ReactNode
}) {
  const { openEntry } = useSheets()
  return (
    <FlowScreen open={open} onClose={onClose} title={title} size="wide" pending={pending}>
      <TransactionList transactions={transactions} onAdd={openEntry} />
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
    <div className="transactions-page space-y-5">
      <header className="dashboard-title">
        <div>
          <h1>İşlemler</h1>
          <p>Kayıtlarını ara veya ödeme günlerini takvimde incele.</p>
        </div>
        <Button size="sm" variant="primary" onClick={openEntry}>
          <Plus size={16} aria-hidden="true" /> İşlem ekle
        </Button>
      </header>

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
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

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
