import { createContext, memo, useContext, useMemo, useRef, type ReactNode } from 'react'
import type { Action, AppState } from './state'
import type { AuthUser } from '../firebase/auth'
import type { SyncState } from '../sync/status'
import type { Analysis } from '../analytics/types'
import type { Transaction } from '../domain/types'

export interface StoreDispatchValue {
  dispatch: (action: Action) => void
  getCurrentState: () => AppState
}

export interface AuthSyncValue {
  cloudAvailable: boolean
  authUser: AuthUser | null
  authReady: boolean
  authError: string | null
  retryAuth: () => void
  refreshAuthUser: () => void
  sync: SyncState
  syncNow: () => void
  legacyMigration: { pinRequired: boolean } | null
  migrateLegacy: (choice: 'import' | 'later', pin?: string) => Promise<void>
  eraseCloud: (options: { deleteAccount: boolean; nativeIdToken?: string }) => Promise<void>
  logout: () => Promise<void>
  logoutForRelease: (expectedUid: string) => Promise<void>
  sessionBusy: boolean
  sessionError: string | null
  dataEpoch: number
}

export interface PeriodStoreValue {
  filters: AppState['filters']
  loadedPeriods: ReadonlySet<string>
  historyReady: boolean
  requestPeriod: (period: string) => void
  ensureHistory: () => Promise<AppState>
}

export interface FinancialDataValue {
  version: AppState['version']
  hydrated: boolean
  transactions: AppState['transactions']
  statements: AppState['statements']
  rules: AppState['rules']
  profile: AppState['profile']
  settings: AppState['settings']
  notices: AppState['notices']
  lastImport: AppState['lastImport']
  dispatch: (action: Action) => void
  getCurrentState: () => AppState
}

export interface DerivedAnalyticsValue {
  visible: Transaction[]
  analysis: Analysis
  overall: Analysis
}

export interface StoreValue extends AuthSyncValue, PeriodStoreValue, DerivedAnalyticsValue, StoreDispatchValue {
  state: AppState
}

export const StoreDispatchContext = createContext<StoreDispatchValue | null>(null)
export const AuthSyncContext = createContext<AuthSyncValue | null>(null)
export const PeriodStoreContext = createContext<PeriodStoreValue | null>(null)
export const FinancialDataContext = createContext<FinancialDataValue | null>(null)
export const DerivedAnalyticsContext = createContext<DerivedAnalyticsValue | null>(null)

export interface StoreSlices {
  dispatchApi: StoreDispatchValue
  authSync: AuthSyncValue
  period: PeriodStoreValue
  financial: FinancialDataValue
  derived: DerivedAnalyticsValue
}

export function StoreSliceProviders({ slices, children }: { slices: StoreSlices; children: ReactNode }) {
  return (
    <StoreDispatchContext.Provider value={slices.dispatchApi}>
      <AuthSyncContext.Provider value={slices.authSync}>
        <PeriodStoreContext.Provider value={slices.period}>
          <FinancialDataContext.Provider value={slices.financial}>
            <DerivedAnalyticsContext.Provider value={slices.derived}>
              {children}
            </DerivedAnalyticsContext.Provider>
          </FinancialDataContext.Provider>
        </PeriodStoreContext.Provider>
      </AuthSyncContext.Provider>
    </StoreDispatchContext.Provider>
  )
}

export function useStoreDispatch(): StoreDispatchValue {
  const value = useContext(StoreDispatchContext)
  if (!value) throw new Error('useStoreDispatch must be used inside <AppStoreProvider>')
  return value
}

export function useAuthSync(): AuthSyncValue {
  const value = useContext(AuthSyncContext)
  if (!value) throw new Error('useAuthSync must be used inside <AppStoreProvider>')
  return value
}

export function usePeriodStore(): PeriodStoreValue {
  const value = useContext(PeriodStoreContext)
  if (!value) throw new Error('usePeriodStore must be used inside <AppStoreProvider>')
  return value
}

export function useFinancialData(): FinancialDataValue {
  const value = useContext(FinancialDataContext)
  if (!value) throw new Error('useFinancialData must be used inside <AppStoreProvider>')
  return value
}

export function useDerivedAnalytics(): DerivedAnalyticsValue {
  const value = useContext(DerivedAnalyticsContext)
  if (!value) throw new Error('useDerivedAnalytics must be used inside <AppStoreProvider>')
  return value
}

/**
 * Backward-compatible facade over the four isolated store slices.
 * Prefer the targeted slice hooks in hot shell/chrome/view code to minimize re-renders.
 */
export function useStore(): StoreValue {
  const authSync = useAuthSync()
  const period = usePeriodStore()
  const financial = useFinancialData()
  const derived = useDerivedAnalytics()

  const state = useMemo<AppState>(
    () => ({
      version: financial.version,
      hydrated: financial.hydrated,
      transactions: financial.transactions,
      statements: financial.statements,
      rules: financial.rules,
      profile: financial.profile,
      settings: financial.settings,
      filters: period.filters,
      notices: financial.notices,
      lastImport: financial.lastImport,
    }),
    [financial, period.filters],
  )

  return useMemo<StoreValue>(
    () => ({
      state,
      getCurrentState: financial.getCurrentState,
      dispatch: financial.dispatch,
      visible: derived.visible,
      analysis: derived.analysis,
      overall: derived.overall,
      ...authSync,
      filters: period.filters,
      loadedPeriods: period.loadedPeriods,
      historyReady: period.historyReady,
      requestPeriod: period.requestPeriod,
      ensureHistory: period.ensureHistory,
    }),
    [state, financial, derived, authSync, period],
  )
}

export function resolveBoundarySlices(
  active: boolean,
  live: StoreSlices,
  previous: StoreSlices,
): StoreSlices {
  return active ? live : previous
}

export function shouldSkipInactiveRender(
  _prev: { active: boolean; children: ReactNode },
  next: { active: boolean; children: ReactNode },
): boolean {
  return !next.active
}

const FrozenBoundaryChild = memo(
  function FrozenBoundaryChild({ children }: { active: boolean; children: ReactNode }) {
    return <>{children}</>
  },
  shouldSkipInactiveRender,
)

/**
 * Isolates hidden tab frames from live store updates: while `active` is false,
 * both context values and child renders remain frozen on the last active snapshot
 * so adding transactions or changing filters does not re-render off-screen tabs.
 */
export function StoreActivityBoundary({
  active,
  children,
}: {
  active: boolean
  children: ReactNode
}) {
  const dispatchApi = useStoreDispatch()
  const authSync = useAuthSync()
  const period = usePeriodStore()
  const financial = useFinancialData()
  const derived = useDerivedAnalytics()

  const live: StoreSlices = { dispatchApi, authSync, period, financial, derived }
  const snapshotRef = useRef<StoreSlices>(live)
  snapshotRef.current = resolveBoundarySlices(active, live, snapshotRef.current)

  return (
    <StoreSliceProviders slices={snapshotRef.current}>
      <FrozenBoundaryChild active={active}>{children}</FrozenBoundaryChild>
    </StoreSliceProviders>
  )
}
