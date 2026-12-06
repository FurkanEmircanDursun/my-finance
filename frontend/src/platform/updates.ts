import { cloudAvailable } from '../firebase/available'
import { isNative, isAndroid } from './index'
import { measureOperation } from './diagnostics'
import {
  cacheNativeBuildPolicy, cacheUpdatePolicy, compareVersions, parseNativeBuildNumber, parseNativeBuildPolicy,
  parseUpdatePolicy, readCachedNativeBuildPolicy, readCachedUpdatePolicy, resolveUpdateUrl, updateDecision,
  type NativeBuildPolicy, type UpdateDecision, type UpdatePolicy, type UpdatePlatform,
} from './updatesPolicy'

export interface UpdateState {
  currentVersion: string | null
  currentBuild: number | null
  platform: UpdatePlatform
  updateUrl: string | null
  policy: UpdatePolicy | null
  nativeBuildPolicy: NativeBuildPolicy | null
  decision: UpdateDecision
  status: 'checking' | 'ready' | 'offline' | 'unavailable' | 'invalid'
}

export const initialUpdateState: UpdateState = {
  currentVersion: null, currentBuild: null, platform: 'web', updateUrl: null,
  policy: null, nativeBuildPolicy: null, decision: 'none', status: 'checking',
}

async function installedVersion(platform: UpdatePlatform): Promise<Pick<UpdateState, 'currentVersion' | 'currentBuild'>> {
  if (platform !== 'web') {
    try {
      const { App } = await import('@capacitor/app')
      const info = await App.getInfo()
      return {
        currentVersion: compareVersions(info.version, info.version) === null ? null : info.version,
        currentBuild: parseNativeBuildNumber(info.build),
      }
    } catch { return { currentVersion: null, currentBuild: null } }
  }
  return { currentVersion: compareVersions(__APP_VERSION__, __APP_VERSION__) === null ? null : __APP_VERSION__, currentBuild: null }
}

