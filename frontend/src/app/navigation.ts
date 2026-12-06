import { LayoutDashboard, BarChart3, CreditCard, CalendarDays, CalendarClock } from 'lucide-react'
import { useSyncExternalStore, type ComponentType } from 'react'
import { setNativeOverlayOpen } from '../platform/native'

export type ViewId = 'overview' | 'transactions' | 'analysis' | 'spending' | 'future' | 'assets' | 'cards' | 'card-detail' | 'statement' | 'settings' | 'overview-detail'
type FutureSection = 'budget' | 'payments' | 'scenario'
export interface AppRoute { view: ViewId; cardId?: string; statementId?: string; futureSection?: FutureSection }
export interface NavItem {
  id: ViewId
  label: string
  icon: ComponentType<{ size?: number | string; strokeWidth?: number | string; className?: string }>
}

/** 5-tab 2026 Super-App primary destinations. */
export const NAV: NavItem[] = [
  { id: 'overview', label: 'Kokpit', icon: LayoutDashboard },
  { id: 'transactions', label: 'İşlemler', icon: CalendarDays },
  { id: 'cards', label: 'Kartlar', icon: CreditCard },
  { id: 'future', label: 'Plan', icon: CalendarClock },
  { id: 'analysis', label: 'Analiz', icon: BarChart3 },
]
const VIEWS = new Set<ViewId>([...NAV.map(item => item.id), 'spending', 'future', 'assets', 'card-detail', 'statement', 'settings', 'overview-detail'])
const LEGACY: Record<string, ViewId> = {
  insights: 'overview', ledger: 'overview', import: 'overview',
  recurring: 'spending', commitments: 'future',
}

export function isViewId(value: string): value is ViewId { return VIEWS.has(value as ViewId) }

export function navigationSection(view: ViewId): ViewId {
  if (view === 'card-detail' || view === 'statement') return 'cards'
  if (view === 'assets' || view === 'spending' || view === 'overview-detail') return 'analysis'
  return view
}

