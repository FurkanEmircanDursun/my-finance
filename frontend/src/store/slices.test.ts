import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { analyze } from '../analytics/engine'
import type { Transaction } from '../domain/types'
import { initialSyncState, type SyncStatus } from '../sync/status'
import { initialState } from './state'
import {
  StoreActivityBoundary,
  StoreSliceProviders,
  resolveBoundarySlices,
  shouldSkipInactiveRender,
  useAuthSync,
  useDerivedAnalytics,
  useFinancialData,
  usePeriodStore,
  useStore,
  useStoreDispatch,
  type StoreSlices,
} from './slices'

function makeSlices(transactions: Transaction[] = [], syncStatus: SyncStatus = 'synced'): StoreSlices {
  const dispatch = vi.fn()
  const state = { ...initialState, hydrated: true, transactions }
  const getCurrentState = () => state
  const analysis = analyze(transactions, state.profile)
  return {
    dispatchApi: { dispatch, getCurrentState },
    authSync: {
      cloudAvailable: true,
      authUser: null,
      authReady: true,
      authError: null,
      retryAuth: vi.fn(),
      refreshAuthUser: vi.fn(),
      sync: { ...initialSyncState, status: syncStatus },
      syncNow: vi.fn(),
      legacyMigration: null,
      migrateLegacy: vi.fn(),
      eraseCloud: vi.fn(),
      logout: vi.fn(),
      logoutForRelease: vi.fn(),
      sessionBusy: false,
      sessionError: null,
      dataEpoch: 1,
    },
    period: {
      filters: state.filters,
      loadedPeriods: new Set(['2026-11']),
      historyReady: true,
      requestPeriod: vi.fn(),
      ensureHistory: vi.fn(),
    },
    financial: {
      version: state.version,
      hydrated: state.hydrated,
      transactions: state.transactions,
      statements: state.statements,
      rules: state.rules,
      profile: state.profile,
      settings: state.settings,
      notices: state.notices,
      lastImport: state.lastImport,
      dispatch,
      getCurrentState,
    },
    derived: {
      visible: transactions,
      analysis,
      overall: analysis,
    },
  }
}

const sampleTx: Transaction = {
  id: 'tx-1',
  date: '2026-11-10',
  description: 'Market',
  merchant: 'market',
  amount: 45000,
  category: 'market',
  categoryLocked: false,
  bank: 'Nakit',
  accountLabel: 'Nakit',
  installment: null,
  kind: 'expense',
  source: 'manual',
}

describe('store slices and hidden tab isolation', () => {
  it('exposes independent slice hooks and reconstructs full legacy useStore() state losslessly', () => {
    const slices = makeSlices([sampleTx], 'synced')
    let capturedStore: ReturnType<typeof useStore> | null = null
    let capturedAuth: ReturnType<typeof useAuthSync> | null = null
    let capturedPeriod: ReturnType<typeof usePeriodStore> | null = null
    let capturedFinancial: ReturnType<typeof useFinancialData> | null = null
    let capturedDerived: ReturnType<typeof useDerivedAnalytics> | null = null
    let capturedDispatch: ReturnType<typeof useStoreDispatch> | null = null

    function Inspector() {
      capturedStore = useStore()
      capturedAuth = useAuthSync()
      capturedPeriod = usePeriodStore()
      capturedFinancial = useFinancialData()
      capturedDerived = useDerivedAnalytics()
      capturedDispatch = useStoreDispatch()
      return null
    }

    renderToStaticMarkup(
      createElement(StoreSliceProviders, { slices, children: createElement(Inspector) }),
    )

    expect(capturedAuth).toBe(slices.authSync)
    expect(capturedPeriod).toBe(slices.period)
    expect(capturedFinancial).toBe(slices.financial)
    expect(capturedDerived).toBe(slices.derived)
    expect(capturedDispatch).toBe(slices.dispatchApi)
    expect(capturedStore!.state.version).toBe(initialState.version)
    expect(capturedStore!.state.lastImport).toEqual([])
    expect(capturedStore!.state.transactions).toEqual([sampleTx])
    expect(capturedStore!.state.filters).toBe(slices.period.filters)
    expect(capturedStore!.visible).toEqual([sampleTx])
    expect(capturedStore!.sync.status).toBe('synced')
  })

  it('throws clear errors when slice hooks are called outside AppStoreProvider', () => {
    const BadAuth = () => { useAuthSync(); return null }
    const BadPeriod = () => { usePeriodStore(); return null }
    const BadFinancial = () => { useFinancialData(); return null }
    const BadDerived = () => { useDerivedAnalytics(); return null }
    const BadDispatch = () => { useStoreDispatch(); return null }

    expect(() => renderToStaticMarkup(createElement(BadAuth))).toThrow('AppStoreProvider')
    expect(() => renderToStaticMarkup(createElement(BadPeriod))).toThrow('AppStoreProvider')
    expect(() => renderToStaticMarkup(createElement(BadFinancial))).toThrow('AppStoreProvider')
    expect(() => renderToStaticMarkup(createElement(BadDerived))).toThrow('AppStoreProvider')
    expect(() => renderToStaticMarkup(createElement(BadDispatch))).toThrow('AppStoreProvider')
  })

  it('freezes all slice references for hidden tabs and restores live slices immediately upon reactivation', () => {
    const initialSlices = makeSlices([], 'synced')
    const afterTxAdded = makeSlices([sampleTx], 'syncing')

    // Hidden tab keeps the exact previous slice references so zero context updates propagate.
    const frozen = resolveBoundarySlices(false, afterTxAdded, initialSlices)
    expect(frozen).toBe(initialSlices)
    expect(frozen.financial.transactions).toEqual([])
    expect(shouldSkipInactiveRender({ active: true, children: null }, { active: false, children: null })).toBe(true)
    expect(shouldSkipInactiveRender({ active: false, children: null }, { active: false, children: null })).toBe(true)

    // Activating the tab immediately thaws and delivers the new transaction snapshot.
    const thawed = resolveBoundarySlices(true, afterTxAdded, frozen)
    expect(thawed).toBe(afterTxAdded)
    expect(thawed.financial.transactions).toEqual([sampleTx])
    expect(shouldSkipInactiveRender({ active: false, children: null }, { active: true, children: null })).toBe(false)
  })

  it('renders children through StoreActivityBoundary with active slice values', () => {
    const slices = makeSlices([sampleTx])
    function TabContent() {
      const { transactions } = useFinancialData()
      return createElement('span', null, `tx:${transactions.length}`)
    }
    const html = renderToStaticMarkup(
      createElement(StoreSliceProviders, {
        slices,
        children: createElement(StoreActivityBoundary, {
          active: true,
          children: createElement(TabContent),
        }),
      }),
    )
    expect(html).toBe('<span>tx:1</span>')
  })
})
