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
import {
  StoreActivityBoundary,
  useAuthSync,
  useFinancialData,
  usePeriodStore,
} from '../store/AppStore'
import { useTheme } from './useTheme'
import { useNativeTheme } from './useNativeTheme'
import { PrivacyProvider, usePrivacyMode } from './usePrivacy'
import { isNative } from '../platform'
import {
  hideSplashScreen,
  initNativeShell,
  onAppBackground,
  onKeyboardChange,
  setNavigationBackHandler,
} from '../platform/native'
import { hapticTap } from '../platform/haptics'
import { SplashScreen } from './SplashScreen'
import { WorkspaceRail, WorkspaceToolbar, BottomNav } from './WorkspaceChrome'
import { SheetProvider, useSheets } from './sheets'
import { FeedbackProvider } from '../ui/Feedback'
import { useCloudServices } from './useCloudServices'
import { ANALYTICS_UPDATED, trackScreen } from '../platform/analytics'
import {
  clearNavigationFocus, forgetNavigationFocus, getNavigationSnapshot, goBack, handleHardwareBack, isPrimaryView, navigateTo,
  restoredNavigationFocus, routeFallback, useNavigationEntry, type AppRoute, type ViewId,
} from './navigation'
import {
  ResponsiveFlowHost, ResponsiveFlowProvider, useHasMobileFlow, useMobileWorkspace,
} from './ResponsiveFlowHost'
import { ScopeButton } from './ScopeButton'
import { ExploreProvider, useExplore } from './ExploreContext'
import { UpdateGate } from './UpdateGate'
import { RuntimeBanners } from './RuntimeBanners'
import { BillingProvider } from '../billing/BillingContext'
import { initializeDiagnostics, recordDiagnostic } from '../platform/diagnostics'
import { Button, Field, Skeleton, TextInput } from '../ui/primitives'
import { ScreenSkeleton } from '../ui/motion'
import { useReminderSync } from './useReminderSync'
import { consumePendingReminder, REMINDER_OPEN } from '../platform/reminders'
import { firebaseErrorMessage } from '../firebase/errors'
import { ReleaseEntryGate } from './ReleaseEntryGate'
import { AccountLegalGate } from './AccountLegalGate'
import { AccessScreen } from './AccessScreen'
import { PrivacyPolicyLink } from './legalLinks'
import './workspace-shell.css'

const LockScreen = lazy(() => import('./LockScreen').then((m) => ({ default: m.LockScreen })))
const Onboarding = lazy(() => import('./Onboarding').then((m) => ({ default: m.Onboarding })))
const BudgetPlayground = lazy(() => import('./Onboarding').then((m) => ({ default: m.BudgetPlayground })))
const ReleaseTour = lazy(() => import('./ReleaseTour').then((m) => ({ default: m.ReleaseTour })))
const WebLanding = lazy(() => import('./WebLanding').then((m) => ({ default: m.WebLanding })))
const PreLoginShowcase = lazy(() => import('./PreLoginShowcase').then((m) => ({ default: m.PreLoginShowcase })))

