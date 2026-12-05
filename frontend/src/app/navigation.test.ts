import { afterEach, describe, expect, it, vi } from 'vitest'
import { navigationSection, parseRoute, resolveView, routeHash } from './navigation'

describe('page routes', () => {
  it('keeps settings and cards as independent full-page destinations', () => {
    expect(parseRoute('#/settings')).toEqual({ view: 'settings' })
    expect(parseRoute('#/cards')).toEqual({ view: 'cards' })
    expect(parseRoute('#/assets')).toEqual({ view: 'assets' })
    expect(parseRoute('#/analysis')).toEqual({ view: 'analysis' })
    expect(parseRoute('#/spending')).toEqual({ view: 'spending' })
  })
  it('round trips exact card identities without treating bank labels as IDs', () => {
    const id = 'card / Akbank # 1234'
    expect(parseRoute(routeHash('card-detail', id))).toEqual({ view: 'card-detail', cardId: id })
  })
  it('recovers malformed routes and retains old insight deep links', () => {
    expect(parseRoute('#/cards/%ZZ')).toEqual({ view: 'cards' })
    expect(resolveView('commitments')).toBe('future')
    expect(resolveView('unknown')).toBe('overview')
  })
  it('opens a statement in the cards section and guards malformed deep links', () => {
    const statementId = 'st / dönem#1'
    expect(parseRoute(routeHash('statement', statementId))).toEqual({ view: 'statement', statementId })
    expect(parseRoute('#/statements/%ZZ')).toEqual({ view: 'cards' })
    expect(navigationSection('statement')).toBe('cards')
    expect(navigationSection('assets')).toBe('analysis')
    expect(parseRoute('#/transactions')).toEqual({ view: 'transactions' })
  })

  it('opens a Plan section without creating a separate primary destination', () => {
    for (const section of ['budget', 'payments', 'scenario']) {
      expect(parseRoute(routeHash('future', section))).toEqual({ view: 'future', futureSection: section })
    }
    expect(parseRoute('#/future/unknown')).toEqual({ view: 'future' })
    expect(parseRoute('#/commitments')).toEqual({ view: 'future' })
  })
})

function browserHistory(initialHash: string) {
  const events = new EventTarget()
  const location = { hash: initialHash, pathname: '/', search: '' }
  const entries: { state: unknown; hash: string }[] = [{ state: null, hash: initialHash }]
  let index = 0

  const entryFrom = (state: unknown, url: string) => ({
    state,
    hash: url.startsWith('#') ? url : '',
  })
  const travel = (delta: number) => {
    queueMicrotask(() => {
      const next = index + delta
      if (!entries[next]) return
      const previousHash = location.hash
      index = next
      location.hash = entries[index].hash
      events.dispatchEvent(new Event('popstate'))
      if (previousHash !== location.hash) events.dispatchEvent(new Event('hashchange'))
    })
  }
  const history = {
    get state() { return entries[index].state },
    pushState(state: unknown, _title: string, url: string) {
      const next = entryFrom(state, url)
      entries.splice(index + 1, entries.length, next)
      index += 1
      location.hash = next.hash
    },
    replaceState(state: unknown, _title: string, url: string) {
      entries[index] = entryFrom(state, url)
      location.hash = entries[index].hash
    },
    back: () => travel(-1),
    go: travel,
  }

  vi.stubGlobal('window', Object.assign(events, { location, history }))
  vi.stubGlobal('document', Object.assign(new EventTarget(), { activeElement: null }))
  vi.stubGlobal('HTMLElement', class {})
  return () => new Promise<void>(resolve => setTimeout(resolve, 0))
}

afterEach(() => vi.unstubAllGlobals())

