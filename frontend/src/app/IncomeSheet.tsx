import { useMemo, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Field, Segmented, TextInput } from '../ui/primitives'
import { FlowScreen } from '../ui/Modal'
import { useStore } from '../store/AppStore'
import { money } from '../core/money'
import { monthLabel, monthOf, todayKey, yearOf } from '../core/date'
import { SORTED_CATEGORIES, type CategoryId } from '../domain/categories'
import { buildLedgerSeries, buildMonthLedgers, monthsOfYear } from '../domain/ledger'
import { entryAmount } from '../domain/entry'
import type { MonthKey } from '../core/date'
import type { Transaction } from '../domain/types'
import { TransactionItem } from '../ui/TransactionItem'
import { useTransactionDelete } from '../ui/useTransactionDelete'
import { useFeedback } from '../ui/Feedback'

/**
 * Salary, rent, cash — the money a card statement cannot see.
 *
 * This used to be a tab called "Gelir–Gider", which put a data-entry form in
 * the same strip as the screens that answer questions. It is not a question; it
 * is the thing you tell the app once so the questions can be answered. So it
 * opens as a sheet, from the one line on the overview that says what is missing.
 *
 * Everything entered here becomes an ordinary manual transaction, so it flows
 * into every other view without those views knowing this screen exists.
 */
export function IncomeSheet({
  open,
  onClose,
  pending,
  privateMode = false,
}: {
  open: boolean
  onClose: () => void
  pending?: ReactNode
  privateMode?: boolean
}) {
  const { state } = useStore()
  const today = todayKey()
  const thisMonth = monthOf(today)
  const selectedMonth = state.filters.month === 'all' ? thisMonth : state.filters.month
  const [year, setYear] = useState(() => yearOf(selectedMonth))
  const [editing, setEditing] = useState<MonthKey | null>(selectedMonth)

  const years = useMemo(() => {
    const set = new Set<number>([yearOf(today), yearOf(selectedMonth)])
    for (const tx of state.transactions) set.add(yearOf(tx.date))
    return [...set].sort((a, b) => b - a)
  }, [state.transactions, today, selectedMonth])

  const months = useMemo(() => monthsOfYear(year, thisMonth), [year, thisMonth])
  const ledgers = useMemo(
    () => buildMonthLedgers(state.transactions, months),
    [state.transactions, months],
  )

  const totals = ledgers.reduce((acc, m) => acc + m.net, 0)

  return (
    <FlowScreen
      open={open}
      onClose={onClose}
      title="Gelir ve sabit giderler" pending={pending}
      description={privateMode ? `${year} yılı net ••••` : `${year} yılı net ${money(totals, { sign: true })}`}
      size="wide"
    >
      {years.length > 1 && (
        <div className="mb-4">
          <Segmented
            value={String(year)}
            onChange={(next) => { setYear(Number(next)); setEditing(null) }}
            options={years.map((y) => ({ value: String(y), label: String(y) }))}
          />
        </div>
      )}

      <ul className="-mx-2">
        {ledgers.map((row) => {
          const untouched = row.income === 0 && row.entries.length === 0 && row.statementSpend === 0 && row.manualSpend === 0
          const spend = row.statementSpend + row.manualSpend
          return (
            <li key={row.month} className="border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => setEditing((prev) => (prev === row.month ? null : row.month))}
                aria-expanded={editing === row.month}
                className="flex min-h-[56px] w-full items-center gap-3 rounded-[var(--radius)] px-2 py-3 text-left transition-colors duration-200 hover:bg-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-body text-ink">
                    {monthLabel(row.month)}
                    {row.month === thisMonth && <Badge tone="accent">bu ay</Badge>}
                  </span>
                  <span className="mt-0.5 block text-label text-faint">
                    {untouched
                      ? 'Kayıt yok'
                      : privateMode
                        ? 'gelir •••• · gider ••••'
                        : `gelir ${money(row.income)} · gider ${money(spend)}`}
                  </span>
                </span>
                <span
                  data-masked={privateMode && !untouched ? 'true' : undefined}
                  className={clsx(
                    'num shrink-0 text-body font-semibold',
                    untouched ? 'text-faint' : row.net >= 0 ? 'text-positive' : 'text-negative',
                  )}
                >
                  {untouched ? '—' : privateMode ? '••••' : money(row.net, { sign: true })}
                </span>
              </button>

              {editing === row.month && (
                <MonthEntries
                  month={row.month}
                  laterMonths={months.filter((m) => m > row.month)}
                  entries={row.entries}
                  privateMode={privateMode}
                />
              )}
            </li>
          )
        })}
      </ul>
    </FlowScreen>
  )
}