/** Fetches only deployment policy, never financial fields, account identifiers or documents. */
export function watchUpdates(onChange: (state: UpdateState) => void): { refresh: () => Promise<void>; dispose: () => void } {
  let disposed = false
  const platform: UpdatePlatform = isNative() ? (isAndroid() ? 'android' : 'ios') : 'web'
  let current = { ...initialUpdateState, platform }
  let remote: import('firebase/remote-config').RemoteConfig | undefined
  let sdk: typeof import('firebase/remote-config') | undefined
  let unsubscribe: (() => void) | undefined
  let removeResumeListener: (() => Promise<void>) | undefined
  let inFlight: Promise<void> | undefined

  const publish = (patch: Partial<UpdateState>) => {
    if (disposed) return
    const next = { ...current, ...patch }
    const legacyDecision = updateDecision(next.currentVersion, next.policy, platform)
    const nativePolicy = next.nativeBuildPolicy
    const needsNativeUpdate = nativePolicy?.enabled && next.currentBuild !== null && next.currentBuild < nativePolicy.minimumBuild
    if (platform === 'web' || legacyDecision === 'maintenance' || legacyDecision === 'soft') {
      next.decision = legacyDecision
      next.updateUrl = next.policy ? resolveUpdateUrl(next.policy, platform) : null
    } else {
      next.decision = 'none'
      next.updateUrl = null
    }
    if (needsNativeUpdate && legacyDecision !== 'maintenance') {
      next.decision = 'hard'
      next.updateUrl = nativePolicy.storeUrl
    }
    current = next
    onChange(current)
  }
  const acceptPolicy = (activatedCache = false) => {
    if (!remote || !sdk || disposed) return
    const remoteConfig = remote, remoteSdk = sdk
    const get = (key: string) => remoteSdk.getString(remoteConfig, key)
    const isRemote = (key: string) => remoteSdk.getValue(remoteConfig, key).getSource() === 'remote'
    const patch: Partial<UpdateState> = { status: 'ready' }
    if (!activatedCache || isRemote('min_required_version')) {
      const policy = parseUpdatePolicy({
        min_required_version: get('min_required_version'),
        latest_version: get('latest_version'),
        min_required_version_android: get('min_required_version_android'),
        latest_version_android: get('latest_version_android'),
        min_required_version_ios: get('min_required_version_ios'),
        latest_version_ios: get('latest_version_ios'),
        update_url: get('update_url'),
        update_url_android: get('update_url_android'),
        update_url_ios: get('update_url_ios'),
        update_message: get('update_message'),
        maintenance_mode: get('maintenance_mode'),
        maintenance_message: get('maintenance_message'),
      })
      if (policy) {
        if (typeof localStorage !== 'undefined') cacheUpdatePolicy(localStorage, policy)
        patch.policy = policy
      } else patch.status = 'invalid'
    }
    if (platform !== 'web' && (!activatedCache || isRemote(`force_update_enabled_${platform}`))) {
      const policy = parseNativeBuildPolicy({
        enabled: get(`force_update_enabled_${platform}`),
        minimumBuild: get(`min_required_build_${platform}`),
        storeUrl: get(`force_update_url_${platform}`),
        message: get(`force_update_message_${platform}`),
      }, platform)
      if (policy) {
        if (typeof localStorage !== 'undefined') cacheNativeBuildPolicy(localStorage, platform, policy)
        patch.nativeBuildPolicy = policy
      } else patch.status = 'invalid'
    }
    if (!activatedCache || patch.policy || patch.nativeBuildPolicy) publish(patch)
  }
  const refreshRemote = async (bypassCache = false) => {
    if (!remote || !sdk || disposed) return
    const remoteConfig = remote, remoteSdk = sdk
    const settings = remoteConfig.settings
    try {
      if (bypassCache) remoteConfig.settings = { ...settings, minimumFetchIntervalMillis: 0 }
      await measureOperation('update_check', () => remoteSdk.fetchAndActivate(remoteConfig))
      acceptPolicy()
    } catch { publish({ status: 'offline' }) }
    finally { if (bypassCache) remoteConfig.settings = settings }
  }
  const initialize = async () => {
    const installed = await installedVersion(platform)
    if (disposed) return
    publish({
      ...installed,
      policy: typeof localStorage !== 'undefined' ? readCachedUpdatePolicy(localStorage) : null,
      nativeBuildPolicy: platform !== 'web' && typeof localStorage !== 'undefined' ? readCachedNativeBuildPolicy(localStorage, platform) : null,
    })
    if (disposed) return
    if (!cloudAvailable || (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)) {
      publish({ status: 'unavailable' })
      return
    }
    try {
      sdk = await import('firebase/remote-config')
      if (disposed) return
      if (!await sdk.isSupported()) { publish({ status: 'unavailable' }); return }
      const { getFirebaseApp } = await import('../firebase/config')
      if (disposed) return
      remote = sdk.getRemoteConfig(getFirebaseApp())
      remote.settings = { minimumFetchIntervalMillis: 60 * 60 * 1000, fetchTimeoutMillis: 8000 }
      remote.defaultConfig = {
        min_required_version: '0.0.0',
        latest_version: '0.0.0',
        min_required_version_android: '',
        latest_version_android: '',
        min_required_version_ios: '',
        latest_version_ios: '',
        update_url: '',
        update_url_android: '',
        update_url_ios: '',
        update_message: '',
        maintenance_mode: 'false',
        maintenance_message: '',
        force_update_enabled_android: false,
        min_required_build_android: 0,
        force_update_url_android: '',
        force_update_message_android: '',
        force_update_enabled_ios: false,
        min_required_build_ios: 0,
        force_update_url_ios: '',
        force_update_message_ios: '',
      }
      await sdk.ensureInitialized(remote)
      if (disposed) return
      // A previously activated remote policy is useful even before today's fetch.
      acceptPolicy(true)
      await refreshRemote()
      if (disposed) return
      unsubscribe = sdk.onConfigUpdate(remote, {
        next: () => {
          if (!sdk || !remote || disposed) return
          void sdk.activate(remote).then(() => { if (!disposed) acceptPolicy() }).catch(() => publish({ status: 'offline' }))
        },
        error: () => publish({ status: 'offline' }),
        complete: () => { publish({ status: 'offline' }) },
      })
    } catch { publish({ status: 'offline' }) }
  }
  const ready = initialize()
  const refresh = (bypassCache = false) => {
    if (inFlight) return inFlight
    inFlight = ready.then(async () => {
      if (disposed) return
      if (platform !== 'web') {
        const installed = await installedVersion(platform)
        if (installed.currentBuild !== null || installed.currentVersion !== null) publish(installed)
      }
      await refreshRemote(bypassCache)
    }).finally(() => { inFlight = undefined })
    return inFlight
  }
  const onResumeOrOnline = () => { void refresh(current.decision === 'hard' || current.decision === 'maintenance') }
  const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
  window.addEventListener('online', onResumeOrOnline)
  if (platform === 'web') document.addEventListener('visibilitychange', onVisible)
  else {
    void import('@capacitor/app').then(async ({ App }) => {
      if (disposed) return
      const handle = await App.addListener('resume', onResumeOrOnline)
      if (disposed) await handle.remove()
      else removeResumeListener = () => handle.remove()
    }).catch(() => {
      if (!disposed) document.addEventListener('visibilitychange', onVisible)
    })
  }
  return {
    refresh: () => refresh(true),
    dispose: () => {
      disposed = true
      unsubscribe?.()
      void removeResumeListener?.().catch(() => {})
      window.removeEventListener('online', onResumeOrOnline)
      document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
