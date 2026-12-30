import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { isAndroid, isNative } from './index'

export type AndroidUpdateMode = 'flexible' | 'immediate'

interface NetaAppUpdatePluginInterface {
  startUpdate: (options: { mode: AndroidUpdateMode }) => Promise<{ started?: boolean; downloaded?: boolean }>
  completeFlexibleUpdate: () => Promise<void>
  addListener: (
    eventName: 'updateDownloaded',
    listenerFunc: () => void,
  ) => Promise<PluginListenerHandle>
}

const NetaAppUpdate = registerPlugin<NetaAppUpdatePluginInterface>('NetaAppUpdate')

/**
 * Attempts Google Play native In-App Update (FLEXIBLE for soft, IMMEDIATE for hard).
 * Returns `{ started: false }` cleanly on web, iOS, or sideloaded builds so callers
 * can fall back to the official store URL.
 */
export async function startAndroidInAppUpdate(
  mode: AndroidUpdateMode,
): Promise<{ started: boolean; downloaded: boolean }> {
  if (!isNative() || !isAndroid()) return { started: false, downloaded: false }
  try {
    const result = await NetaAppUpdate.startUpdate({ mode })
    return {
      started: result?.started === true,
      downloaded: result?.downloaded === true,
    }
  } catch {
    return { started: false, downloaded: false }
  }
}

export async function completeAndroidFlexibleUpdate(): Promise<void> {
  if (!isNative() || !isAndroid()) return
  try {
    await NetaAppUpdate.completeFlexibleUpdate()
  } catch { /* Safe no-op */ }
}

export async function onAndroidUpdateDownloaded(listener: () => void): Promise<() => void> {
  if (!isNative() || !isAndroid()) return () => {}
  try {
    const handle = await NetaAppUpdate.addListener('updateDownloaded', listener)
    return () => { void handle.remove() }
  } catch {
    return () => {}
  }
}
