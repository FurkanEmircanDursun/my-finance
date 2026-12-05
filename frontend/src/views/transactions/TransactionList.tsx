import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Empty, TextInput } from '../../ui/primitives'
import { CategoryIcon } from '../../ui/CategoryIcon'
import { HorizontalScrollStrip } from '../../ui/HorizontalScrollStrip'
import { MoneyValue } from '../../ui/MoneyValue'
import { count } from '../../core/money'
import { fold } from '../../core/text'
import { CATEGORIES, SORTED_CATEGORIES, categoryColor, sortCategoriesTr, type CategoryId } from '../../domain/categories'
import { spendAmount, type Transaction } from '../../domain/types'
import { useAuthSync, usePeriodStore, useStoreDispatch } from '../../store/AppStore'
import { TransactionItem } from '../../ui/TransactionItem'
import { useTransactionDelete } from '../../ui/useTransactionDelete'
import { hapticTap } from '../../platform/haptics'

const PAGE_SIZE = 30
type KindFilter = 'all' | 'expense' | 'income' | 'refund' | 'installment'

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
  const listScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setLimit(PAGE_SIZE)
    if (listScrollRef.current) listScrollRef.current.scrollTop = 0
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
    return [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [transactions, query, kindFilter, categoryFilter])

  const total = rows.reduce((sum, tx) => sum + spendAmount(tx), 0)
  const visibleCount = Math.min(limit, rows.length)

  const handleListScroll = () => {
    const el = listScrollRef.current
    if (!el || limit >= rows.length) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) {
      setLimit((prev) => Math.min(rows.length, prev + PAGE_SIZE))
    }
  }

  return (
    <div className="transaction-list">
      <div className="mb-3 flex flex-wrap items-center gap-2">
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
            <Plus size={16} aria-hidden="true" /> İşlem ekle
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
        <p className="transaction-result pb-2 sm:pb-0" aria-live="polite" style={{ paddingBlock: 0 }}>
          {count(rows.length)} işlem · Net harcama{' '}
          <strong className="text-ink">
            {privateMode ? 'gizli' : <MoneyValue value={total} duration={320} />}
          </strong>
        </p>
      </div>

      {presentCategories.length > 1 && (
        <HorizontalScrollStrip
          className="tx-cat-strip-wrap"
          scrollerClassName="tx-cat-strip"
          role="group"
          ariaLabel="Kategori filtresi"
        >
          <button
            type="button"
            aria-pressed={categoryFilter === 'all'}
            className={clsx('tx-cat-pill', categoryFilter === 'all' && 'is-active')}
            onClick={() => {
              hapticTap()
              setCategoryFilter('all')
            }}
          >
            Tüm kategoriler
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
        </HorizontalScrollStrip>
      )}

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
        <>
          <div
            ref={listScrollRef}
            className="transaction-list-scroll"
            onScroll={handleListScroll}
            tabIndex={0}
            aria-label="İşlem listesi"
          >
            <ul className="transaction-list-rows">
              {rows.slice(0, limit).map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  hideAmount={privateMode}
                  open={expanded === tx.id}
                  onToggle={() => {
                    hapticTap()
                    setExpanded((prev) => (prev === tx.id ? null : tx.id))
                  }}
                  onDone={() => setExpanded(null)}
                />
              ))}
            </ul>
          </div>

          {rows.length > PAGE_SIZE && (
            <div className="transaction-list-footer">
              <span className="num">
                {count(visibleCount)} / {count(rows.length)} işlem görüntüleniyor · kaydırarak devam et
              </span>
              {limit < rows.length && (
                <Button size="sm" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                  +{count(Math.min(PAGE_SIZE, rows.length - limit))} işlem daha
                </Button>
              )}
            </div>
          )}
        </>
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
}: {
  tx: Transaction
  open: boolean
  onToggle: () => void
  onDone: () => void
  hideAmount: boolean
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
        onOpen={onToggle}
        expanded={open}
        onDelete={() => {
          remove(tx)
          onDone()
        }}
      />

      {open && (
        <div className="rise-in mb-3 rounded-[var(--radius)] border border-line bg-sunken p-3.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {SORTED_CATEGORIES.map((def) => (
              <button
                key={def.id}
                type="button"
                disabled={saving}
                onClick={() => void assign(def.id)}
                className={clsx(
                  'flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left text-label font-medium transition-all duration-150 sm:px-3',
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
            <p className="mt-2 text-label text-faint">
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
