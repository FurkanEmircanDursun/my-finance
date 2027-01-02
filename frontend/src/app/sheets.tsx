import { useExplore } from './ExploreContext'
import { usePrivacyMode } from './usePrivacy'
import { navigateTo } from './navigation'
import type { PaywallTrigger } from '../billing/types'
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import {
  useAuthSync,
  useDerivedAnalytics,
  useFinancialData,
  usePeriodStore,
} from '../store/AppStore'
import { categoryLabel, type CategoryId } from '../domain/categories'
import { effectiveDate, type TxKind } from '../domain/types'
import type { EntryPrefill } from './EntrySheet'
import { useSharedPdfImport } from '../hooks/useSharedPdfImport'
import { usePendingPdfRetry } from '../hooks/usePendingPdfRetry'
import { Skeleton } from '../ui/primitives'

/**
 * Shared actions open data-entry, import and drill-down screens from any view.
 *
 * Views ask for a destination ("show me this category's rows") instead of
 * carrying their own modal state and their own copy of the list-building logic.
 * That is what lets a category row, a merchant row, a subscription and an
 * insight all lead to the same place without any of them knowing about it.
 *
 * Every sheet is lazily loaded and only mounted once opened so cold start
 * never parses Firebase auth, react-dropzone, or the 10-bank ingest pipeline
 * ahead of first paint.
 */

const ImportSheet = lazy(() =>
  import('./ImportSheet').then((m) => ({ default: m.ImportSheet })),
)
const EntrySheet = lazy(() =>
  import('./EntrySheet').then((m) => ({ default: m.EntrySheet })),
)

const AccountSheet = lazy(() =>
  import('./AccountSheet').then((m) => ({ default: m.AccountSheet })),
)
const RewardsSheet = lazy(() =>
  import('./RewardsSheet').then((m) => ({ default: m.RewardsSheet })),
)
const IncomeSheet = lazy(() =>
  import('./IncomeSheet').then((m) => ({ default: m.IncomeSheet })),
)
const ArchiveSheet = lazy(() =>
  import('./ArchiveSheet').then((m) => ({ default: m.ArchiveSheet })),
)
const BudgetSheet = lazy(() =>
  import('./BudgetSheet').then((m) => ({ default: m.BudgetSheet })),
)
const TransactionsSheet = lazy(() =>
  import('../views/TransactionsSheet').then((m) => ({
    default: m.TransactionsSheet,
  })),
)
const PaywallSheet = lazy(() =>
  import('./PaywallSheet').then((m) => ({ default: m.PaywallSheet })),
)

export interface TransactionQuery {
  category?: CategoryId
  merchant?: string
  day?: string
  title?: string
  /** Read the whole account rather than the selected period. */
  overall?: boolean
  /** Only rows of these kinds, e.g. the refunds and discounts that came off the total. */
  kinds?: TxKind[]
}

interface SheetApi {
  openEntry: (draft?: EntryPrefill | SyntheticEvent) => void
  openIncomeEntry: () => void
  openImport: (cardId?: string, repairStatementId?: string) => void
  openSettings: () => void
  openAccount: () => void
  openIncome: () => void
  openBudgets: () => void
  openCards: () => void
  openCardDetail: (cardId: string) => void
  openArchive: () => void
  /** One statement, line by line, added up the way the bank adds it. */
  openStatement: (statementId: string) => void
  openRewards: () => void
  openTransactions: (query?: TransactionQuery) => void
  openPaywall: (trigger?: PaywallTrigger) => void
}

const SheetContext = createContext<SheetApi | null>(null)

export function useSheets(): SheetApi {
  const value = useContext(SheetContext)
  if (!value) throw new Error('useSheets must be used inside <SheetProvider>')
  return value
}

function SheetPendingFallback() {
  const { sync, syncNow } = useAuthSync()
  if (sync.status === 'offline' || sync.status === 'error') {
    return (
      <button type="button" className="text-button" onClick={syncNow}>
        Bağlantıyı kontrol et ve yeniden dene
      </button>
    )
  }
  return (
    <div className="grid gap-3" role="status" aria-label="Kayıtlar yükleniyor">
      {[0, 1, 2].map((row) => <Skeleton key={row} className="h-14 w-full" />)}
    </div>
  )
}