describe('workspace history', () => {
  it('restores the prior Plan link while keeping the mounted Plan screen', async () => {
    vi.resetModules()
    const finishTraversal = browserHistory('#/future/payments')
    const nav = await import('./navigation')
    const original = nav.getNavigationSnapshot()
    nav.navigateTo('future', 'scenario')
    expect(nav.getNavigationSnapshot()).toMatchObject({
      screenKey: original.screenKey,
      route: { view: 'future', futureSection: 'scenario' },
    })
    nav.goBack()
    await finishTraversal()
    expect(nav.getNavigationSnapshot()).toEqual(original)
  })

  it('retains the originating tab and each route entry across nested Back', async () => {
    vi.resetModules()
    const finishTraversal = browserHistory('#/transactions')
    const nav = await import('./navigation')
    const root = nav.getNavigationSnapshot()

    nav.navigateTo('card-detail', 'card-1')
    const detail = nav.getNavigationSnapshot()
    nav.navigateTo('statement', 'statement-1')
    expect(nav.getNavigationSnapshot()).toMatchObject({
      root: 'transactions',
      route: { view: 'statement', statementId: 'statement-1' },
    })

    nav.goBack('cards')
    await finishTraversal()
    expect(nav.getNavigationSnapshot()).toEqual(detail)

    nav.goBack('cards')
    await finishTraversal()
    expect(nav.getNavigationSnapshot()).toEqual(root)
  })

  it('tracks nested flows in history without changing the screen identity or hash', async () => {
    vi.resetModules()
    const finishTraversal = browserHistory('#/cards/card-1')
    const nav = await import('./navigation')
    const root = nav.getNavigationSnapshot()
    const first = nav.pushFlowHistoryEntry([])
    const second = nav.pushFlowHistoryEntry([first])
    expect(nav.getNavigationSnapshot()).toMatchObject({
      screenKey: root.screenKey,
      hash: '#/cards/card-1',
      flowIds: [first, second],
    })

    nav.closeFlowHistoryEntry(second)
    await finishTraversal()
    expect(nav.getNavigationSnapshot().flowIds).toEqual([first])

    nav.closeFlowHistoryEntry(first)
    await finishTraversal()
    expect(nav.getNavigationSnapshot()).toEqual(root)
  })

  it('replaces a named-route flow transition and skips dismissed nested entries on Back', async () => {
    vi.resetModules()
    const finishTraversal = browserHistory('#/cards')
    const nav = await import('./navigation')
    const root = nav.getNavigationSnapshot()
    const unsubscribe = nav.subscribeNavigation(nav.getNavigationSnapshot)

    try {
      const outer = nav.pushFlowHistoryEntry([])
      nav.pushFlowHistoryEntry([outer])
      nav.navigateTo('overview')
      expect(nav.getNavigationSnapshot().route.view).toBe('overview')
      expect(nav.getNavigationSnapshot().flowIds).toEqual([])

      nav.goBack()
      await finishTraversal()
      expect(nav.getNavigationSnapshot()).toEqual(root)
    } finally {
      unsubscribe()
    }
  })

  it('replaces initial detail deep links with their fallback if no app parent exists', async () => {
    vi.resetModules()
    browserHistory('#/overview-detail')
    const nav = await import('./navigation')
    nav.goBack(nav.routeFallback('overview-detail'))
    expect(nav.getNavigationSnapshot()).toMatchObject({
      route: { view: 'analysis' },
      hasPrevious: false,
    })
  })

  it('dismisses nested flow and modal overlays in strict LIFO order via handleHardwareBack without mutating history', async () => {
    vi.resetModules()
    const finishTraversal = browserHistory('#/overview')
    const nav = await import('./navigation')

    nav.navigateTo('card-detail', 'card-42')
    const dismissed: string[] = []
    let flowId = ''
    let modalId = ''
    flowId = nav.pushOverlay('flow', () => {
      dismissed.push('flow')
      nav.removeOverlay(flowId)
    })
    modalId = nav.pushOverlay('modal', () => {
      dismissed.push('modal')
      nav.removeOverlay(modalId)
    })

    expect(nav.hasOpenOverlay()).toBe(true)
    expect(nav.topOverlayId()).toBe(modalId)
    expect(nav.getNavigationSnapshot().flowIds).toEqual([flowId])

    // 1st hardware back closes the topmost modal, keeping the underlying flow open.
    expect(nav.handleHardwareBack()).toBe(true)
    expect(dismissed).toEqual(['modal'])
    expect(nav.hasOpenOverlay()).toBe(true)
    expect(nav.topOverlayId()).toBe(flowId)

    // 2nd hardware back closes the flow, keeping the detail route open.
    expect(nav.handleHardwareBack()).toBe(true)
    expect(dismissed).toEqual(['modal', 'flow'])
    expect(nav.hasOpenOverlay()).toBe(false)
    expect(nav.getNavigationSnapshot().route).toEqual({ view: 'card-detail', cardId: 'card-42' })

    // 3rd hardware back pops the detail route back to overview.
    expect(nav.handleHardwareBack()).toBe(true)
    await finishTraversal()
    expect(nav.getNavigationSnapshot().route).toEqual({ view: 'overview' })

    // 4th hardware back on root primary tab returns false so Android exits cleanly.
    expect(nav.handleHardwareBack()).toBe(false)
  })

  it('dismisses all open overlays immediately when navigating to the same destination without calling history.go', async () => {
    vi.resetModules()
    browserHistory('#/cards')
    const goSpy = vi.spyOn(window.history, 'go')
    const nav = await import('./navigation')
    const dismissed: string[] = []

    const a = nav.pushOverlay('flow', () => dismissed.push('a'))
    nav.pushOverlay('modal', () => dismissed.push('b'))
    expect(nav.getNavigationSnapshot().flowIds).toEqual([a])

    nav.navigateTo('cards')
    expect(dismissed).toEqual(['b', 'a'])
    expect(nav.hasOpenOverlay()).toBe(false)
    expect(nav.getNavigationSnapshot().flowIds).toEqual([])
    expect(goSpy).not.toHaveBeenCalled()
  })
})
