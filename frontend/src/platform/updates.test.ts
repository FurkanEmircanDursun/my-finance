import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  native: vi.fn(() => true), android: vi.fn(() => true), info: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), supported: vi.fn(), fetch: vi.fn(), activate: vi.fn(),
  remote: { settings: {}, defaultConfig: {} }, values: {} as Record<string, string>,
  source: 'default', unsubscribe: vi.fn(), observer: null as { next: () => void } | null,
}))
vi.mock('./index', () => ({ isNative: mocks.native, isAndroid: mocks.android }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: mocks.info, addListener: mocks.addListener } }))
vi.mock('../firebase/available', () => ({ cloudAvailable: true }))
vi.mock('../firebase/config', () => ({ getFirebaseApp: () => ({ name: 'fixture' }) }))
vi.mock('firebase/remote-config', () => ({
  isSupported: mocks.supported, fetchAndActivate: mocks.fetch, activate: mocks.activate,
  getRemoteConfig: () => mocks.remote, ensureInitialized: vi.fn().mockResolvedValue(undefined),
  getString: (_: unknown, key: string) => mocks.values[key] ?? '',
  getValue: () => ({ getSource: () => mocks.source }),
  onConfigUpdate: (_: unknown, observer: { next: () => void }) => { mocks.observer = observer; return mocks.unsubscribe },
}))

const androidStore = 'https://play.google.com/store/apps/details?id=com.faraday.followfinance'
const iosStore = 'https://apps.apple.com/app/id6838442964'
const policy = {
  min_required_version: '2.6.0', latest_version: '2.7.0', update_url: 'https://example.com/mizan',
  update_url_android: 'https://example.com/mizan.apk', update_message: 'Güncelle.',
  force_update_enabled_android: 'true', min_required_build_android: '4010',
  force_update_url_android: androidStore, force_update_message_android: 'Neta’nın Android sürümünü güncelle.',
}

beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks()
  mocks.values = { ...policy }; mocks.source = 'default'; mocks.observer = null
  mocks.native.mockReturnValue(true)
  mocks.android.mockReturnValue(true)
  mocks.info.mockResolvedValue({ version: '2.5.0', build: '4005' })
  mocks.removeListener.mockResolvedValue(undefined)
  mocks.addListener.mockResolvedValue({ remove: mocks.removeListener })
  mocks.supported.mockResolvedValue(true); mocks.fetch.mockResolvedValue(true); mocks.activate.mockResolvedValue(true)
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
})
afterEach(() => vi.unstubAllGlobals())

