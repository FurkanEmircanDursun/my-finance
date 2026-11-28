import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ArrowLeft, Info, X } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useTheme } from './useTheme'
import { useNativeTheme } from './useNativeTheme'
import { usePrivacy } from './usePrivacy'
import {
  hideSplashScreen,
  initNativeShell,
  onAppBackground,
  setRouteBackFallback,
} from '../platform/native'
import { hapticTap } from '../platform/haptics'
import { LockScreen } from './LockScreen'
import { BudgetPlayground, Onboarding } from './Onboarding'
import { SplashScreen } from './SplashScreen'
import { WorkspaceRail, WorkspaceToolbar, BottomNav } from './WorkspaceChrome'
import { SheetProvider, useSheets } from './sheets'
import { FeedbackProvider } from '../ui/Feedback'
import { useCloudServices } from './useCloudServices'
import { ANALYTICS_UPDATED, trackScreen } from '../platform/analytics'
import {
  clearNavigationFocus, forgetNavigationFocus, getNavigationSnapshot, goBack, isPrimaryView, navigateTo,
  restoredNavigationFocus, routeFallback, useNavigationEntry, type AppRoute, type ViewId,
} from './navigation'
import {
  ResponsiveFlowHost, ResponsiveFlowProvider, useHasMobileFlow, useMobileWorkspace,
} from './ResponsiveFlowHost'
import { ScopeButton } from './ScopeButton'
import { ExploreProvider, useExplore } from './ExploreContext'
import { UpdateGate } from './UpdateGate'
import { initializeDiagnostics, recordDiagnostic } from '../platform/diagnostics'
import { Button, Field, Skeleton, TextInput } from '../ui/primitives'
import { CockpitSkeleton } from '../ui/motion'
import { useReminderSync } from './useReminderSync'
import { consumePendingReminder, REMINDER_OPEN } from '../platform/reminders'
import { Brand } from '../ui/Brand'
import { firebaseErrorMessage } from '../firebase/errors'
import { ReleaseEntryGate } from './ReleaseEntryGate'
import { ReleaseTour } from './ReleaseTour'
import { AccountLegalGate } from './AccountLegalGate'
import { PrivacyPolicyLink } from './legalLinks'
import './workspace-shell.css'

const OverviewView = lazy(() =>
  import('../views/OverviewView').then((m) => ({ default: m.OverviewView })),
)
const MonthAnalysisView = lazy(() =>
  import('../views/OverviewView').then((m) => ({ default: m.MonthAnalysisView })),
)
const SpendingView = lazy(() =>
  import('../views/SpendingView').then((m) => ({ default: m.SpendingView })),
)
const FutureView = lazy(() =>
  import('../views/FutureView').then((m) => ({ default: m.FutureView })),
)
const CardsView = lazy(() => import('../views/CardsView').then((m) => ({ default: m.CardsView })))
const CardDetailView = lazy(() => import('../views/CardDetailView').then((m) => ({ default: m.CardDetailView })))
const AssetsView = lazy(() => import('../views/AssetsView').then((m) => ({ default: m.AssetsView })))
const AnalysisView = lazy(() => import('../views/AnalysisView').then((m) => ({ default: m.AnalysisView })))
const TransactionsView = lazy(() => import('../views/TransactionsSheet').then((m) => ({ default: m.TransactionsView })))
const StatementView = lazy(() => import('../views/StatementView').then((m) => ({ default: m.StatementView })))
const SettingsPage = lazy(() => import('./SettingsSheet').then((m) => ({ default: m.SettingsPage })))
const AccountSignInForm = lazy(() => import('./AccountSheet').then((m) => ({ default: m.AccountSignInForm })))
const AccountSheet = lazy(() => import('./AccountSheet').then((m) => ({ default: m.AccountSheet })))