export function parseRoute(hash: string): AppRoute {
  const [name, encodedId] = hash.replace(/^#?\/?/, '').split('/')
  if (name === 'future' && isFutureSection(encodedId)) return { view: 'future', futureSection: encodedId }
  if (name === 'cards' && encodedId) {
    try { return { view: 'card-detail', cardId: decodeURIComponent(encodedId) } }
    catch { return { view: 'cards' } }
  }
  if (name === 'statements' && encodedId) {
    try { return { view: 'statement', statementId: decodeURIComponent(encodedId) } }
    catch { return { view: 'cards' } }
  }
  if (name === 'card-detail' || name === 'statement' || name === 'statements') return { view: 'cards' }
  return { view: isViewId(name) ? name : LEGACY[name] ?? 'overview' }
}

function isFutureSection(value?: string): value is FutureSection {
  return value === 'budget' || value === 'payments' || value === 'scenario'
}

export function resolveView(value: string): ViewId { return parseRoute(value).view }

export function routeHash(view: ViewId, id?: string): string {
  if (view === 'future' && isFutureSection(id)) return `#/future/${id}`
  if (view === 'card-detail' || view === 'statement') {
    return id ? `#/${view === 'statement' ? 'statements' : 'cards'}/${encodeURIComponent(id)}` : '#/cards'
  }
  return `#/${view}`
}

export function isPrimaryView(view: ViewId): boolean {
  return NAV.some(item => item.id === view)
}

export function routeFallback(view: ViewId): ViewId {
  return isPrimaryView(view) || view === 'settings' ? 'overview' : navigationSection(view)
}

interface StoredRouteEntry {
  id: string
  hash: string
  screenKey: string
  root: ViewId
  index: number
  hasPrevious: boolean
}

export interface NavigationEntry extends StoredRouteEntry {
  flowIds: string[]
  route: AppRoute
}

export type OverlayKind = 'flow' | 'modal'

interface OverlayEntry {
  id: string
  kind: OverlayKind
  dismiss?: (immediate?: boolean) => void
}

const historyKey = 'mizanNavigation'
const documentKey = Math.random().toString(36).slice(2)
let sequence = 0
let cachedRoute: StoredRouteEntry | undefined
let cachedSnapshot: NavigationEntry | undefined
let backInProgress: string | undefined
const overlayStack: OverlayEntry[] = []
const focusByScreen = new Map<string, HTMLElement>()
const listeners = new Set<() => void>()
const interactiveControl = 'a[href], button, summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"]'
let activation: { element: HTMLElement } | null = null

function captureActivation(event: MouseEvent) {
  const control = event.target instanceof Element ? event.target.closest(interactiveControl) : null
  const origin = control instanceof HTMLElement && !control.closest('[inert], [hidden], :disabled')
    ? { element: control }
    : null
  activation = origin
  if (origin) {
    setTimeout(() => {
      if (activation === origin) activation = null
    }, 0)
  }
}

export function navigationOpener() {
  // WebKit can blur a button just before its tap dispatches click.
  if (activation?.element.isConnected) return activation.element
  const element = document.activeElement
  return element instanceof HTMLElement && element !== document.body ? element : null
}

function nextKey() {
  sequence += 1
  return `${documentKey}-${sequence}`
}

function makeRouteEntry(hash: string, from?: StoredRouteEntry): StoredRouteEntry {
  const route = parseRoute(hash)
  const id = nextKey()
  const primary = isPrimaryView(route.view)
  return {
    id,
    hash,
    screenKey: primary ? route.view : id,
    root: primary ? route.view : from?.root ?? routeFallback(route.view),
    index: from ? from.index + 1 : 0,
    hasPrevious: Boolean(from),
  }
}

function storedRouteEntry(): StoredRouteEntry | undefined {
  const saved = window.history.state?.[historyKey] as StoredRouteEntry | undefined
  return typeof saved?.id === 'string' && saved.id.startsWith(`${documentKey}-`) && saved.hash === window.location.hash
    ? saved
    : undefined
}

function activeFlowIds(): string[] {
  return overlayStack.filter(item => item.kind === 'flow').map(item => item.id)
}

function buildSnapshot(base: StoredRouteEntry): NavigationEntry {
  return {
    ...base,
    flowIds: activeFlowIds(),
    route: parseRoute(base.hash),
  }
}

function syncNativeGestures() {
  try {
    setNativeOverlayOpen(overlayStack.length > 0)
  } catch {
    // Ignore in stripped test environments without Capacitor globals.
  }
}

function notifyListeners() {
  for (const notify of listeners) notify()
}

function invalidateSnapshot(notify = true) {
  if (cachedRoute) {
    cachedSnapshot = buildSnapshot(cachedRoute)
  } else {
    cachedSnapshot = undefined
  }
  syncNativeGestures()
  if (notify) notifyListeners()
}

export function getNavigationSnapshot(): NavigationEntry {
  const saved = storedRouteEntry()
  const hash = window.location.hash
  if (cachedSnapshot && cachedRoute?.hash === hash && (!saved || cachedRoute.id === saved.id)) {
    return cachedSnapshot
  }
  cachedRoute = saved ?? makeRouteEntry(hash)
  cachedSnapshot = buildSnapshot(cachedRoute)
  return cachedSnapshot
}

function clearOverlays(notifyDismiss: boolean, immediate = true) {
  if (!overlayStack.length) return
  const closing = overlayStack.splice(0, overlayStack.length).reverse()
  syncNativeGestures()
  if (notifyDismiss) {
    for (const overlay of closing) {
      overlay.dismiss?.(immediate)
    }
  }
}

function onTraversal() {
  backInProgress = undefined
  const saved = storedRouteEntry()
  const hash = window.location.hash
  const routeChanged = !cachedRoute || cachedRoute.hash !== hash || (saved && saved.id !== cachedRoute.id)
  if (routeChanged && overlayStack.length) {
    clearOverlays(true, true)
  }
  cachedRoute = saved ?? makeRouteEntry(hash)
  cachedSnapshot = buildSnapshot(cachedRoute)
  notifyListeners()
}

export function subscribeNavigation(callback: () => void) {
  if (!listeners.size) {
    window.addEventListener('popstate', onTraversal)
    window.addEventListener('hashchange', onTraversal)
    document.addEventListener('click', captureActivation, true)
  }
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
    if (listeners.size) return
    window.removeEventListener('popstate', onTraversal)
    window.removeEventListener('hashchange', onTraversal)
    document.removeEventListener('click', captureActivation, true)
    activation = null
  }
}

export function useNavigationEntry() {
  return useSyncExternalStore(subscribeNavigation, getNavigationSnapshot)
}

function writeRouteEntry(entry: StoredRouteEntry, push: boolean, notify = true) {
  const state = { ...window.history.state, [historyKey]: entry }
  const url = entry.hash || window.location.pathname + window.location.search
  if (push) window.history.pushState(state, '', url)
  else window.history.replaceState(state, '', url)
  cachedRoute = entry
  cachedSnapshot = buildSnapshot(entry)
  if (notify) notifyListeners()
}