const Cockpit = lazy(() => import('../views/Cockpit').then((m) => ({ default: m.Cockpit })))
const MonthAnalysisView = lazy(() =>
  import('../views/MonthAnalysisView').then((m) => ({ default: m.MonthAnalysisView })),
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
  const { authReady, authUser, sessionBusy, dataEpoch } = useAuthSync()
  const { hydrated, settings } = useFinancialData()
  const [deletionRequested, setDeletionRequested] = useState(() =>
    new URLSearchParams(window.location.search).has('delete-account'),
  )
  const dismissDeletionRequest = useCallback(() => {
    const url = new URL(window.location.href)
    url.searchParams.delete('delete-account')
    window.history.replaceState(window.history.state, '', url)
    setDeletionRequested(false)
  }, [])

  useTheme(settings.theme)
  useNativeTheme(settings.theme)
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
          {!authReady || !authUser || !hydrated || sessionBusy ? (
            <WorkspaceAccess key={dataEpoch} onCancelDeletion={deletionRequested ? dismissDeletionRequest : undefined} />
          ) : (
            <Locked key={dataEpoch}>
              {deletionRequested ? (
                <AccessScreen title="Hesap silme">
                  <Button onClick={dismissDeletionRequest}>Neta’ya dön</Button>
                  <FeedbackProvider>
                    <Suspense fallback={<p role="status">Hesap işlemleri yükleniyor…</p>}>
                      <AccountSheet open startDeletion onClose={dismissDeletionRequest} />
                    </Suspense>
                  </FeedbackProvider>
                </AccessScreen>
              ) : (
              <PrivacyProvider key={dataEpoch}>
                <ExploreProvider>
                  <BillingProvider>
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
                  </BillingProvider>
                </ExploreProvider>
              </PrivacyProvider>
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
  } = useAuthSync()
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [demoPreview, setDemoPreview] = useState(false)
  const [showSignIn, setShowSignIn] = useState(
    () => isNative() || Boolean(onCancelDeletion) || window.location.pathname.startsWith('/app'),
  )
  const [tourPreview, setTourPreview] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const retry = sync.status === 'offline' || sync.status === 'error' || !!sessionError

  useEffect(() => {
    if (authReady && !sessionBusy) {
      heading.current?.focus()
    }
  }, [authReady, sessionBusy, authUser, demoPreview, tourPreview, showSignIn])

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

  if (!showSignIn && !authUser && authReady && !sessionBusy && !onCancelDeletion) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
        <WebLanding
          onStart={() => {
            window.scrollTo(0, 0)
            setShowSignIn(true)
          }}
          legalLinks={<PrivacyPolicyLink />}
        />
      </Suspense>
    )
  }

  if (tourPreview && !authUser && authReady && !sessionBusy) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
        <ReleaseTour
          replay
          doneLabel="Giriş ekranına dön"
          onDone={() => setTourPreview(false)}
          legalLinks={<PrivacyPolicyLink />}
        />
      </Suspense>
    )
  }

  if (demoPreview && !authUser && authReady && !sessionBusy) {
    return (
      <AccessScreen title="Örnek bütçe" headingRef={heading} wide>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <BudgetPlayground />
        </Suspense>
        <div className="access-panel__secondary">
          <Button variant="primary" onClick={() => setDemoPreview(false)}>Giriş ekranına dön</Button>
          <p className="text-label text-faint">Bilgilendirme amaçlıdır. Yatırım, hukuki veya mali tavsiye değildir.</p>
        </div>
      </AccessScreen>
    )
  }

  const showSplitPreLogin = !authUser && !onCancelDeletion

  return (
    <AccessScreen
      split={showSplitPreLogin}
      showcase={
        showSplitPreLogin ? (
          <Suspense fallback={<Skeleton className="h-80 w-full" />}>
            <PreLoginShowcase />
          </Suspense>
        ) : undefined
      }
      title={
        authUser
          ? 'Hesabın hazırlanıyor'
          : onCancelDeletion
            ? 'Hesap silmek için giriş yap'
            : 'Tüm finansal dengen. Tek yerde.'
      }
      headingRef={heading}
    >
      {(error || sessionError || authError) && (
        <p role="alert" className="rounded-[var(--radius)] bg-negative-soft px-3.5 py-2.5 text-label font-medium text-negative">
          {error || sessionError || authError}
        </p>
      )}
      {sessionBusy || !authReady ? (
        <div className="access-panel__loading" role="status">
          <p className="text-body text-muted">Oturum kontrol ediliyor…</p>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-3/4" />
        </div>
      ) : !cloudAvailable ? (
        <p role="alert" className="text-body text-muted">Giriş şu anda kullanılamıyor.</p>
      ) : !authUser ? (
        <>
          {authError && <Button onClick={retryAuth}>Bağlantıyı yeniden dene</Button>}
          <Suspense fallback={<Skeleton className="h-28 w-full" />}>
            <AccountSignInForm upgrading={false} />
          </Suspense>
        </>
      ) : legacyMigration ? (
        <>
          <p className="text-body text-muted">
            Bu cihazda önceki uygulama sürümünden yerel kayıtlar var. Bunları açık hesabına aktarabilir veya daha sonra aktarabilirsin.
          </p>
          {legacyMigration.pinRequired && (
            <Field label="Eski uygulama PIN’i">
              <TextInput
                type="password"
                inputMode="numeric"
                autoComplete="off"
                name="legacy-pin"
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
      {!sessionBusy && authReady && !authUser && (
        <div className="access-panel__secondary">
          {onCancelDeletion ? (
            <Button variant="ghost" onClick={onCancelDeletion}>Neta’ya dön</Button>
          ) : (
            <div className="access-panel__secondary-row">
              {!isNative() && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (window.location.pathname.startsWith('/app')) {
                      window.location.assign('/')
                    } else {
                      setShowSignIn(false)
                    }
                  }}
                >
                  Tanıtım sayfasına dön
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setTourPreview(true)}>
                Tanıtımı izle
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setDemoPreview(true)}>
                Örnek bütçeyi incele
              </Button>
            </div>
          )}
          <PrivacyPolicyLink />
        </div>
      )}
      {!sessionBusy && authUser && (
        <Button variant="ghost" disabled={busy} onClick={() => void run(logout)}>
          Çıkış yap
        </Button>
      )}
    </AccessScreen>
  )
}