export default function App() {
  const { state, authReady, authUser, sessionBusy, dataEpoch } = useStore()
  const [deletionRequested, setDeletionRequested] = useState(() =>
    new URLSearchParams(window.location.search).has('delete-account'),
  )
  const dismissDeletionRequest = useCallback(() => {
    const url = new URL(window.location.href)
    url.searchParams.delete('delete-account')
    window.history.replaceState(window.history.state, '', url)
    setDeletionRequested(false)
  }, [])

  useTheme(state.settings.theme)
  useNativeTheme(state.settings.theme)
  useReminderSync()
  useCloudServices()
  useEffect(() => initializeDiagnostics(), [])

  useEffect(() => {
    let active = true
    let cleanup: (() => void) | undefined
    initNativeShell().then((fn) => {
      if (active) cleanup = fn
      else fn()
    })
    return () => {
      active = false
      cleanup?.()
    }
  }, [])

  useEffect(() => {
    if (authReady) void hideSplashScreen()
  }, [authReady])

  return (
    <>
      <SplashScreen ready={authReady} />
      <UpdateGate>
        <ReleaseEntryGate deletionRequested={deletionRequested}>
          {!authReady || !authUser || !state.hydrated || sessionBusy ? (
            <WorkspaceAccess key={dataEpoch} onCancelDeletion={deletionRequested ? dismissDeletionRequest : undefined} />
          ) : (
            <Locked key={dataEpoch}>
              {deletionRequested ? (
                <main className="workspace-access">
                  <section className="workspace-access__panel">
                    <Brand size={40} />
                    <h1>Hesap silme</h1>
                    <Button onClick={dismissDeletionRequest}>Mizan’a dön</Button>
                  </section>
                  <FeedbackProvider>
                    <Suspense fallback={<p role="status">Hesap işlemleri yükleniyor…</p>}>
                      <AccountSheet open startDeletion onClose={dismissDeletionRequest} />
                    </Suspense>
                  </FeedbackProvider>
                </main>
              ) : (
              <ExploreProvider key={dataEpoch}>
                <FeedbackProvider>
                  <ResponsiveFlowProvider>
                    <SheetProvider>
                      <AccountLegalGate>
                        <Introduced>
                          <Shell />
                        </Introduced>
                      </AccountLegalGate>
                    </SheetProvider>
                  </ResponsiveFlowProvider>
                </FeedbackProvider>
              </ExploreProvider>
              )}
            </Locked>
          )}
        </ReleaseEntryGate>
      </UpdateGate>
    </>
  )
}