function TransactionsQueryHost({
  query,
  onClose,
  pending,
  privateMode,
}: {
  query: TransactionQuery
  onClose: () => void
  pending?: ReactNode
  privateMode: boolean
}) {
  const { transactions } = useFinancialData()
  const { visible } = useDerivedAnalytics()
  const source = query.overall ? transactions : visible
  const rows = useMemo(
    () =>
      source.filter(
        (tx) =>
          (!query.category || tx.category === query.category) &&
          (!query.merchant || tx.merchant === query.merchant) &&
          (!query.day || effectiveDate(tx) === query.day) &&
          (!query.kinds || query.kinds.includes(tx.kind)),
      ),
    [source, query],
  )
  const title =
    query.title ??
    (query.category ? categoryLabel(query.category) : 'İşlemler')

  return (
    <TransactionsSheet
      open
      onClose={onClose}
      title={title}
      transactions={rows}
      pending={pending}
      privateMode={privateMode}
    />
  )
}

export function SheetProvider({ children }: { children: ReactNode }) {
  const { stopExplore } = useExplore()
  const { authUser } = useAuthSync()
  const [privateMode] = usePrivacyMode()
  const { filters, historyReady, loadedPeriods, requestPeriod } = usePeriodStore()
  const [importOpen, setImportOpen] = useState(false)
  const [importCardId, setImportCardId] = useState<string | undefined>()
  const [repairStatementId, setRepairStatementId] = useState<string>()
  const [entryOpen, setEntryOpen] = useState<'expense' | 'income' | null>(null)
  const [entryDraft, setEntryDraft] = useState<EntryPrefill | undefined>(undefined)
  const openEntry = useCallback((draft?: EntryPrefill | SyntheticEvent) => {
    stopExplore()
    const cleanDraft =
      draft && typeof draft === 'object' && !('nativeEvent' in draft)
        ? (draft as EntryPrefill)
        : undefined
    setEntryDraft(cleanDraft)
    setEntryOpen(cleanDraft?.kind ?? 'expense')
  }, [stopExplore])
  const openIncomeEntry = useCallback(() => {
    stopExplore()
    setEntryDraft(undefined)
    setEntryOpen('income')
  }, [stopExplore])
  const [accountOpen, setAccountOpen] = useState(false)
  const [incomeOpen, setIncomeOpen] = useState(false)
  const [budgetsOpen, setBudgetsOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [rewardsOpen, setRewardsOpen] = useState(false)
  const [paywallTrigger, setPaywallTrigger] = useState<PaywallTrigger | null>(null)
  const [txQuery, setTxQuery] = useState<TransactionQuery | null>(null)
  const sharedImport = useSharedPdfImport()
  const pendingRetry = usePendingPdfRetry(authUser?.isAnonymous ? undefined : authUser?.uid)
  const sharedReady = !importOpen && !entryOpen && !accountOpen && !incomeOpen && !budgetsOpen && !archiveOpen && !rewardsOpen && !paywallTrigger && !txQuery && !pendingRetry.activeBatch
  const sheetPeriod = incomeOpen || archiveOpen || rewardsOpen || txQuery?.overall
    ? 'all' : txQuery ? filters.month : null
  const sheetReady = !sheetPeriod || historyReady || loadedPeriods.has(sheetPeriod)
  useEffect(() => {
    if (sheetPeriod && !sheetReady) requestPeriod(sheetPeriod)
  }, [sheetPeriod, sheetReady, requestPeriod])

  const openImport = useCallback((cardId?: string, repairId?: string) => {
    stopExplore()
    setImportCardId(cardId)
    setRepairStatementId(repairId)
    setImportOpen(true)
  }, [stopExplore])
  const openSettings = useCallback(() => { stopExplore(); navigateTo('settings') }, [stopExplore])
  const openAccount = useCallback(() => { stopExplore(); setAccountOpen(true) }, [stopExplore])
  const openIncome = useCallback(() => { stopExplore(); setIncomeOpen(true) }, [stopExplore])
  const openBudgets = useCallback(() => { stopExplore(); setBudgetsOpen(true) }, [stopExplore])
  const openCards = useCallback(() => { stopExplore(); navigateTo('cards') }, [stopExplore])
  const openCardDetail = useCallback((cardId: string) => { stopExplore(); navigateTo('card-detail', cardId) }, [stopExplore])
  const openArchive = useCallback(() => { stopExplore(); setArchiveOpen(true) }, [stopExplore])
  const openStatement = useCallback((id: string) => { stopExplore(); navigateTo('statement', id) }, [stopExplore])
  const openRewards = useCallback(() => { stopExplore(); setRewardsOpen(true) }, [stopExplore])
  const openTransactions = useCallback(
    (query?: TransactionQuery) => { stopExplore(); setTxQuery(query ?? {}) },
    [stopExplore],
  )
  const openPaywall = useCallback(
    (trigger: PaywallTrigger = 'settings') => { setPaywallTrigger(trigger) },
    [],
  )

  const api = useMemo<SheetApi>(
    () => ({
      openEntry,
      openIncomeEntry,
      openImport,
      openSettings,
      openAccount,
      openIncome,
      openBudgets,
      openCards,
      openCardDetail,
      openArchive,
      openStatement,
      openRewards,
      openTransactions,
      openPaywall,
    }),
    [
      openEntry,
      openIncomeEntry,
      openImport,
      openSettings,
      openAccount,
      openIncome,
      openBudgets,
      openCards,
      openCardDetail,
      openArchive,
      openStatement,
      openRewards,
      openTransactions,
      openPaywall,
    ],
  )

  const pending = sheetReady ? undefined : <SheetPendingFallback />

  return (
    <SheetContext.Provider value={api}>
      {sharedImport.error && <div role="alert" className="mx-5 mt-4 rounded-lg bg-warning-soft p-4 text-body text-warning"><p>{sharedImport.error}</p><div className="mt-2 flex gap-4"><button type="button" className="text-button" onClick={sharedImport.retry}>Yeniden dene</button><button type="button" className="text-button" onClick={sharedImport.dismissError}>Kapat</button></div></div>}
      {sharedImport.delivery && !sharedReady && <p role="status" className="mx-5 mt-4 text-body text-muted">Paylaşılan PDF hazır. Açık işlemini bitirdiğinde otomatik eklenecek.</p>}
      {pendingRetry.readyCount > 0 && !pendingRetry.activeBatch && (
        <div role="status" className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent-border bg-accent-soft px-4 py-3 text-label text-ink">
          <span>
            Bekleyen {pendingRetry.readyCount} ekstren için okuma desteği güncellendi.
          </span>
          <div className="flex items-center gap-3">
            <button type="button" className="text-button font-semibold" onClick={pendingRetry.startReadyImport}>
              Şimdi otomatik aktar
            </button>
            <button type="button" className="text-button text-muted" onClick={() => { void pendingRetry.dismissReady() }}>
              Kapat
            </button>
          </div>
        </div>
      )}
      {children}

      <Suspense fallback={null}>
        {entryOpen && (
          <EntrySheet
            initialKind={entryOpen}
            initialDraft={entryDraft}
            onClose={() => {
              setEntryOpen(null)
              setEntryDraft(undefined)
            }}
          />
        )}
        {importOpen && (
          <ImportSheet
            open
            onClose={() => setImportOpen(false)}
            initialCardId={importCardId}
            repairStatementId={repairStatementId}
            privateMode={privateMode}
          />
        )}
        {sharedImport.delivery && sharedReady && (
          <ImportSheet
            key={sharedImport.delivery.id}
            open
            onClose={sharedImport.finish}
            sharedFiles={sharedImport.delivery.files}
            privateMode={privateMode}
          />
        )}
        {pendingRetry.activeBatch && (
          <ImportSheet
            key={`pending-${pendingRetry.activeBatch.ids.join('-')}`}
            open
            onClose={() => { void pendingRetry.finishBatch() }}
            sharedFiles={pendingRetry.activeBatch.files}
            privateMode={privateMode}
          />
        )}
        {accountOpen && (
          <AccountSheet open onClose={() => setAccountOpen(false)} />
        )}
        {incomeOpen && (
          <IncomeSheet open onClose={() => setIncomeOpen(false)} pending={pending} privateMode={privateMode} />
        )}
        {budgetsOpen && (
          <BudgetSheet open onClose={() => setBudgetsOpen(false)} />
        )}
        {archiveOpen && (
          <ArchiveSheet
            open
            onClose={() => setArchiveOpen(false)}
            pending={pending}
            privateMode={privateMode}
            onShowPeriod={() => {
              setArchiveOpen(false)
              navigateTo('overview')
            }}
          />
        )}
        {rewardsOpen && (
          <RewardsSheet open onClose={() => setRewardsOpen(false)} pending={pending} privateMode={privateMode} />
        )}
        {paywallTrigger !== null && (
          <PaywallSheet open trigger={paywallTrigger} privateMode={privateMode} onClose={() => setPaywallTrigger(null)} />
        )}
        {txQuery !== null && (
          <TransactionsQueryHost
            query={txQuery}
            onClose={() => setTxQuery(null)}
            pending={pending}
            privateMode={privateMode}
          />
        )}
      </Suspense>
    </SheetContext.Provider>
  )
}
