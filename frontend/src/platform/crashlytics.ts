import { cloudAvailable } from '../firebase/available'
import { isAndroid, isIOS, isNative } from './index'

export const CRASHLYTICS_UPDATED = 'mizan:crashlytics-updated'

const PREF_KEY = 'mizan:crashlytics-enabled'
const MAX_STACK_FRAMES = 12
const ERROR_NAMES = new Set(['Error', 'TypeError', 'ReferenceError', 'RangeError', 'SyntaxError', 'URIError', 'FirebaseError'])
const ASSET_LOCATION = /^\/?assets\/[a-z\d_-]{1,80}\.js$/i

type CrashSource = 'app' | 'react_error_boundary' | 'window_error' | 'unhandled_rejection'

type WebCrashlyticsSdk = typeof import('firebase/crashlytics')
type WebCrashlyticsInstance = import('firebase/crashlytics').Crashlytics

let webSdk: WebCrashlyticsSdk | null = null
let webInstance: WebCrashlyticsInstance | null = null
let nativeConfiguration = Promise.resolve()
let listenersCleanup: (() => void) | null = null

function safeAppVersion(): string {
  return typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim() ? __APP_VERSION__.trim() : '0.0.0'
}

function currentPlatform(): 'ios' | 'android' | 'web' {
  if (isIOS()) return 'ios'
  if (isAndroid()) return 'android'
  return 'web'
}

function isEmulatorMode(): boolean {
  return Boolean(
    import.meta.env.DEV &&
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR ||
        import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR ||
        import.meta.env.VITE_FIREBASE_STORAGE_EMULATOR),
  )
}

/**
 * Disabled by default (KVKK explicit opt-in / Açık Rıza).
 * Users may enable sanitized crash reporting anytime from Ayarlar → Bulut ve Gizlilik.
 */
export function crashlyticsEnabled(): boolean {
  try {
    const stored = globalThis.localStorage?.getItem(PREF_KEY)
    return stored === '1' || stored === 'true'
  } catch {
    return false
  }
}

function crashErrorName(error: unknown): string {
  return error instanceof Error && ERROR_NAMES.has(error.name) ? error.name : 'Error'
}

interface AssetFrame { fileName: string; lineNumber: number; column: number }

function parseAssetFrames(error: unknown): AssetFrame[] {
  if (!(error instanceof Error) || !error.stack || typeof location === 'undefined') return []
  const frames: AssetFrame[] = []
  const page = new URL(location.href)
  for (const rawLine of error.stack.split('\n', MAX_STACK_FRAMES * 2)) {
    if (frames.length >= MAX_STACK_FRAMES) break
    const line = rawLine.trim()
    const match = /^at\s+(?:.*?\()?([^()\s]+):(\d{1,8}):(\d{1,8})\)?$/.exec(line)
      ?? /^[^@]*@([^\s]+):(\d{1,8}):(\d{1,8})$/.exec(line)
    if (!match) continue
    let asset: URL
    try { asset = new URL(match[1], page) } catch { continue }
    if (asset.protocol !== page.protocol || asset.host !== page.host || !ASSET_LOCATION.test(asset.pathname)) continue
    frames.push({ fileName: asset.pathname, lineNumber: Number(match[2]), column: Number(match[3]) })
  }
  return frames
}

async function initWebCrashlytics(): Promise<void> {
  if (webInstance || !cloudAvailable || !crashlyticsEnabled() || isEmulatorMode()) return
  try {
    const [sdk, { getFirebaseApp }] = await Promise.all([
      import('firebase/crashlytics'),
      import('../firebase/config'),
    ])
    if (!crashlyticsEnabled()) return
    webSdk = sdk
    webInstance = sdk.getCrashlytics(getFirebaseApp(), {
      appVersion: safeAppVersion(),
      captureUnhandledErrors: false,
      customAttributes: { platform: 'web' },
    })
  } catch {
    // Crashlytics Web is optional; never disrupt app startup.
  }
}

/**
 * Records strictly non-PII Remote Config operational flags on native Crashlytics
 * only when the user has explicitly opted into crash reporting.
 */
export async function syncCrashlyticsRemoteFlags(flags: {
  billingEnforced: boolean
  offeringId: string
  cloudSyncEnabled: boolean
  cloudReadonly: boolean
  appBuild?: number | null
}): Promise<void> {
  if (!isNative() || !cloudAvailable || !crashlyticsEnabled() || isEmulatorMode()) return
  try {
    const { FirebaseCrashlytics } = await import('@capacitor-firebase/crashlytics')
    const offeringSafe = flags.offeringId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'default'
    const calls = [
      FirebaseCrashlytics.setCustomKey({ key: 'rc_billing_enforced', value: flags.billingEnforced, type: 'boolean' }),
      FirebaseCrashlytics.setCustomKey({ key: 'rc_offering', value: offeringSafe, type: 'string' }),
      FirebaseCrashlytics.setCustomKey({ key: 'rc_cloud_sync', value: flags.cloudSyncEnabled, type: 'boolean' }),
      FirebaseCrashlytics.setCustomKey({ key: 'rc_cloud_readonly', value: flags.cloudReadonly, type: 'boolean' }),
    ]
    if (typeof flags.appBuild === 'number' && Number.isSafeInteger(flags.appBuild) && flags.appBuild > 0) {
      calls.push(FirebaseCrashlytics.setCustomKey({ key: 'app_build', value: flags.appBuild, type: 'int' }))
    }
    await Promise.allSettled(calls)
  } catch {
    // Optional telemetry; never throw.
  }
}

