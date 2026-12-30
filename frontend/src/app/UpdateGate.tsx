import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Download, RefreshCw } from 'lucide-react'
import { initialUpdateState, watchUpdates, type UpdateState } from '../platform/updates'
import { dismissSoftUpdate, resolvePolicyVersions, softUpdateDismissed } from '../platform/updatesPolicy'
import { setBackInterceptor } from '../platform/native'
import {
  completeAndroidFlexibleUpdate,
  onAndroidUpdateDownloaded,
  startAndroidInAppUpdate,
} from '../platform/nativeUpdate'
import { DEFAULT_REMOTE_OPS_CONFIG, type RemoteOpsConfig } from '../platform/remoteConfigSchema'
import { useDerivedAnalytics, useFinancialData } from '../store/AppStore'
import { backupFileName, buildBackup } from '../store/backup'
import { todayKey } from '../core/date'
import { saveTextFile } from '../platform/files'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/primitives'
import { AccessScreen } from './AccessScreen'

export interface RuntimeOpsContextValue {
  ops: RemoteOpsConfig
  currentVersion: string | null
  currentBuild: number | null
  offlineBypassActive: boolean
  flexibleUpdateDownloaded: boolean
  completeFlexibleUpdate: () => Promise<void>
}

const RuntimeOpsContext = createContext<RuntimeOpsContextValue>({
  ops: DEFAULT_REMOTE_OPS_CONFIG,
  currentVersion: null,
  currentBuild: null,
  offlineBypassActive: false,
  flexibleUpdateDownloaded: false,
  completeFlexibleUpdate: async () => {},
})

export function useRuntimeOps(): RuntimeOpsContextValue {
  return useContext(RuntimeOpsContext)
}

function storeActionLabel(platform: UpdateState['platform']): string {
  if (platform === 'android') return 'Google Play’de güncelle'
  if (platform === 'ios') return 'App Store’da güncelle'
  return 'Şimdi güncelle'
}