function WorkspaceAccess({ onCancelDeletion }: { onCancelDeletion?: () => void }) {
  const {
    authReady,
    authUser,
    authError,
    retryAuth,
    cloudAvailable,
    sync,
    syncNow,
    logout,
    legacyMigration,
    migrateLegacy,
    sessionBusy,
    sessionError,
  } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [demoPreview, setDemoPreview] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const retry = sync.status === 'offline' || sync.status === 'error' || !!sessionError

  useEffect(() => {
    if (authReady && !sessionBusy && !authUser && !demoPreview) {
      heading.current?.focus({ preventScroll: true })
    }
  }, [authReady, sessionBusy, authUser, demoPreview])

  async function run(operation: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await operation()
    } catch (failure) {
      setError(firebaseErrorMessage(failure, 'session'))
    } finally {
      setBusy(false)
    }
  }

  if (demoPreview && !authUser && authReady && !sessionBusy) {
    return (
      <main className="workspace-access">
        <section className="workspace-access__panel workspace-access__panel--demo" aria-label="Örnek bütçe önizlemesi">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Brand size={34} subtitle="Hesapsız örnek önizleme" />
            <Button size="sm" variant="primary" onClick={() => setDemoPreview(false)}>
              Giriş yap ve başla
            </Button>
          </div>
          <p className="rounded-[var(--radius)] border border-accent-border bg-accent-soft px-3.5 py-2.5 text-label text-accent-text">
            Mizan bütçesini hesap açmadan deneyebilirsin. Bu değerler örnektir ve kayıtlarına eklenmez.
          </p>
          <BudgetPlayground />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-label text-faint">
              Bilgilendirme amaçlıdır. Yatırım, hukuki veya mali tavsiye değildir.
            </p>
            <Button variant="primary" onClick={() => setDemoPreview(false)}>
              Kendi bütçeni oluştur
            </Button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="workspace-access">
      <section className="workspace-access__panel">
        <Brand size={40} subtitle="Ayın dengesi, senin elinde" animated />
        <h1 ref={heading} tabIndex={-1}>
          {authUser ? 'Hesabın hazırlanıyor' : onCancelDeletion ? 'Hesap silmek için giriş yap' : 'Mizan’a giriş yap'}
        </h1>
        {(error || sessionError || authError) && (
          <p role="alert" className="rounded-[var(--radius)] bg-negative-soft px-3.5 py-2.5 text-label font-medium text-negative">
            {error || sessionError || authError}
          </p>
        )}
        {sessionBusy || !authReady ? (
          <div className="space-y-3" role="status">
            <p className="text-body text-muted">Oturum kontrol ediliyor…</p>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-3/4" />
          </div>
        ) : !cloudAvailable ? (
          <p role="alert" className="text-body text-muted">
            Bu dağıtımda Firebase bağlantısı yapılandırılmamış.
          </p>
        ) : !authUser ? (
          <>
            {authError && <Button onClick={retryAuth}>Bağlantıyı yeniden dene</Button>}
            <Suspense fallback={<Skeleton className="h-28 w-full" />}>
              <AccountSignInForm upgrading={false} />
              {onCancelDeletion ? (
                <Button variant="ghost" onClick={onCancelDeletion}>Mizan’a dön</Button>
              ) : (
                <Button variant="ghost" className="w-full" onClick={() => setDemoPreview(true)}>
                  Giriş yapmadan örnek bütçeyi incele
                </Button>
              )}
              <PrivacyPolicyLink />
            </Suspense>
          </>
        ) : legacyMigration ? (
          <>
            <p className="text-body text-muted">
              Bu cihazda eski Mizan kayıtları var. Bunları açık hesabına aktarabilir veya daha sonra aktarabilirsin.
            </p>
            {legacyMigration.pinRequired && (
              <Field label="Eski uygulama PIN’i">
                <TextInput
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={pin}
                  onChange={(event) => setPin(event.target.value)}
                />
              </Field>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                disabled={busy || (legacyMigration.pinRequired && pin.length !== 4)}
                onClick={() => void run(() => migrateLegacy('import', pin))}
              >
                Bu hesaba aktar
              </Button>
              <Button disabled={busy} onClick={() => void run(() => migrateLegacy('later'))}>
                Daha sonra
              </Button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <p role={retry ? 'alert' : 'status'} className="text-body text-muted">
              {sync.error ||
                (sync.status === 'offline'
                  ? 'Hesabını açmak için internet bağlantısı gerekiyor.'
                  : 'Hesabındaki kayıtlar güvenli biçimde yükleniyor…')}
            </p>
            {!retry && <Skeleton className="h-2 w-full rounded-full" />}
            {retry && <Button onClick={syncNow}>Yeniden dene</Button>}
          </div>
        )}
        {!sessionBusy && authUser && (
          <Button variant="ghost" disabled={busy} onClick={() => void run(logout)}>
            Çıkış yap
          </Button>
        )}
      </section>
    </main>
  )
}

function Introduced({ children }: { children: React.ReactNode }) {
  const { state, dispatch } = useStore()
  if (state.settings.onboardingSeen) return <>{children}</>

  return (
    <Onboarding
      onDone={() =>
        dispatch({ type: 'setSettings', settings: { onboardingSeen: true } })
      }
    />
  )
}

function Locked({ children }: { children: React.ReactNode }) {
  const { state, logout, sessionError } = useStore()
  const pinSet = Boolean(state.settings.lockPinHash && state.settings.lockPinSalt)
  const [unlocked, setUnlocked] = useState(!pinSet)

  useEffect(() => {
    if (!pinSet) return
    let cleanup: (() => void) | undefined
    onAppBackground(() => setUnlocked(false)).then((fn) => {
      cleanup = fn
    })
    return () => cleanup?.()
  }, [pinSet])

  if (!pinSet || unlocked) return <>{children}</>

  return (
    <LockScreen
      hash={state.settings.lockPinHash!}
      salt={state.settings.lockPinSalt!}
      onUnlock={() => setUnlocked(true)}
      resetError={sessionError}
      onForgotPin={logout}
    />
  )
}

interface WorkspaceFrame {
  key: string
  route: AppRoute
  animateOnMount?: boolean
  historyIndex?: number
}

const stackTitles: Partial<Record<ViewId, string>> = {
  'overview-detail': 'Ay Analizi',
  'card-detail': 'Kart detayı',
  statement: 'Ekstre detayı',
  spending: 'Harcama',
  assets: 'Varlıklar',
  settings: 'Ayarlar',
}

function routePeriod(route: AppRoute, month: string) {
  switch (route.view) {
    case 'assets':
    case 'settings': return null
    case 'overview':
    case 'overview-detail':
    case 'transactions': return month
    case 'statement': return route.statementId ? `statement:${route.statementId}` : 'all'
    default: return 'all'
  }
}

function Shell() {
  const { stopExplore } = useExplore()
  const { state, dispatch, authUser, requestPeriod, historyReady, loadedPeriods } = useStore()
  const { openImport, openCards, openCardDetail } = useSheets()
  const entry = useNavigationEntry()
  const route = entry.route
  const view = route.view
  const mobile = useMobileWorkspace()
  const mobileFlow = useHasMobileFlow()
  const routeDetail = !isPrimaryView(view)
  const primaryCovered = mobile && (routeDetail || mobileFlow)
  const [privateMode, togglePrivate] = usePrivacy()
  const [showTour, setShowTour] = useState(false)
  const tourOrigin = useRef<{ element: HTMLElement; scrollTop: number } | null>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const frames = useRef(new Map<string, WorkspaceFrame>())
  const desktopScroll = useRef(new Map<string, number>())
  const lastEntry = useRef(entry)
  const desktopActiveKey = useRef(entry.screenKey)

  if (entry.index < lastEntry.current.index) {
    for (const [key, frame] of frames.current) {
      if (frame.historyIndex === undefined || frame.historyIndex <= entry.index) continue
      frames.current.delete(key)
      desktopScroll.current.delete(key)
      forgetNavigationFocus(key)
    }
  }
  if (!frames.current.has(entry.root)) {
    frames.current.set(entry.root, { key: entry.root, route: { view: entry.root } })
  }
  if (!frames.current.has(entry.screenKey)) {
    frames.current.set(entry.screenKey, {
      key: entry.screenKey,
      route,
      animateOnMount: entry.index > lastEntry.current.index,
      historyIndex: entry.index,
    })
  }

  const period = routePeriod(route, state.filters.month)
  useEffect(() => {
    if (period && !historyReady && !loadedPeriods.has(period)) requestPeriod(period)
  }, [period, historyReady, loadedPeriods, requestPeriod])

  const openTour = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      tourOrigin.current = { element: document.activeElement, scrollTop: window.scrollY }
    }
    setShowTour(true)
  }, [])
  const closeTour = useCallback(() => setShowTour(false), [])

  const setView = useCallback((next: ViewId) => {
    if (next !== 'overview' && next !== 'overview-detail') stopExplore()
    if (next !== getNavigationSnapshot().route.view) hapticTap()
    navigateTo(next)
  }, [stopExplore])

  useEffect(() => {
    const screen =
      view === 'future' ? 'plan'
        : view === 'card-detail' || view === 'statement' ? 'cards'
        : view === 'transactions' ? 'spending'
        : view === 'overview-detail' ? 'analysis'
        : view
    const report = () => trackScreen(screen)
    report()
    window.addEventListener(ANALYTICS_UPDATED, report)
    return () => window.removeEventListener(ANALYTICS_UPDATED, report)
  }, [view])

  useEffect(() => {
    const openReminder = () => {
      const reminder = consumePendingReminder(authUser?.uid)
      if (!reminder) return
      reminder.cardId ? openCardDetail(reminder.cardId) : openCards()
    }
    window.addEventListener(REMINDER_OPEN, openReminder)
    openReminder()
    return () => window.removeEventListener(REMINDER_OPEN, openReminder)
  }, [authUser?.uid, openCards, openCardDetail])

  useEffect(() => {
    if (state.settings.periodGrouping !== 'calendar') {
      dispatch({ type: 'setSettings', settings: { periodGrouping: 'calendar' } })
    }
  }, [state.settings.periodGrouping, dispatch])

  useEffect(() => {
    const onDragEnter = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) openImport()
    }
    window.addEventListener('dragenter', onDragEnter)
    return () => window.removeEventListener('dragenter', onDragEnter)
  }, [openImport])

  useLayoutEffect(() => {
    const browserRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = browserRestoration
      clearNavigationFocus()
    }
  }, [])

  useEffect(() => {
    setRouteBackFallback(() => {
      const current = getNavigationSnapshot()
      if (isPrimaryView(current.route.view) && !current.flowIds.length) return false
      goBack(routeFallback(current.route.view))
      return true
    })
    return () => setRouteBackFallback(null)
  }, [])

  useLayoutEffect(() => {
    const element = workspace.current
    const viewport = window.visualViewport
    if (!element || !viewport || !mobile) return
    const measure = () => {
      if (Math.abs(viewport.scale - 1) > 0.01) return
      element.style.setProperty('--workspace-visible-height', `${viewport.height}px`)
      element.style.setProperty('--workspace-visible-top', `${viewport.offsetTop}px`)
    }
    measure()
    viewport.addEventListener('resize', measure)
    viewport.addEventListener('scroll', measure)
    return () => {
      viewport.removeEventListener('resize', measure)
      viewport.removeEventListener('scroll', measure)
      element.style.removeProperty('--workspace-visible-height')
      element.style.removeProperty('--workspace-visible-top')
    }
  }, [mobile])

  useEffect(() => {
    if (mobile) return
    const rememberScroll = () => desktopScroll.current.set(desktopActiveKey.current, window.scrollY)
    window.addEventListener('scroll', rememberScroll, { passive: true })
    return () => window.removeEventListener('scroll', rememberScroll)
  }, [mobile])

  useLayoutEffect(() => {
    const previous = lastEntry.current
    lastEntry.current = entry
    desktopActiveKey.current = entry.screenKey
    if (previous.screenKey === entry.screenKey) return
    const returning = entry.index < previous.index
    const main = document.getElementById('main-content')
    if (!mobile) window.scrollTo(0, desktopScroll.current.get(entry.screenKey) ?? 0)
    const opener = returning ? restoredNavigationFocus(entry.screenKey) : null
    const fallback = mobile && routeDetail ? main?.querySelector<HTMLElement>('[data-route-back]') : main
    if (!mobileFlow) (opener ?? fallback)?.focus({ preventScroll: true })
  }, [entry, mobile, mobileFlow, routeDetail])

  useEffect(() => {
    if (showTour || !tourOrigin.current) return
    const { element, scrollTop } = tourOrigin.current
    element.focus({ preventScroll: true })
    if (!mobile) window.scrollTo(0, scrollTop)
    tourOrigin.current = null
  }, [mobile, showTour])

  const mobileUnderlay = primaryCovered ? entry.root : null

  return (
    <>
      {showTour && <ReleaseTour replay onDone={closeTour} legalLinks={<PrivacyPolicyLink />} />}
      <div
        className="finance-app"
        data-inert-fallback={!('inert' in HTMLElement.prototype) || undefined}
        ref={workspace}
        hidden={showTour}
      >
        <a
          className="workspace-skip"
          href="#main-content"
          tabIndex={primaryCovered ? -1 : undefined}
          onClick={(event) => {
            event.preventDefault()
            document.getElementById('main-content')?.focus({ preventScroll: true })
          }}
        >
          İçeriğe geç
        </a>
        <WorkspaceRail view={view} onSelect={setView} />
        <div className="workspace-body">
          <WorkspaceToolbar
            view={mobile ? entry.root : view}
            onNavigate={setView}
            privateMode={privateMode}
            onTogglePrivate={togglePrivate}
            inactive={primaryCovered}
          />
          <WorkspaceMessages covered={primaryCovered} />
          <div className="workspace-route-deck">
            {[...frames.current.values()].map(frame => (
              <WorkspaceRouteFrame
                key={frame.key}
                frame={frame}
                active={frame.key === entry.screenKey}
                underlying={frame.key === mobileUnderlay}
                blocked={mobileFlow}
                privateMode={privateMode}
                onNavigate={setView}
                onShowTour={openTour}
              />
            ))}
          </div>
          <BottomNav view={entry.root} onSelect={setView} inactive={primaryCovered} />
        </div>
        <ResponsiveFlowHost />
      </div>
    </>
  )
}