export async function setCrashlyticsAppBuild(appBuild: number | null): Promise<void> {
  if (!isNative() || !cloudAvailable || !crashlyticsEnabled() || isEmulatorMode()) return
  if (typeof appBuild !== 'number' || !Number.isSafeInteger(appBuild) || appBuild <= 0) return
  try {
    const { FirebaseCrashlytics } = await import('@capacitor-firebase/crashlytics')
    await FirebaseCrashlytics.setCustomKey({ key: 'app_build', value: appBuild, type: 'int' })
  } catch {
    // Optional telemetry; never throw.
  }
}

function updateNativeCrashlytics(): Promise<void> {
  nativeConfiguration = nativeConfiguration.then(async () => {
    try {
      const { FirebaseCrashlytics } = await import('@capacitor-firebase/crashlytics')
      const enabled = crashlyticsEnabled()
      await FirebaseCrashlytics.setEnabled({ enabled })
      if (!enabled || !crashlyticsEnabled()) return
      await Promise.allSettled([
        FirebaseCrashlytics.setCustomKey({ key: 'app_version', value: safeAppVersion(), type: 'string' }),
        FirebaseCrashlytics.setCustomKey({ key: 'platform', value: currentPlatform(), type: 'string' }),
      ])
    } catch {
      // Plugin may be absent in offline iOS builds without GoogleService-Info.plist.
    }
  })
  return nativeConfiguration
}

function installCrashListeners(): () => void {
  if (typeof window === 'undefined') return () => {}
  const onError = (event: ErrorEvent) => {
    void recordCrashError(event.error ?? event.message, { source: 'window_error' })
  }
  const onRejection = (event: PromiseRejectionEvent) => {
    void recordCrashError(event.reason, { source: 'unhandled_rejection' })
  }
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}

function updateCrashListeners(enabled: boolean): void {
  listenersCleanup?.()
  listenersCleanup = enabled ? installCrashListeners() : null
}

/**
 * Starts Crashlytics once near app root:
 * - Web: official Firebase Crashlytics Web SDK (`firebase/crashlytics`).
 * - Android & iOS: `@capacitor-firebase/crashlytics` and the same JavaScript error bridge.
 */
export function initializeCrashlytics(): () => void {
  if (!cloudAvailable || isEmulatorMode()) return () => {}
  const enabled = crashlyticsEnabled()
  updateCrashListeners(enabled)
  if (isNative()) void updateNativeCrashlytics()
  else if (enabled) void initWebCrashlytics()
  return () => updateCrashListeners(false)
}

export async function setCrashlyticsEnabled(enabled: boolean): Promise<void> {
  try {
    globalThis.localStorage?.setItem(PREF_KEY, enabled ? '1' : '0')
  } catch {
    // Ignore restricted storage modes.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CRASHLYTICS_UPDATED))
  }
  if (!cloudAvailable || isEmulatorMode()) return
  const permitted = crashlyticsEnabled()
  updateCrashListeners(permitted)
  if (isNative()) await updateNativeCrashlytics()
  else if (permitted) await initWebCrashlytics()
}

/** Reports the error class and bundled code locations. Raw messages and stack text stay on the device. */
export async function recordCrashError(
  error: unknown,
  context?: { source?: CrashSource },
): Promise<void> {
  if (!cloudAvailable || !crashlyticsEnabled() || isEmulatorMode()) return

  const name = crashErrorName(error)
  const source = context?.source ?? 'app'

  try {
    const frames = parseAssetFrames(error)
    if (isNative()) {
      await nativeConfiguration
      const { FirebaseCrashlytics } = await import('@capacitor-firebase/crashlytics')
      if (!crashlyticsEnabled()) return
      await FirebaseCrashlytics.recordException({
        message: `[${source}] ${name}`,
        ...(frames.length ? { stacktrace: frames.map(({ fileName, lineNumber }) => ({ fileName, lineNumber })) } : {}),
      })
      return
    }

    if (!webInstance || !webSdk) await initWebCrashlytics()
    if (!webInstance || !webSdk || !crashlyticsEnabled()) return
    const report = new Error(name)
    report.name = name
    report.stack = [name, ...frames.map(({ fileName, lineNumber, column }) => `    at ${fileName}:${lineNumber}:${column}`)].join('\n')
    webSdk.recordError(webInstance, report, {
      source,
      platform: 'web',
      app_version: safeAppVersion(),
    })
  } catch {
    // Never let telemetry throw inside error handlers.
  }
}

/** @internal Test helper to reset module state between unit tests. */
export function _resetCrashlyticsForTests(): void {
  listenersCleanup?.()
  listenersCleanup = null
  webSdk = null
  webInstance = null
  nativeConfiguration = Promise.resolve()
}