function seedCurrent(entry: StoredRouteEntry) {
  if (!storedRouteEntry()) writeRouteEntry(entry, false, false)
}

function rememberFocus(screenKey: string) {
  const opener = navigationOpener()
  if (opener) focusByScreen.set(screenKey, opener)
}

export function restoredNavigationFocus(screenKey: string) {
  const element = focusByScreen.get(screenKey)
  return element?.isConnected ? element : null
}

export function forgetNavigationFocus(screenKey: string) {
  focusByScreen.delete(screenKey)
}

export function clearNavigationFocus() {
  focusByScreen.clear()
}

/**
 * Deterministic route navigation. Any active sheets/overlays are dismissed cleanly
 * in memory without mutating browser history via `history.go(-steps)`.
 */
export function navigateTo(view: ViewId, id?: string): void {
  const current = getNavigationSnapshot()
  const hash = routeHash(view, id)
  const sameDestination =
    routeHash(current.route.view, current.route.cardId ?? current.route.statementId ?? current.route.futureSection) === hash

  if (sameDestination) {
    if (overlayStack.length) {
      clearOverlays(true, false)
      invalidateSnapshot()
    }
    return
  }

  const hadOverlays = overlayStack.length > 0
  seedCurrent(current)
  if (!hadOverlays) rememberFocus(current.screenKey)
  if (hadOverlays) clearOverlays(true, true)

  const next = makeRouteEntry(hash, current)
  writeRouteEntry(next, true)
}

function traverseRouteBack(entry: NavigationEntry) {
  if (backInProgress === entry.id) return
  backInProgress = entry.id
  window.history.back()
}

/**
 * Unified overlay/sheet stack API shared by Modal dialogs and mobile FlowScreens.
 * Overlays never pollute `window.history` and always dismiss deterministically in LIFO order.
 */
export function pushOverlay(kind: OverlayKind, dismiss?: (immediate?: boolean) => void): string {
  const current = getNavigationSnapshot()
  if (!overlayStack.length) rememberFocus(current.screenKey)
  const id = nextKey()
  overlayStack.push({ id, kind, dismiss })
  invalidateSnapshot()
  return id
}

export function removeOverlay(id: string): void {
  const index = overlayStack.findIndex(item => item.id === id)
  if (index === -1) return
  overlayStack.splice(index, 1)
  invalidateSnapshot()
}

export function dismissOverlay(id: string, immediate = false): boolean {
  const index = overlayStack.findIndex(item => item.id === id)
  if (index === -1) return false
  const overlay = overlayStack[index]
  if (overlay.dismiss) {
    overlay.dismiss(immediate)
    return true
  }
  overlayStack.splice(index, 1)
  invalidateSnapshot()
  return true
}

export function popTopOverlay(): boolean {
  const top = overlayStack[overlayStack.length - 1]
  if (!top) return false
  if (top.dismiss) {
    top.dismiss(false)
    return true
  }
  overlayStack.pop()
  invalidateSnapshot()
  return true
}

export function hasOpenOverlay(): boolean {
  return overlayStack.length > 0
}

export function topOverlayId(): string | undefined {
  return overlayStack[overlayStack.length - 1]?.id
}

export function goBack(fallback: ViewId = 'overview'): void {
  if (popTopOverlay()) return
  const current = getNavigationSnapshot()
  if (current.hasPrevious || window.history.state?.mizanPreviousHash) {
    traverseRouteBack(current)
  } else {
    writeRouteEntry(makeRouteEntry(routeHash(fallback)), false)
  }
}

/**
 * Single entry point for Android hardware back button:
 * 1. Dismiss topmost overlay/sheet/modal if open.
 * 2. Pop route stack if a previous entry exists or we are on a detail route.
 * 3. Return false on a root primary tab so Android can cleanly exit the app.
 */
export function handleHardwareBack(): boolean {
  if (popTopOverlay()) return true
  const current = getNavigationSnapshot()
  if (current.hasPrevious || window.history.state?.mizanPreviousHash || !isPrimaryView(current.route.view)) {
    goBack(routeFallback(current.route.view))
    return true
  }
  return false
}

/** Compatibility wrappers over the deterministic overlay stack. */
export function pushFlowHistoryEntry(liveIds?: readonly string[]): string {
  if (liveIds) {
    for (let i = overlayStack.length - 1; i >= 0; i -= 1) {
      if (overlayStack[i].kind === 'flow' && !liveIds.includes(overlayStack[i].id)) {
        overlayStack.splice(i, 1)
      }
    }
  }
  return pushOverlay('flow')
}

export function closeFlowHistoryEntry(id: string): void {
  dismissOverlay(id)
}