function WorkspaceMessages({ covered }: { covered: boolean }) {
  const { state, dispatch, sync, syncNow, sessionError } = useStore()
  const connectionIssue = sync.status === 'offline' || sync.status === 'error'
  if (!sessionError && !connectionIssue && state.notices.length === 0) return null
  return (
    <div
      className="workspace-messages"
      aria-hidden={covered || undefined}
      ref={(element) => element?.toggleAttribute('inert', covered)}
    >
      {sessionError && (
        <p role="alert" className="workspace-sync-notice">{sessionError}</p>
      )}
      {connectionIssue && (
        <aside className="workspace-sync-notice" aria-live="polite">
          <p>
            {sync.error || 'Bağlantı kesildi.'}{' '}
            {sync.pending > 0 && 'Bekleyen değişiklikler kaydedilene kadar Mizan’ı açık tut.'}
          </p>
          <Button size="sm" onClick={syncNow}>Yeniden eşitle</Button>
        </aside>
      )}
      {state.notices.length > 0 && (
        <div className="mx-auto w-full max-w-app px-4 pt-4">
          <div
            className="flex gap-3 rounded-[var(--radius-lg)] border border-accent-border bg-accent-soft px-4 py-3.5"
            role="status"
          >
            <Info size={16} className="mt-0.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-body font-medium text-accent-text">Veri yapısı güncellendi</p>
              {state.notices.map((note) => (
                <p key={note} className="text-label leading-relaxed text-accent-text">{note}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'dismissNotices' })}
              aria-label="Kapat"
              className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-accent-text hover:bg-accent/15"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

interface WorkspaceRouteFrameProps {
  frame: WorkspaceFrame
  active: boolean
  underlying: boolean
  blocked: boolean
  privateMode: boolean
  onNavigate: (view: ViewId) => void
  onShowTour: () => void
}

const WorkspaceRouteFrame = memo(function WorkspaceRouteFrame({
  frame, active, underlying, blocked, privateMode, onNavigate, onShowTour,
}: WorkspaceRouteFrameProps) {
  const { state, historyReady, loadedPeriods, sync, syncNow } = useStore()
  const { openCardDetail } = useSheets()
  const route = frame.route
  const view = route.view
  const period = routePeriod(route, state.filters.month)
  const ready = !period || historyReady || loadedPeriods.has(period)
  const rendered = useRef(false)
  rendered.current ||= ready
  const secondary = !isPrimaryView(view)
  const inactive = !active || blocked
  const enteredAt = useMemo(() => Date.now(), [frame.key, active])
  const close = useCallback(() => goBack(routeFallback(view)), [view])

  return (
    <main
      id={active ? 'main-content' : undefined}
      className="workspace-route-frame"
      tabIndex={-1}
      aria-hidden={inactive || undefined}
      data-active={active || undefined}
      data-cockpit={view === 'overview' || undefined}
      data-underlying={underlying || undefined}
      data-detail={secondary || undefined}
      data-enter={frame.animateOnMount && secondary || undefined}
      ref={(element) => element?.toggleAttribute('inert', inactive)}
    >
      {secondary && (
        <header className="workspace-route-header">
          <button
            className="workspace-route-back"
            type="button"
            data-route-back
            aria-label="Geri dön"
            onClick={close}
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          {view === 'overview-detail' ? (
            <h1 className="workspace-route-title">{stackTitles[view]}</h1>
          ) : (
            <span className="workspace-route-title">{stackTitles[view]}</span>
          )}
          {(view === 'card-detail' || view === 'spending' || view === 'overview-detail') && <ScopeButton />}
        </header>
      )}
      <div className="workspace-route-scroll">
        <div className="workspace-content">
          {!ready && (
            sync.status === 'error' || sync.status === 'offline' ? (
              <div className="workspace-sync-notice" role="status">
                <p>Dönem kayıtları yüklenemedi.</p>
                <Button size="sm" onClick={syncNow}>Yeniden dene</Button>
              </div>
            ) : <CockpitSkeleton />
          )}
          {rendered.current && (
            <div hidden={!ready} className="workspace-route-content">
              <Suspense fallback={<CockpitSkeleton />}>
                {active && ready && <ScreenPaintMeasurement startedAt={enteredAt} />}
                {view === 'overview' && <OverviewView onNavigate={onNavigate} privateMode={privateMode} />}
                {view === 'overview-detail' && (
                  <>
                    <button type="button" className="card-back-button workspace-report-back" onClick={close}>
                      <ArrowLeft size={17} aria-hidden="true" /> Geri dön
                    </button>
                    <MonthAnalysisView onNavigate={onNavigate} privateMode={privateMode} />
                  </>
                )}
                {view === 'transactions' && <TransactionsView />}
                {view === 'spending' && <SpendingView />}
                {view === 'analysis' && <AnalysisView onNavigate={onNavigate} />}
                {view === 'future' && <FutureView />}
                {view === 'cards' && <CardsView onOpenCard={openCardDetail} />}
                {view === 'card-detail' && route.cardId && <CardDetailView cardId={route.cardId} onBack={close} />}
                {view === 'statement' && route.statementId && (
                  <StatementView statementId={route.statementId} onBack={close} />
                )}
                {view === 'assets' && <AssetsView />}
                {view === 'settings' && <SettingsPage onClose={close} onShowOnboarding={onShowTour} />}
              </Suspense>
            </div>
          )}
        </div>
      </div>
    </main>
  )
})

function ScreenPaintMeasurement({ startedAt }: { startedAt: number }) {
  useEffect(() => {
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() =>
        recordDiagnostic('screen_render', Date.now() - startedAt),
      )
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
    }
  }, [startedAt])
  return null
}
