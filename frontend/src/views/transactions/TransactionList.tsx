import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Empty, TextInput } from '../../ui/primitives'
import { CategoryIcon } from '../../ui/CategoryIcon'
import { MoneyValue } from '../../ui/MoneyValue'
import { fullDayLabel } from '../../core/date'
import { count, money2 } from '../../core/money'
import { fold } from '../../core/text'
import { CATEGORIES, SORTED_CATEGORIES, categoryColor, sortCategoriesTr, type CategoryId } from '../../domain/categories'
import { effectiveDate, spendAmount, type Transaction } from '../../domain/types'
import { useAuthSync, usePeriodStore, useStoreDispatch } from '../../store/AppStore'
import { TransactionItem } from '../../ui/TransactionItem'
import { useTransactionDelete } from '../../ui/useTransactionDelete'
import { hapticTap } from '../../platform/haptics'

const PAGE_SIZE = 40
type KindFilter = 'all' | 'expense' | 'income' | 'refund' | 'installment'

interface DayGroup {
  day: string
  rows: Transaction[]
  netSpend: number
  income: number
}

export function TransactionList({
  transactions,
  onAdd,
  scopeKey,
  privateMode = false,
}: {
  transactions: Transaction[]
  onAdd?: () => void
  scopeKey?: string
  privateMode?: boolean
}) {
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    setLimit(PAGE_SIZE)
  }, [query, kindFilter, categoryFilter, scopeKey])

  const presentCategories = useMemo(() => {
    const totals = new Map<CategoryId, number>()
    for (const tx of transactions) {
      if (tx.kind === 'expense') {
        totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount)
      }
    }
    return sortCategoriesTr(CATEGORIES.filter((c) => (totals.get(c.id) ?? 0) > 0))
  }, [transactions])

  const rows = useMemo(() => {
    const folded = query.trim() ? fold(query.trim()) : ''
    const list = transactions.filter((tx) => {
      if (kindFilter === 'installment') {
        if (!tx.installment) return false
      } else if (kindFilter !== 'all' && tx.kind !== kindFilter) {
        return false
      }
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false
      if (!folded) return true
      return fold(tx.description).includes(folded) || tx.merchant.includes(folded)
    })
    return [...list].sort((a, b) => {
      const da = effectiveDate(a)
      const db = effectiveDate(b)
      return da < db ? 1 : da > db ? -1 : 0
    })
  }, [transactions, query, kindFilter, categoryFilter])

  const total = rows.reduce((sum, tx) => sum + spendAmount(tx), 0)
  const visibleRows = useMemo(() => rows.slice(0, limit), [rows, limit])

  const dayGroups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, DayGroup>()
    for (const tx of visibleRows) {
      const day = effectiveDate(tx)
      let group = map.get(day)
      if (!group) {
        group = { day, rows: [], netSpend: 0, income: 0 }
        map.set(day, group)
      }
      group.rows.push(tx)
      if (tx.kind === 'income') group.income += tx.amount
      else if (tx.kind !== 'payment') group.netSpend += spendAmount(tx)
    }
    return [...map.values()]
  }, [visibleRows])

  return (
    <div className="transaction-list">
      {/* Sticky Ledger Controls: Search + Kind Tabs + Compact Category Chips */}
      <div className="tx-sticky-bar">
        <div className="tx-search-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <TextInput
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="İşyeri veya açıklama ara…"
              aria-label="İşlem ara"
              name="transaction-search"
              autoComplete="off"
              className="pl-10"
            />
          </div>
          {onAdd && (
            <Button variant="primary" onClick={onAdd} size="sm">
              <Plus size={16} aria-hidden="true" /> Ekle
            </Button>
          )}
        </div>

        <div className="tx-kind-bar">
          <div className="tx-kind-tabs" role="group" aria-label="İşlem türü filtresi">
            {(
              [
                ['all', 'Tümü'],
                ['expense', 'Gider'],
                ['income', 'Gelir'],
                ['refund', 'İade'],
                ['installment', 'Taksitli'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={kindFilter === value}
                className={clsx('tx-kind-tab', kindFilter === value && 'is-active')}
                onClick={() => {
                  hapticTap()
                  setKindFilter(value)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="tx-result-meta" aria-live="polite">
            <span className="num">{count(rows.length)} işlem</span>
            <span aria-hidden="true">·</span>
            <span>
              Net{' '}
              <strong className="num text-ink">
                {privateMode ? '••••' : <MoneyValue value={total} duration={0} />}
              </strong>
            </span>
          </p>
        </div>

        {presentCategories.length > 1 && (
          <div className="tx-cat-strip" role="group" aria-label="Kategori filtresi">
            <button
              type="button"
              aria-pressed={categoryFilter === 'all'}
              className={clsx('tx-cat-pill', categoryFilter === 'all' && 'is-active')}
              onClick={() => {
                hapticTap()
                setCategoryFilter('all')
              }}
            >
              Tümü
            </button>
            {presentCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={categoryFilter === cat.id}
                className={clsx('tx-cat-pill', categoryFilter === cat.id && 'is-active')}
                onClick={() => {
                  hapticTap()
                  setCategoryFilter((prev) => (prev === cat.id ? 'all' : cat.id))
                }}
              >
                <span className="tx-cat-pill__icon" style={{ color: cat.color }}>
                  <CategoryIcon category={cat.id} size={14} />
                </span>
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty
          compact
          title="İşlem bulunamadı"
          description={
            query || kindFilter !== 'all' || categoryFilter !== 'all'
              ? 'Filtreleri temizleyip başka bir sözcükle ara.'
              : 'Başka bir ay seçebilir veya işlem ekleyebilirsin.'
          }
          action={
            query || kindFilter !== 'all' || categoryFilter !== 'all' ? (
              <Button
                size="sm"
                onClick={() => {
                  hapticTap()
                  setQuery('')
                  setKindFilter('all')
                  setCategoryFilter('all')
                }}
              >
                Filtreleri temizle
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="tx-ledger" aria-label="Gün gruplu işlem listesi">
          {dayGroups.map((group) => (
            <section key={group.day} className="tx-day-group" aria-label={fullDayLabel(group.day)}>
              <header className="tx-day-group__head">
                <h2 className="tx-day-group__date">{fullDayLabel(group.day)}</h2>
                <span className="tx-day-group__sum num">
                  {privateMode
                    ? '••••'
                    : group.netSpend > 0
                      ? `−${money2(group.netSpend)}`
                      : group.income > 0
                        ? `+${money2(group.income)}`
                        : group.netSpend < 0
                          ? `+${money2(Math.abs(group.netSpend))}`
                          : ''}
                </span>
              </header>
              <ul className="tx-day-group__list">
                {group.rows.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    hideAmount={privateMode}
                    hideDate
                    open={expanded === tx.id}
                    onToggle={() => {
                      hapticTap()
                      setExpanded((prev) => (prev === tx.id ? null : tx.id))
                    }}
                    onDone={() => setExpanded(null)}
                  />
                ))}
              </ul>
            </section>
          ))}

          {limit < rows.length && (
            <div className="transaction-list-footer">
              <span className="num">
                {count(visibleRows.length)} / {count(rows.length)} işlem
              </span>
              <Button size="sm" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                +{count(Math.min(PAGE_SIZE, rows.length - limit))} işlem daha
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TransactionRow({
  tx,
  open,
  onToggle,
  onDone,
  hideAmount,
  hideDate = false,
}: {
  tx: Transaction
  open: boolean
  onToggle: () => void
  onDone: () => void
  hideAmount: boolean
  hideDate?: boolean
}) {
  const { dispatch } = useStoreDispatch()
  const { ensureHistory, historyReady } = usePeriodStore()
  const { syncNow } = useAuthSync()
  const [onlyThis, setOnlyThis] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const remove = useTransactionDelete()

  const assign = async (category: CategoryId) => {
    setError(false)
    setSaving(true)
    try {
      if (!onlyThis && !historyReady) {
        syncNow()
        await ensureHistory()
      }
      hapticTap()
      dispatch({ type: 'setCategory', transactionIds: [tx.id], category, learn: !onlyThis })
      onDone()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="border-b border-line last:border-b-0">
      <TransactionItem
        transaction={tx}
        hideAmount={hideAmount}
        hideDate={hideDate}
        onOpen={onToggle}
        expanded={open}
        onDelete={() => {
          remove(tx)
          onDone()
        }}
      />

      {open && (
        <div className="mb-3 rounded-[var(--radius)] border border-line bg-sunken p-3.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {SORTED_CATEGORIES.map((def) => (
              <button
                key={def.id}
                type="button"
                disabled={saving}
                onClick={() => void assign(def.id)}
                className={clsx(
                  'flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left text-label font-medium transition-[background-color,border-color,color] duration-150 sm:px-3',
                  def.id === tx.category
                    ? 'border-accent-border bg-accent-soft text-accent-text'
                    : 'border-line bg-raised text-ink hover:border-line-strong hover:bg-hover',
                )}
              >
                <span className="shrink-0" style={{ color: def.color }}>
                  <CategoryIcon category={def.id} size={14} />
                </span>
                <span className="min-w-0 break-words">{def.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-label font-medium text-muted">
              <input
                type="checkbox"
                disabled={saving}
                checked={onlyThis}
                onChange={(e) => setOnlyThis(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Sadece bu işlem
            </label>
          </div>

          {!onlyThis && (
            <p className="mt-1.5 text-label text-faint">
              <Badge dot={categoryColor(tx.category)}>{tx.merchant}</Badge> işyerinin tüm işlemleri
              güncellenir.
            </p>
          )}
          {saving && (
            <p role="status" className="mt-2 text-label text-muted">
              İşlemler kontrol ediliyor…
            </p>
          )}
          {error && (
            <p role="alert" className="mt-2 text-label text-negative">
              İşlem geçmişi yüklenemedi. Bağlantını kontrol edip tekrar dene.
            </p>
          )}
        </div>
      )}
    </li>
  )
}