const QUICK_EXPENSES: Array<{ label: string; category: CategoryId }> = [
  { label: 'Kira', category: 'rent' },
  { label: 'Aidat', category: 'rent' },
  { label: 'Elektrik', category: 'bills' },
  { label: 'Su', category: 'bills' },
  { label: 'Doğalgaz', category: 'bills' },
  { label: 'İnternet', category: 'bills' },
  { label: 'Okul', category: 'education' },
  { label: 'Kredi taksiti', category: 'fees' },
]

function MonthEntries({
  month,
  laterMonths,
  entries,
  privateMode = false,
}: {
  month: MonthKey
  laterMonths: MonthKey[]
  entries: Transaction[]
  privateMode?: boolean
}) {
  const { dispatch } = useStore()
  const remove = useTransactionDelete()
  const feedback = useFeedback()
  const [kind, setKind] = useState<'income' | 'expense'>('income')
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  // Neutral by default: the quick chips set a category along with their label,
  // but anything typed by hand should not silently inherit whatever the last
  // chip was — a "Nakit market" row landing under Kira & Aidat is worse than
  // one landing under Diğer.
  const [category, setCategory] = useState<CategoryId>('other')
  const [repeat, setRepeat] = useState(false)

  const value = entryAmount(amount) ?? 0
  const valid = label.trim().length > 0 && value > 0

  const submit = () => {
    if (!valid) return
    const draft = {
      label: label.trim(),
      amount: value,
      kind,
      category: kind === 'income' ? ('other' as CategoryId) : category,
    }
    const transactions = buildLedgerSeries(draft, repeat ? [month, ...laterMonths] : [month])
    dispatch({ type: 'addManualBatch', transactions })
    feedback({ message: `${transactions.length} kayıt eklendi.`, undo: () => dispatch({ type: 'deleteTransactions', ids: transactions.map(tx => tx.id) }) })
    setLabel('')
    setAmount('')
    setCategory('other')
    setRepeat(false)
  }

  return (
    <div className="rise-in space-y-4 px-2 pb-5">
      {entries.length > 0 && (
        <ul className="space-y-1">
          {entries.map((entry) => (
            <li key={entry.id}>
              <TransactionItem transaction={entry} hideAmount={privateMode} onDelete={() => remove(entry)} />
            </li>
          ))}
        </ul>
      )}

      <Segmented
        value={kind}
        onChange={(next) => {
          setKind(next)
          setLabel('')
        }}
        options={[
          { value: 'income', label: 'Gelir' },
          { value: 'expense', label: 'Gider' },
        ]}
      />

      {kind === 'expense' && (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_EXPENSES.map((quick) => (
            <button
              key={quick.label}
              type="button"
              onClick={() => {
                setLabel(quick.label)
                setCategory(quick.category)
              }}
              className={clsx(
                'min-h-[44px] rounded-[var(--radius)] px-3 text-label font-medium transition-colors duration-200 md:min-h-[38px]',
                label === quick.label ? 'bg-accent-soft text-accent-text' : 'bg-sunken text-muted hover:text-ink',
              )}
            >
              {quick.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Açıklama">
          <TextInput
            value={label}
            placeholder={kind === 'income' ? 'Maaş' : 'Kira'}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
        <Field label="Tutar (₺)" hint="Örnek: 15.000,50">
          <TextInput
            inputMode="decimal"
            value={amount}
            placeholder="0"
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
      </div>

      {kind === 'expense' && (
        <Field label="Kategori">
          <div className="flex flex-wrap gap-1.5">
            {SORTED_CATEGORIES.filter((c) => c.nature !== 'neutral').map((def) => (
              <button
                key={def.id}
                type="button"
                onClick={() => setCategory(def.id)}
                className={clsx(
                  'flex min-h-[44px] items-center gap-2 rounded-[var(--radius)] px-3 text-label font-medium transition-colors duration-200 md:min-h-[38px]',
                  category === def.id ? 'bg-accent-soft text-accent-text' : 'bg-sunken text-muted hover:text-ink',
                )}
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: def.color }} />
                {def.label}
              </button>
            ))}
          </div>
        </Field>
      )}

      {laterMonths.length > 0 && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-body text-muted">
          <input
            type="checkbox"
            checked={repeat}
            onChange={(e) => setRepeat(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--accent)]"
          />
          Sonraki {laterMonths.length} aya da uygula
        </label>
      )}

      <Button variant="primary" disabled={!valid} onClick={submit}>
        <Plus size={16} />
        Ekle
      </Button>
    </div>
  )
}
