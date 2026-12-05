import { useEffect } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { defaultReminders } from '../domain/reminders'
import { isAndroid } from '../platform'
import { initializeProductAnalytics } from '../platform/analytics'
import { PUSH_TOKEN_UPDATED, syncCloudPush } from '../platform/push'
import { useAuthSync, useFinancialData } from '../store/AppStore'

export function useCloudServices(): void {
  const { authUser, authReady, sync, sessionBusy } = useAuthSync()
  const { hydrated, settings } = useFinancialData()
  useEffect(() => { void initializeProductAnalytics() }, [])
  const uid = !sessionBusy && authUser && !authUser.isAnonymous ? authUser.uid : null
  const syncReady = sync.lastSyncedAt !== null && sync.pending === 0 && sync.status !== 'decision' && sync.status !== 'error'
  useEffect(() => {
    if (!hydrated || !authReady || !isAndroid() || sessionBusy) return
    const refresh = () => { void syncCloudPush(uid, settings.reminders ?? defaultReminders, syncReady) }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener(PUSH_TOKEN_UPDATED, refresh)
    let disposed = false
    let remove: (() => void) | undefined
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => { if (isActive) refresh() }).then((handle) => {
      if (disposed) void handle.remove()
      else remove = () => { void handle.remove() }
    })
    return () => {
      disposed = true; remove?.()
      window.removeEventListener('online', refresh)
      window.removeEventListener(PUSH_TOKEN_UPDATED, refresh)
    }
  }, [hydrated, authReady, uid, settings.reminders, syncReady, sessionBusy])
}
