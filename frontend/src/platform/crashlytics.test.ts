import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  native: vi.fn(() => false),
  android: vi.fn(() => false),
  ios: vi.fn(() => false),
  getCrashlytics: vi.fn(),
  recordError: vi.fn(),
  nativeSetEnabled: vi.fn(),
  nativeSetCustomKey: vi.fn(),
  nativeRecordException: vi.fn(),
}))

vi.mock('./index', () => ({
  isNative: mocks.native,
  isAndroid: mocks.android,
  isIOS: mocks.ios,
}))
vi.mock('../firebase/available', () => ({ cloudAvailable: true }))
vi.mock('../firebase/config', () => ({ getFirebaseApp: () => ({ name: '[DEFAULT]' }) }))
vi.mock('firebase/crashlytics', () => ({
  getCrashlytics: mocks.getCrashlytics,
  recordError: mocks.recordError,
}))
vi.mock('@capacitor-firebase/crashlytics', () => ({
  FirebaseCrashlytics: {
    setEnabled: mocks.nativeSetEnabled,
    setCustomKey: mocks.nativeSetCustomKey,
    recordException: mocks.nativeRecordException,
  },
}))

const store = new Map<string, string>()

beforeEach(async () => {
  vi.clearAllMocks()
  store.clear()
  mocks.native.mockReturnValue(false)
  mocks.android.mockReturnValue(false)
  mocks.ios.mockReturnValue(false)
  mocks.getCrashlytics.mockReturnValue({ app: { name: '[DEFAULT]' } })
  mocks.nativeSetEnabled.mockResolvedValue(undefined)
  mocks.nativeSetCustomKey.mockResolvedValue(undefined)
  mocks.nativeRecordException.mockResolvedValue(undefined)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
  })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('location', { href: 'https://mizan.example/' })
  const mod = await import('./crashlytics')
  mod._resetCrashlyticsForTests()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Firebase Crashlytics (Web + Native)', () => {
  it('defaults to disabled (KVKK opt-in), persists consent, and suppresses reporting when disabled', async () => {
    const { crashlyticsEnabled, setCrashlyticsEnabled, recordCrashError, initializeCrashlytics } = await import('./crashlytics')
    expect(crashlyticsEnabled()).toBe(false)
    initializeCrashlytics()
    await recordCrashError(new Error('Should not be sent'))
    expect(mocks.getCrashlytics).not.toHaveBeenCalled()
    expect(mocks.recordError).not.toHaveBeenCalled()

    await setCrashlyticsEnabled(true)
    expect(crashlyticsEnabled()).toBe(true)
    await setCrashlyticsEnabled(false)
    expect(crashlyticsEnabled()).toBe(false)
    await recordCrashError(new Error('Should stay local after withdrawal'))
    expect(mocks.recordError).not.toHaveBeenCalled()
  })

  it('initializes without SDK auto-capture and reports only the error class and app asset locations', async () => {
    const { setCrashlyticsEnabled, recordCrashError } = await import('./crashlytics')
    await setCrashlyticsEnabled(true)
    await vi.waitFor(() => expect(mocks.getCrashlytics).toHaveBeenCalledOnce())
    expect(mocks.getCrashlytics).toHaveBeenCalledWith(
      { name: '[DEFAULT]' },
      expect.objectContaining({ captureUnhandledErrors: false, customAttributes: { platform: 'web' } }),
    )

    const error = new TypeError('Private merchant 1234 and alice@test.com')
    error.stack = [
      `${error.name}: ${error.message}`,
      '    at privateMerchant (https://mizan.example/assets/app-ABC123.js?sensitive=statement:42:10)',
      '    at unrelated (https://third-party.example/assets/raw.js:55:20)',
      '    at localPdf (file:///private/statement.pdf:1:1)',
    ].join('\n')
    await recordCrashError(error, { source: 'react_error_boundary' })
    expect(mocks.recordError).toHaveBeenCalledOnce()
    const [, reportedError, attrs] = mocks.recordError.mock.calls[0]
    expect(reportedError).toMatchObject({
      message: 'TypeError',
      stack: 'TypeError\n    at /assets/app-ABC123.js:42:10',
    })
    expect(attrs).toMatchObject({ source: 'react_error_boundary', platform: 'web' })
  })

  it('disables native Crashlytics at startup until opt-in and forwards exceptions once enabled', async () => {
    mocks.native.mockReturnValue(true)
    mocks.android.mockReturnValue(true)
    vi.stubGlobal('location', { href: 'https://localhost/' })
    const { initializeCrashlytics, setCrashlyticsEnabled, recordCrashError } = await import('./crashlytics')
    const dispose = initializeCrashlytics()
    await vi.waitFor(() => expect(mocks.nativeSetEnabled).toHaveBeenCalledWith({ enabled: false }))

    await setCrashlyticsEnabled(true)
    await vi.waitFor(() => expect(mocks.nativeSetEnabled).toHaveBeenCalledWith({ enabled: true }))

    const err = new Error('Native WebView boom')
    err.stack = 'Error: Native WebView boom\n    at parsePdf (https://localhost/assets/app.js:42:10)'
    await recordCrashError(err, { source: 'react_error_boundary' })

    expect(mocks.nativeRecordException).toHaveBeenCalledWith({
      message: '[react_error_boundary] Error',
      stacktrace: [{ fileName: '/assets/app.js', lineNumber: 42 }],
    })
    dispose()
  })
})