describe('Remote Config update lifecycle', () => {
  it('uses the actual Android versionCode and the official Play record for a mandatory update', async () => {
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({
      currentVersion: '2.5.0', currentBuild: 4005, decision: 'hard', status: 'ready', platform: 'android', updateUrl: androidStore,
      nativeBuildPolicy: expect.objectContaining({ message: policy.force_update_message_android }),
    })))
    expect(mocks.info).toHaveBeenCalledOnce()
    expect(mocks.remote.settings).toEqual({ minimumFetchIntervalMillis: 3600000, fetchTimeoutMillis: 8000 })
    watcher.dispose()
    expect(mocks.unsubscribe).toHaveBeenCalledOnce()
    expect(mocks.removeListener).toHaveBeenCalledOnce()
  })
  it('does not send a native user to Hosting while native distribution links are not configured', async () => {
    mocks.values.update_url_android = ''
    mocks.values.force_update_url_android = ''
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'none', platform: 'android', updateUrl: null, status: 'invalid' })))
    watcher.dispose()
  })
  it('retains a previously validated mandatory policy during a network failure', async () => {
    mocks.source = 'remote'
    mocks.fetch.mockRejectedValue(new Error('offline'))
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'hard', status: 'offline' })))
    watcher.dispose()
  })
  it('does not replace a cached valid policy with invalid remote values', async () => {
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(mocks.observer).not.toBeNull())
    mocks.values.update_url = 'javascript:alert(1)'
    mocks.values.update_url_android = 'javascript:alert(1)'
    mocks.values.force_update_url_android = 'https://play.google.com/store/apps/details?id=other.app'
    mocks.observer!.next()
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'hard', status: 'invalid' })))
    watcher.dispose()
  })
  it('accepts an emergency platform switch-off in real time even if the inactive URL is malformed', async () => {
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(mocks.observer).not.toBeNull())
    mocks.values.force_update_enabled_android = 'false'
    mocks.values.force_update_url_android = 'https://invalid.example'
    mocks.observer!.next()
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'none', status: 'ready' })))
    watcher.dispose()
    mocks.fetch.mockRejectedValue(new Error('offline restart'))
    const restarted = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'none', status: 'offline' })))
    restarted.dispose()
  })
  it('does not force an update when installed native version cannot be read', async () => {
    mocks.info.mockRejectedValue(new Error('plugin unavailable'))
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ currentVersion: null, decision: 'none', status: 'ready' })))
    watcher.dispose()
  })
  it('continues offline without any policy when there is no valid cache', async () => {
    mocks.fetch.mockRejectedValue(new Error('offline'))
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ policy: null, decision: 'none', status: 'offline' })))
    watcher.dispose()
  })
  it('continues on browsers without Remote Config support', async () => {
    mocks.native.mockReturnValue(false)
    mocks.supported.mockResolvedValue(false)
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'none', status: 'unavailable' })))
    expect(mocks.fetch).not.toHaveBeenCalled()
    watcher.dispose()
  })
  it('cleans up a startup disposed before the native version resolves', async () => {
    let finish: (value: { version: string }) => void = () => { throw new Error('Not initialized') }
    mocks.info.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(mocks.info).toHaveBeenCalled())
    watcher.dispose(); finish({ version: '2.5.0' })
    await Promise.resolve(); await Promise.resolve()
    expect(changed).not.toHaveBeenCalled()
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
  it.each([4010, 4011])('opens Android build %s when it meets the active threshold', async build => {
    mocks.info.mockResolvedValue({ version: '2.5.0', build: String(build) })
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({ currentBuild: build, decision: 'none', platform: 'android', status: 'ready' }),
      ),
    )
    watcher.dispose()
  })

  it('uses the independent iOS build and opens the official Apple record', async () => {
    mocks.android.mockReturnValue(false)
    mocks.info.mockResolvedValue({ version: '4.0.0', build: '40' })
    mocks.values.force_update_enabled_android = 'false'
    Object.assign(mocks.values, { force_update_enabled_ios: 'true', min_required_build_ios: '41', force_update_url_ios: iosStore })
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({
      currentBuild: 40, decision: 'hard', platform: 'ios', updateUrl: iosStore, status: 'ready',
    })))
    watcher.dispose()
  })

  it.each([
    { min_required_build_android: '4.10' },
    { force_update_url_android: 'https://play.google.com/store/apps/details?id=other.app' },
    { force_update_url_android: 'https://testflight.apple.com/join/example' },
  ])('leaves a clean installation usable when forced update settings are invalid: %j', async invalid => {
    Object.assign(mocks.values, invalid)
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({
      decision: 'none', updateUrl: null, status: 'invalid',
    })))
    watcher.dispose()
  })

  it('re-reads the installed build on return from the store', async () => {
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'hard' })))
    const resume = mocks.addListener.mock.calls[0]?.[1]
    const fetchCount = mocks.fetch.mock.calls.length
    mocks.info.mockResolvedValue({ version: '3.0.0', build: '4010' })
    resume()
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ currentBuild: 4010, decision: 'none', status: 'ready' })))
    expect(mocks.fetch.mock.calls.length).toBeGreaterThan(fetchCount)
    watcher.dispose()
  })

  it('retries an offline cached block and accepts a newly fetched disable switch', async () => {
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn()
    const first = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'hard' })))
    first.dispose()
    mocks.fetch.mockRejectedValue(new Error('offline'))
    const restarted = watchUpdates(changed)
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'hard', status: 'offline' })))
    mocks.values.force_update_enabled_android = 'false'
    mocks.fetch.mockImplementation(async () => {
      expect(mocks.remote.settings).toEqual(expect.objectContaining({ minimumFetchIntervalMillis: 0 }))
      return true
    })
    await restarted.refresh()
    expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'none', status: 'ready' }))
    restarted.dispose()
  })

  it('activates maintenance mode immediately when Remote Config sets maintenance_mode=true', async () => {
    mocks.values.maintenance_mode = 'true'
    mocks.values.maintenance_message = 'Sunucu bakımı sürüyor.'
    const { watchUpdates } = await import('./updates')
    const changed = vi.fn(), watcher = watchUpdates(changed)
    await vi.waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({ decision: 'maintenance', status: 'ready' }),
      ),
    )
    watcher.dispose()
  })
})