function Introduced({ children }: { children: React.ReactNode }) {
  const { settings, dispatch } = useFinancialData()
  if (settings.onboardingSeen) return <>{children}</>

  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
      <Onboarding
        onDone={() =>
          dispatch({ type: 'setSettings', settings: { onboardingSeen: true } })
        }
      />
    </Suspense>
  )
}

function Locked({ children }: { children: React.ReactNode }) {
  const { settings } = useFinancialData()
  const { logout, sessionError } = useAuthSync()
  const pinSet = Boolean(settings.lockPinHash && settings.lockPinSalt)
  const [unlocked, setUnlocked] = useState(!pinSet)
  const unlock = useCallback(() => setUnlocked(true), [])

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
    <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
      <LockScreen
        hash={settings.lockPinHash!}
        salt={settings.lockPinSalt!}
        onUnlock={unlock}
        resetError={sessionError}
        onForgotPin={logout}
      />
    </Suspense>
  )
}

function PeriodGroupingGuard() {
  const { settings, dispatch } = useFinancialData()
  useEffect(() => {
    if (settings.periodGrouping !== 'calendar') {
      dispatch({ type: 'setSettings', settings: { periodGrouping: 'calendar' } })
    }
  }, [settings.periodGrouping, dispatch])
  return null
}

interface WorkspaceFrame {
  key: string
  route: AppRoute
  animateOnMount?: boolean
  historyIndex?: number
}

const stackTitles: Partial<Record<ViewId, string>> = {
  'overview-detail': 'Ay analizi',
  'card-detail': 'Kart detayı',
  statement: 'Ekstre detayı',
  spending: 'Harcama detayları',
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

function isTextInputElement(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable) return true
  if (element.tagName === 'TEXTAREA') return !(element as HTMLTextAreaElement).readOnly
  if (element.tagName !== 'INPUT') return false
  const input = element as HTMLInputElement
  if (input.readOnly) return false
  return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(input.type)
}

