import { LayoutDashboard, BarChart3, CreditCard, CalendarDays, CalendarClock } from 'lucide-react'
import { useSyncExternalStore, type ComponentType } from 'react'

export type ViewId = 'overview' | 'transactions' | 'analysis' | 'spending' | 'future' | 'assets' | 'cards' | 'card-detail' | 'statement' | 'settings' | 'overview-detail'
type FutureSection = 'budget' | 'payments' | 'scenario'
export interface AppRoute { view: ViewId; cardId?: string; statementId?: string; futureSection?: FutureSection }
export interface NavItem {
  id: ViewId
  label: string
  icon: ComponentType<{ size?: number | string; className?: string }>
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

interface StoredEntry {
  id: string
  hash: string
  screenKey: string
  root: ViewId
  index: number
  hasPrevious: boolean
  flowIds: string[]
}

export interface NavigationEntry extends StoredEntry {
  route: AppRoute
}

const historyKey = 'mizanNavigation'
const documentKey = Math.random().toString(36).slice(2)
let sequence = 0
let cached: NavigationEntry | undefined
let backInProgress: string | undefined
let skippedHistoryEntry: string | undefined
const focusByScreen = new Map<string, HTMLElement>()
const listeners = new Set<() => void>()
const closedFlowIds = new Set<string>()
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

function makeEntry(hash: string, from?: NavigationEntry): NavigationEntry {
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
    flowIds: [],
    route,
  }
}

function storedEntry(): StoredEntry | undefined {
  const saved = window.history.state?.[historyKey] as StoredEntry | undefined
  return typeof saved?.id === 'string' && saved.id.startsWith(`${documentKey}-`) && saved.hash === window.location.hash ? saved : undefined
}

export function getNavigationSnapshot(): NavigationEntry {
  const saved = storedEntry()
  const hash = window.location.hash
  if (cached && saved?.id === skippedHistoryEntry && skippedHistoryEntry) return cached
  if (cached?.hash === hash && (!saved || cached.id === saved.id)) return cached
  cached = saved ? { ...saved, route: parseRoute(hash) } : makeEntry(hash)
  return cached
}

function notifyListeners() {
  for (const notify of listeners) notify()
}

function onTraversal() {
  backInProgress = undefined
  const saved = storedEntry()
  const older = saved && cached && saved.index < cached.index
  const topFlow = saved?.flowIds[saved.flowIds.length - 1]
  if (older && topFlow && closedFlowIds.has(topFlow)) {
    if (skippedHistoryEntry !== saved.id) {
      skippedHistoryEntry = saved.id
      window.history.back()
    }
    return
  }
  skippedHistoryEntry = undefined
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

function writeEntry(entry: NavigationEntry, push: boolean, notify = true) {
  const { route: _route, ...saved } = entry
  const state = { ...window.history.state, [historyKey]: saved }
  if (push) window.history.pushState(state, '', entry.hash || window.location.pathname + window.location.search)
  else window.history.replaceState(state, '', entry.hash || window.location.pathname + window.location.search)
  cached = entry
  if (notify) notifyListeners()
}

function seedCurrent(entry: NavigationEntry) {
  if (!storedEntry()) writeEntry(entry, false, false)
}

export function navigateTo(view: ViewId, id?: string): void {
  const current = getNavigationSnapshot()
  const hash = routeHash(view, id)
  const sameDestination = routeHash(current.route.view, current.route.cardId ?? current.route.statementId ?? current.route.futureSection) === hash
  if (sameDestination) {
    if (current.flowIds.length) traverseBack(current, current.flowIds.length)
    return
  }
  seedCurrent(current)
  if (!current.flowIds.length) rememberFocus(current.screenKey)
  const next = makeEntry(hash, current)
  if (current.flowIds.length) {
    for (const id of current.flowIds) closedFlowIds.add(id)
    writeEntry({ ...next, index: current.index }, false)
  } else {
    writeEntry(next, true)
  }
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

function traverseBack(entry: NavigationEntry, steps = 1) {
  if (backInProgress === entry.id) return
  backInProgress = entry.id
  window.history.go(-steps)
}

export function goBack(fallback: ViewId = 'overview'): void {
  const current = getNavigationSnapshot()
  if (current.hasPrevious || window.history.state?.mizanPreviousHash) {
    traverseBack(current)
  } else {
    writeEntry(makeEntry(routeHash(fallback)), false)
  }
}

export function pushFlowHistoryEntry(liveIds: readonly string[]): string {
  const current = getNavigationSnapshot()
  seedCurrent(current)
  if (!current.flowIds.length) rememberFocus(current.screenKey)
  const id = nextKey()
  const flowIds = current.flowIds.filter(key => liveIds.includes(key))
  const reusePreviousEntry = current.flowIds.length > 0 && !liveIds.includes(current.flowIds[current.flowIds.length - 1])
  writeEntry({
    ...current,
    id,
    index: reusePreviousEntry ? current.index : current.index + 1,
    hasPrevious: true,
    flowIds: [...flowIds, id],
  }, !reusePreviousEntry)
  return id
}

export function markFlowHistoryClosed(id: string) {
  closedFlowIds.add(id)
}

export function closeFlowHistoryEntry(id: string): void {
  const current = getNavigationSnapshot()
  if (current.flowIds[current.flowIds.length - 1] === id) traverseBack(current)
}
