import { isNative, isAndroid } from './index'
import { refreshRemoteConfig, subscribeRemoteConfig, type RemoteConfigSnapshot } from './remoteConfig'
import { DEFAULT_REMOTE_OPS_CONFIG, type RemoteOpsConfig } from './remoteConfigSchema'
import { setCrashlyticsAppBuild } from './crashlytics'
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
  ops: RemoteOpsConfig
  decision: UpdateDecision
  status: 'checking' | 'ready' | 'offline' | 'unavailable' | 'invalid'
}

export const initialUpdateState: UpdateState = {
  currentVersion: null, currentBuild: null, platform: 'web', updateUrl: null,
  policy: null, nativeBuildPolicy: null, ops: DEFAULT_REMOTE_OPS_CONFIG, decision: 'none', status: 'checking',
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

/** Fetches only deployment policy via the centralized Remote Config hub, never financial fields or PII. */
export function watchUpdates(onChange: (state: UpdateState) => void): { refresh: () => Promise<void>; dispose: () => void } {
  let disposed = false
  const platform: UpdatePlatform = isNative() ? (isAndroid() ? 'android' : 'ios') : 'web'
  let current: UpdateState = { ...initialUpdateState, platform }
  let unsubscribeRc: (() => void) | undefined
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

  const acceptSnapshot = (snapshot: RemoteConfigSnapshot) => {
    if (disposed) return
    if (snapshot.status === 'unavailable' || snapshot.status === 'offline') {
      publish({ status: snapshot.status, ops: snapshot.ops })
      return
    }
    if (snapshot.status !== 'ready') return
    const { values, remoteKeys, activatedCache } = snapshot
    const get = (key: string) => values[key] ?? ''
    const isRemote = (key: string) => remoteKeys.has(key)
    const patch: Partial<UpdateState> = { status: 'ready', ops: snapshot.ops }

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
      } else {
        patch.status = 'invalid'
      }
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
      } else {
        patch.status = 'invalid'
      }
    }

    if (!activatedCache || patch.policy || patch.nativeBuildPolicy) {
      publish(patch)
    } else {
      publish({ ops: snapshot.ops })
    }
  }

  const initialize = async () => {
    const installed = await installedVersion(platform)
    if (disposed) return
    if (installed.currentBuild !== null) {
      void setCrashlyticsAppBuild(installed.currentBuild)
    }
    publish({
      ...installed,
      policy: typeof localStorage !== 'undefined' ? readCachedUpdatePolicy(localStorage) : null,
      nativeBuildPolicy: platform !== 'web' && typeof localStorage !== 'undefined' ? readCachedNativeBuildPolicy(localStorage, platform) : null,
    })
    if (disposed) return
    unsubscribeRc = subscribeRemoteConfig(acceptSnapshot)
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
      await refreshRemoteConfig(bypassCache)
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
      unsubscribeRc?.()
      void removeResumeListener?.().catch(() => {})
      window.removeEventListener('online', onResumeOrOnline)
      document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