function Shell() {
  const { stopExplore } = useExplore()
  const { authUser } = useAuthSync()
  const { filters, requestPeriod, historyReady, loadedPeriods } = usePeriodStore()
  const { openImport, openCards, openCardDetail } = useSheets()
  const entry = useNavigationEntry()
  const route = entry.route
  const view = route.view
  const mobile = useMobileWorkspace()
  const mobileFlow = useHasMobileFlow()
  const routeDetail = !isPrimaryView(view)
  const primaryCovered = mobile && (routeDetail || mobileFlow)
  const [privateMode, togglePrivate] = usePrivacyMode()
  const [keyboardOpen, setKeyboardOpen] = useState(false)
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

  const period = routePeriod(route, filters.month)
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

  const setView = useCallback((next: ViewId, id?: string) => {
    if (next !== 'overview' && next !== 'overview-detail') stopExplore()
    if (next !== getNavigationSnapshot().route.view) hapticTap()
    navigateTo(next, id)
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
    setNavigationBackHandler(handleHardwareBack)
    return () => setNavigationBackHandler(null)
  }, [])

  useLayoutEffect(() => {
    const element = workspace.current
    if (!element || !mobile) {
      setKeyboardOpen(false)
      document.documentElement.removeAttribute('data-keyboard-open')
      return
    }
    const viewport = window.visualViewport
    let nativeKeyboardOpen: boolean | null = null
    let baselineWidth = viewport?.width ?? window.innerWidth
    let baselineHeight = Math.max(window.innerHeight, viewport?.height ?? window.innerHeight)
    let wasKeyboardOpen = false
    let scrollFrame = 0

    const applyMetrics = () => {
      const zoomed = viewport ? Math.abs(viewport.scale - 1) > 0.01 : false
      const visibleWidth = viewport ? viewport.width : window.innerWidth
      const visibleHeight = Math.round(viewport && !zoomed ? viewport.height : window.innerHeight)
      const visibleTop = Math.round(viewport && !zoomed ? viewport.offsetTop : 0)

      if (Math.abs(visibleWidth - baselineWidth) > 40) {
        baselineWidth = visibleWidth
        baselineHeight = Math.max(window.innerHeight, visibleHeight)
      } else {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, visibleHeight)
      }

      const webKeyboardOpen = isTextInputElement(document.activeElement) && baselineHeight - visibleHeight > 120
      const nextKeyboardOpen = nativeKeyboardOpen ?? webKeyboardOpen

      element.style.setProperty('--workspace-visible-height', `${visibleHeight}px`)
      element.style.setProperty('--workspace-visible-top', `${visibleTop}px`)
      element.toggleAttribute('data-keyboard-open', nextKeyboardOpen)
      document.documentElement.toggleAttribute('data-keyboard-open', nextKeyboardOpen)
      setKeyboardOpen(nextKeyboardOpen)

      if (nextKeyboardOpen && !wasKeyboardOpen && isTextInputElement(document.activeElement)) {
        const active = document.activeElement
        window.cancelAnimationFrame(scrollFrame)
        scrollFrame = window.requestAnimationFrame(() => {
          if (document.activeElement === active) {
            active.scrollIntoView({ block: 'nearest' })
          }
        })
      }
      wasKeyboardOpen = nextKeyboardOpen
    }

    let disposed = false
    let cleanupNativeKeyboard: (() => void) | undefined
    void onKeyboardChange((open) => {
      if (disposed) return
      nativeKeyboardOpen = open
      applyMetrics()
    }).then((fn) => {
      if (disposed) fn()
      else cleanupNativeKeyboard = fn
    })

    applyMetrics()
    viewport?.addEventListener('resize', applyMetrics)
    viewport?.addEventListener('scroll', applyMetrics)
    window.addEventListener('resize', applyMetrics)
    document.addEventListener('focusin', applyMetrics)
    document.addEventListener('focusout', applyMetrics)
    return () => {
      disposed = true
      window.cancelAnimationFrame(scrollFrame)
      cleanupNativeKeyboard?.()
      viewport?.removeEventListener('resize', applyMetrics)
      viewport?.removeEventListener('scroll', applyMetrics)
      window.removeEventListener('resize', applyMetrics)
      document.removeEventListener('focusin', applyMetrics)
      document.removeEventListener('focusout', applyMetrics)
      element.style.removeProperty('--workspace-visible-height')
      element.style.removeProperty('--workspace-visible-top')
      element.removeAttribute('data-keyboard-open')
      document.documentElement.removeAttribute('data-keyboard-open')
      setKeyboardOpen(false)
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
      <PeriodGroupingGuard />
      {showTour && (
        <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
          {isNative() ? (
            <ReleaseTour replay onDone={closeTour} legalLinks={<PrivacyPolicyLink />} />
          ) : (
            <WebLanding replay onStart={closeTour} legalLinks={<PrivacyPolicyLink />} />
          )}
        </Suspense>
      )}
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
          <RuntimeBanners covered={primaryCovered} />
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
          <BottomNav view={entry.root} onSelect={setView} inactive={primaryCovered || keyboardOpen} />
        </div>
        <ResponsiveFlowHost />
      </div>
    </>
  )
}

function WorkspaceMessages({ covered }: { covered: boolean }) {
  const { notices, dispatch } = useFinancialData()
  const { sync, syncNow, sessionError } = useAuthSync()
  const connectionIssue = sync.status === 'offline' || sync.status === 'error'
  if (!sessionError && !connectionIssue && notices.length === 0) return null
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
            {sync.pending > 0 && 'Bekleyen değişiklikler kaydedilene kadar Neta’yı açık tut.'}
          </p>
          <Button size="sm" onClick={syncNow}>Yeniden eşitle</Button>
        </aside>
      )}
      {notices.length > 0 && (
        <div className="mx-auto w-full max-w-app px-4 pt-4">
          <div
            className="flex gap-3 rounded-[var(--radius-lg)] border border-accent-border bg-accent-soft px-4 py-3.5"
            role="status"
          >
            <Info size={16} className="mt-0.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-body font-medium text-accent-text">Veri yapısı güncellendi</p>
              {notices.map((note) => (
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

function PeriodLoadingFallback({ layout }: { layout: 'cards' | 'list' | 'summary' }) {
  const { sync, syncNow } = useAuthSync()
  if (sync.status === 'error' || sync.status === 'offline') {
    return (
      <div className="workspace-sync-notice" role="status">
        <p>Dönem kayıtları yüklenemedi.</p>
        <Button size="sm" onClick={syncNow}>Yeniden dene</Button>
      </div>
    )
  }
  return <ScreenSkeleton layout={layout} />
}

interface WorkspaceRouteFrameProps {
  frame: WorkspaceFrame
  active: boolean
  underlying: boolean
  blocked: boolean
  privateMode: boolean
  onNavigate: (view: ViewId, id?: string) => void
  onShowTour: () => void
}

const WorkspaceRouteFrame = memo(function WorkspaceRouteFrame({
  frame, active, underlying, blocked, privateMode, onNavigate, onShowTour,
}: WorkspaceRouteFrameProps) {
  const { filters, historyReady, loadedPeriods } = usePeriodStore()
  const { openCardDetail } = useSheets()
  const route = frame.route
  const view = route.view
  const period = routePeriod(route, filters.month)
  const ready = !period || historyReady || loadedPeriods.has(period)
  const rendered = useRef(false)
  rendered.current ||= ready
  const secondary = !isPrimaryView(view)
  const inactive = !active || blocked
  const enteredAt = useMemo(() => Date.now(), [frame.key, active])
  const close = useCallback(() => goBack(routeFallback(view)), [view])
  const loadingLayout = view === 'cards' || view === 'card-detail' ? 'cards'
    : view === 'transactions' || view === 'settings' ? 'list' : 'summary'

  return (
    <main
      id={active ? 'main-content' : undefined}
      className="workspace-route-frame"
      data-view={view}
      tabIndex={-1}
      aria-hidden={inactive || undefined}
      data-active={active || undefined}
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
          {!ready && <PeriodLoadingFallback layout={loadingLayout} />}
          {rendered.current && (
            <div hidden={!ready} className="workspace-route-content">
              <StoreActivityBoundary active={active}>
                <Suspense fallback={<ScreenSkeleton layout={loadingLayout} />}>
                  {active && ready && <ScreenPaintMeasurement startedAt={enteredAt} />}
                  {view === 'overview' && <Cockpit onNavigate={onNavigate} privateMode={privateMode} />}
                  {view === 'overview-detail' && (
                    <MonthAnalysisView onNavigate={onNavigate} privateMode={privateMode} />
                  )}
                  {view === 'transactions' && <TransactionsView privateMode={privateMode} />}
                  {view === 'spending' && <SpendingView onNavigate={onNavigate} onBack={close} privateMode={privateMode} />}
                  {view === 'analysis' && <AnalysisView onNavigate={onNavigate} privateMode={privateMode} />}
                  {view === 'future' && <FutureView privateMode={privateMode} />}
                  {view === 'cards' && <CardsView onOpenCard={openCardDetail} privateMode={privateMode} />}
                  {view === 'card-detail' && route.cardId && (
                    <CardDetailView cardId={route.cardId} onBack={close} privateMode={privateMode} />
                  )}
                  {view === 'statement' && route.statementId && (
                    <StatementView statementId={route.statementId} onBack={close} privateMode={privateMode} />
                  )}
                  {view === 'assets' && <AssetsView onNavigate={onNavigate} privateMode={privateMode} />}
                  {view === 'settings' && <SettingsPage onClose={close} onShowOnboarding={onShowTour} />}
                </Suspense>
              </StoreActivityBoundary>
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
