import { cloudAvailable } from '../firebase/available'
import { measureOperation } from './diagnostics'
import { syncCrashlyticsRemoteFlags } from './crashlytics'
import {
  DEFAULT_REMOTE_OPS_CONFIG,
  parseRemoteOpsConfig,
  REMOTE_CONFIG_DEFAULTS,
  type RemoteOpsConfig,
  type RuntimeFlags,
} from './remoteConfigSchema'

type RemoteConfigSdk = typeof import('firebase/remote-config')
type RemoteConfigInstance = import('firebase/remote-config').RemoteConfig

export type RemoteConfigStatus = 'idle' | 'ready' | 'offline' | 'unavailable'

export interface RemoteConfigSnapshot {
  status: RemoteConfigStatus
  activatedCache: boolean
  values: Record<string, string>
  remoteKeys: ReadonlySet<string>
  ops: RemoteOpsConfig
}

type Listener = (snapshot: RemoteConfigSnapshot) => void

const DEFAULT_FETCH_INTERVAL_MS = 60 * 60 * 1000
const DEFAULT_FETCH_TIMEOUT_MS = 8000

const ALL_KEYS = Object.keys(REMOTE_CONFIG_DEFAULTS)

function buildDefaultValues(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(REMOTE_CONFIG_DEFAULTS)) {
    out[k] = String(v)
  }
  return out
}

let sdk: RemoteConfigSdk | null = null
let instance: RemoteConfigInstance | null = null
let initPromise: Promise<void> | null = null
let inFlightRefresh: Promise<RemoteConfigSnapshot> | null = null
let unsubscribeRealtime: (() => void) | null = null
let currentSnapshot: RemoteConfigSnapshot = {
  status: 'idle',
  activatedCache: false,
  values: buildDefaultValues(),
  remoteKeys: new Set<string>(),
  ops: DEFAULT_REMOTE_OPS_CONFIG,
}
const listeners = new Set<Listener>()

function notify(next: RemoteConfigSnapshot): void {
  currentSnapshot = next
  if (next.status === 'ready') {
    void syncCrashlyticsRemoteFlags({
      billingEnforced: next.values.billing_enforcement_enabled === 'true',
      offeringId: next.values.paywall_offering_id || 'default',
      cloudSyncEnabled: next.ops.flags.cloudSyncEnabled,
      cloudReadonly: next.ops.flags.cloudReadonlyMode,
    })
  }
  for (const listener of listeners) {
    try {
      listener(next)
    } catch { /* Never let one subscriber break others. */ }
  }
}

function readSnapshotFromInstance(status: RemoteConfigStatus, activatedCache: boolean): RemoteConfigSnapshot {
  if (!sdk || !instance) {
    return { ...currentSnapshot, status, activatedCache }
  }
  const values: Record<string, string> = {}
  const remoteKeys = new Set<string>()
  for (const key of ALL_KEYS) {
    values[key] = sdk.getString(instance, key)
    if (sdk.getValue(instance, key).getSource() === 'remote') {
      remoteKeys.add(key)
    }
  }
  return {
    status,
    activatedCache,
    values,
    remoteKeys,
    ops: parseRemoteOpsConfig(values),
  }
}

async function ensureInitialized(): Promise<boolean> {
  if (instance && sdk) return true
  if (!cloudAvailable || (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)) {
    notify({ ...currentSnapshot, status: 'unavailable' })
    return false
  }
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const remoteSdk = await import('firebase/remote-config')
        if (!(await remoteSdk.isSupported())) {
          notify({ ...currentSnapshot, status: 'unavailable' })
          return
        }
        const { getFirebaseApp } = await import('../firebase/config')
        const remote = remoteSdk.getRemoteConfig(getFirebaseApp())
        remote.settings = {
          minimumFetchIntervalMillis: DEFAULT_FETCH_INTERVAL_MS,
          fetchTimeoutMillis: DEFAULT_FETCH_TIMEOUT_MS,
        }
        remote.defaultConfig = { ...REMOTE_CONFIG_DEFAULTS }
        await remoteSdk.ensureInitialized(remote)
        sdk = remoteSdk
        instance = remote
        // Emit previously activated values immediately before network fetch.
        notify(readSnapshotFromInstance('ready', true))

        unsubscribeRealtime = remoteSdk.onConfigUpdate(remote, {
          next: () => {
            if (!sdk || !instance) return
            void sdk.activate(instance)
              .then(() => notify(readSnapshotFromInstance('ready', false)))
              .catch(() => notify({ ...currentSnapshot, status: 'offline' }))
          },
          error: () => notify({ ...currentSnapshot, status: 'offline' }),
          complete: () => notify({ ...currentSnapshot, status: 'offline' }),
        })
      } catch {
        notify({ ...currentSnapshot, status: 'offline' })
      }
    })()
  }
  await initPromise
  return Boolean(instance && sdk)
}

/**
 * Performs a single deduplicated fetchAndActivate across the entire application.
 * Safe to call from UpdateGate, BillingContext, and resume handlers.
 */
export async function refreshRemoteConfig(bypassCache = false): Promise<RemoteConfigSnapshot> {
  if (inFlightRefresh && !bypassCache) return inFlightRefresh
  const promise = (async () => {
    const ok = await ensureInitialized()
    if (!ok || !sdk || !instance) return currentSnapshot
    const prevSettings = instance.settings
    try {
      if (bypassCache) {
        instance.settings = { ...prevSettings, minimumFetchIntervalMillis: 0 }
      }
      await measureOperation('update_check', () => sdk!.fetchAndActivate(instance!))
      const next = readSnapshotFromInstance('ready', false)
      notify(next)
      return next
    } catch {
      const offline = { ...currentSnapshot, status: 'offline' as const }
      notify(offline)
      return offline
    } finally {
      if (bypassCache && instance) {
        instance.settings = prevSettings
      }
    }
  })()
  const tracked = promise.finally(() => {
    if (inFlightRefresh === tracked) inFlightRefresh = null
  })
  inFlightRefresh = tracked
  return tracked
}

export function subscribeRemoteConfig(listener: Listener): () => void {
  listeners.add(listener)
  if (currentSnapshot.status !== 'idle') {
    listener(currentSnapshot)
  }
  void refreshRemoteConfig(false)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      unsubscribeRealtime?.()
      unsubscribeRealtime = null
      initPromise = null
      inFlightRefresh = null
      instance = null
      sdk = null
      currentSnapshot = {
        status: 'idle',
        activatedCache: false,
        values: buildDefaultValues(),
        remoteKeys: new Set<string>(),
        ops: DEFAULT_REMOTE_OPS_CONFIG,
      }
    }
  }
}

export function getRemoteConfigSnapshot(): RemoteConfigSnapshot {
  return currentSnapshot
}

export function getRemoteRuntimeFlags(): RuntimeFlags {
  return currentSnapshot.ops.flags
}

/** @internal Test helper to reset singleton state between unit tests. */
export function _resetRemoteConfigForTests(): void {
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  sdk = null
  instance = null
  initPromise = null
  inFlightRefresh = null
  listeners.clear()
  currentSnapshot = {
    status: 'idle',
    activatedCache: false,
    values: buildDefaultValues(),
    remoteKeys: new Set<string>(),
    ops: DEFAULT_REMOTE_OPS_CONFIG,
  }
}