export function UpdateGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UpdateState>(initialUpdateState)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [offlineBypass, setOfflineBypass] = useState(false)
  const [flexibleDownloaded, setFlexibleDownloaded] = useState(false)
  const [backupNotice, setBackupNotice] = useState<string | null>(null)
  const refresh = useRef<(() => Promise<void>) | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const financial = useFinancialData()
  const { overall } = useDerivedAnalytics()

  useEffect(() => {
    const watcher = watchUpdates(setState)
    refresh.current = watcher.refresh
    return () => {
      watcher.dispose()
      refresh.current = null
    }
  }, [])

  useEffect(() => {
    let cleanup: (() => void) | undefined
    void onAndroidUpdateDownloaded(() => setFlexibleDownloaded(true)).then((fn) => { cleanup = fn })
    return () => cleanup?.()
  }, [])

  const { policy, platform, updateUrl, ops } = state
  const allowOfflineInMaintenance = ops.flags.maintenanceAllowOffline
  const isMaintenance = Boolean(policy && state.decision === 'maintenance')
  const isMaintenanceBlocking = isMaintenance && !(allowOfflineInMaintenance && offlineBypass)
  const isHard = Boolean(updateUrl && state.decision === 'hard')
  const isBlocking = isMaintenanceBlocking || isHard
  const nativeHardPolicy = isHard && state.nativeBuildPolicy?.enabled ? state.nativeBuildPolicy : null
  const targetVersion = policy ? resolvePolicyVersions(policy, platform)?.latestVersion ?? policy.latestVersion : null
  const softVersion = !isBlocking && updateUrl && state.decision === 'soft' && targetVersion
    && dismissedVersion !== targetVersion && !softUpdateDismissed(localStorage, targetVersion)
    ? targetVersion : null

  useEffect(() => {
    if (!isMaintenance || !allowOfflineInMaintenance) setOfflineBypass(false)
  }, [isMaintenance, allowOfflineInMaintenance])

  useEffect(() => {
    if (!isBlocking) return
    heading.current?.focus()
    setBackInterceptor(() => true)
    return () => setBackInterceptor(null)
  }, [isBlocking, isMaintenanceBlocking])

  const runtimeValue = useMemo<RuntimeOpsContextValue>(() => ({
    ops,
    currentVersion: state.currentVersion,
    currentBuild: state.currentBuild,
    offlineBypassActive: isMaintenance && offlineBypass && allowOfflineInMaintenance,
    flexibleUpdateDownloaded: flexibleDownloaded,
    completeFlexibleUpdate: completeAndroidFlexibleUpdate,
  }), [ops, state.currentVersion, state.currentBuild, isMaintenance, offlineBypass, allowOfflineInMaintenance, flexibleDownloaded])

  const postpone = () => {
    if (!softVersion) return
    dismissSoftUpdate(localStorage, softVersion)
    setDismissedVersion(softVersion)
  }

  const retry = async () => {
    if (!refresh.current || retrying) return
    setRetrying(true)
    try {
      await refresh.current()
    } finally {
      setRetrying(false)
    }
  }

  const exportRescueBackup = async () => {
    setBackupNotice(null)
    try {
      const backup = buildBackup({ state: financial, overall, appVersion: __APP_VERSION__, period: 'all' })
      const text = JSON.stringify(backup, null, 2)
      const name = backupFileName('all', todayKey())
      const outcome = await saveTextFile(name, text, 'application/json')
      if (outcome === 'cancelled') {
        setBackupNotice(null)
      } else if (outcome === 'failed') {
        setBackupNotice('Yedek dosyası şu an oluşturulamadı.')
      } else {
        setBackupNotice(`Yedek kaydedildi: ${name}`)
      }
    } catch {
      setBackupNotice('Yedek dosyası şu an oluşturulamadı.')
    }
  }

  const triggerUpdate = async (mode: 'flexible' | 'immediate') => {
    if (!updateUrl) return
    if (platform === 'android') {
      const nativeResult = await startAndroidInAppUpdate(mode)
      if (nativeResult.downloaded) {
        setFlexibleDownloaded(true)
        await completeAndroidFlexibleUpdate()
        return
      }
      if (nativeResult.started) {
        if (mode === 'flexible') postpone()
        return
      }
    }
    if (new URL(updateUrl, window.location.href).origin === window.location.origin) {
      window.location.reload()
    } else {
      window.open(updateUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const retryAction = (primary = false) => (
    <Button variant={primary ? 'primary' : 'secondary'} disabled={retrying} aria-busy={retrying} onClick={() => void retry()}>
      <RefreshCw size={16} className={retrying ? 'motion-safe:animate-spin' : undefined} aria-hidden="true" />
      {retrying ? 'Kontrol ediliyor…' : 'Yeniden kontrol et'}
    </Button>
  )

  const hasLocalData = financial.transactions.length > 0 || financial.statements.length > 0

  if (isMaintenanceBlocking && policy) {
    return (
      <RuntimeOpsContext.Provider value={runtimeValue}>
        <AccessScreen title="Neta kısa süreli bakımda" headingRef={heading}>
          <p className="text-body text-muted">
            {policy.maintenanceMessage || 'Planlı bakım devam ediyor. Birazdan yeniden kontrol edebilirsin.'}
          </p>
          {retryAction(true)}
          {allowOfflineInMaintenance && (
            <Button variant="secondary" onClick={() => setOfflineBypass(true)}>
              Çevrimdışı devam et (salt-okunur)
            </Button>
          )}
        </AccessScreen>
      </RuntimeOpsContext.Provider>
    )
  }

  if (!updateUrl || (!isHard && !softVersion)) {
    return (
      <RuntimeOpsContext.Provider value={runtimeValue}>
        {children}
      </RuntimeOpsContext.Provider>
    )
  }

  const actionLabel = storeActionLabel(platform)
  const updateAction = platform === 'web' || platform === 'android' ? (
    <Button variant="primary" onClick={() => void triggerUpdate(isHard ? 'immediate' : 'flexible')}>
      {actionLabel} {platform !== 'web' && <ArrowUpRight size={16} aria-hidden="true" />}
    </Button>
  ) : (
    <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] bg-accent px-4 py-2 text-body font-medium text-[var(--text-inverse)] hover:bg-accent-hover"
      href={updateUrl} target={nativeHardPolicy ? undefined : '_blank'} rel="noopener noreferrer">
      {actionLabel} <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  )

  const versionInfo = (
    <dl className="grid grid-cols-2 gap-4 rounded-[var(--radius)] bg-sunken p-3.5">
      <div>
        <dt className="text-label text-muted">{nativeHardPolicy ? 'Yüklü derleme' : 'Yüklü sürüm'}</dt>
        <dd className="num text-body">{nativeHardPolicy ? state.currentBuild : state.currentVersion}</dd>
      </div>
      {(nativeHardPolicy || targetVersion) && (
        <div>
          <dt className="text-label text-muted">{nativeHardPolicy ? 'Gerekli derleme' : 'Yeni sürüm'}</dt>
          <dd className="num text-body">{nativeHardPolicy?.minimumBuild ?? targetVersion}</dd>
        </div>
      )}
    </dl>
  )

  if (isHard) {
    return (
      <RuntimeOpsContext.Provider value={runtimeValue}>
        <AccessScreen title="Devam etmek için Neta’yı güncelle" headingRef={heading}>
          <p className="text-body text-muted">{(nativeHardPolicy ? nativeHardPolicy.message : policy?.message) || 'Hesabına erişmek için Neta’nın güncel sürümünü yükle.'}</p>
          {versionInfo}
          {updateAction}
          {retryAction()}
          {hasLocalData && (
            <Button variant="ghost" onClick={() => void exportRescueBackup()}>
              <Download size={15} aria-hidden="true" /> Yerel JSON yedeğimi indir
            </Button>
          )}
          {backupNotice && (
            <p className="text-label text-muted" role="status">{backupNotice}</p>
          )}
          {state.status === 'offline' && (
            <p className="text-label text-muted" role="status">Güncellemek için internet bağlantını kontrol et.</p>
          )}
        </AccessScreen>
      </RuntimeOpsContext.Provider>
    )
  }

  return (
    <RuntimeOpsContext.Provider value={runtimeValue}>
      {children}
      <Modal open onClose={postpone} size="sm" title="Neta’nın yeni sürümü hazır"
        description={policy?.message || 'Yeni sürümü şimdi yükleyebilir veya daha sonra hatırlatılmasını seçebilirsin.'}
        footer={<><Button onClick={postpone}>Daha sonra</Button>{updateAction}</>}
      >
        {versionInfo}
      </Modal>
    </RuntimeOpsContext.Provider>
  )
}
