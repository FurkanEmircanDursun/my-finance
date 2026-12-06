import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { initialUpdateState, watchUpdates, type UpdateState } from '../platform/updates'
import { dismissSoftUpdate, resolvePolicyVersions, softUpdateDismissed } from '../platform/updatesPolicy'
import { setBackInterceptor } from '../platform/native'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/primitives'
import { AccessScreen } from './AccessScreen'

function storeActionLabel(platform: UpdateState['platform']): string {
  if (platform === 'android') return 'Google Play’de güncelle'
  if (platform === 'ios') return 'App Store’da güncelle'
  return 'Şimdi güncelle'
}

export function UpdateGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UpdateState>(initialUpdateState)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const refresh = useRef<(() => Promise<void>) | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const watcher = watchUpdates(setState)
    refresh.current = watcher.refresh
    return () => {
      watcher.dispose()
      refresh.current = null
    }
  }, [])

  const { policy, platform, updateUrl } = state
  const isMaintenance = Boolean(policy && state.decision === 'maintenance')
  const isHard = Boolean(updateUrl && state.decision === 'hard')
  const isBlocking = isMaintenance || isHard
  const nativeHardPolicy = isHard && state.nativeBuildPolicy?.enabled ? state.nativeBuildPolicy : null
  const targetVersion = policy ? resolvePolicyVersions(policy, platform)?.latestVersion ?? policy.latestVersion : null
  const softVersion = !isBlocking && updateUrl && state.decision === 'soft' && targetVersion
    && dismissedVersion !== targetVersion && !softUpdateDismissed(localStorage, targetVersion)
    ? targetVersion : null

  useEffect(() => {
    if (!isBlocking) return
    heading.current?.focus()
    setBackInterceptor(() => true)
    return () => setBackInterceptor(null)
  }, [isBlocking, isMaintenance])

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
  const retryAction = (primary = false) => (
    <Button variant={primary ? 'primary' : 'secondary'} disabled={retrying} aria-busy={retrying} onClick={() => void retry()}>
      <RefreshCw size={16} className={retrying ? 'motion-safe:animate-spin' : undefined} aria-hidden="true" />
      {retrying ? 'Kontrol ediliyor…' : 'Yeniden kontrol et'}
    </Button>
  )

  if (isMaintenance && policy) {
    return (
      <AccessScreen title="Neta kısa süreli bakımda" headingRef={heading}>
        <p className="text-body text-muted">
          {policy.maintenanceMessage || 'Planlı bakım devam ediyor. Birazdan yeniden kontrol edebilirsin.'}
        </p>
        {retryAction(true)}
      </AccessScreen>
    )
  }

  if (!updateUrl || (!isHard && !softVersion)) return <>{children}</>

  const update = () => {
    if (new URL(updateUrl, window.location.href).origin === window.location.origin) window.location.reload()
    else window.open(updateUrl, '_blank', 'noopener,noreferrer')
  }

  const actionLabel = storeActionLabel(platform)
  const updateAction = platform === 'web' ? (
    <Button variant="primary" onClick={update}>{actionLabel}</Button>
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
      <AccessScreen title="Devam etmek için Neta’yı güncelle" headingRef={heading}>
        <p className="text-body text-muted">{(nativeHardPolicy ? nativeHardPolicy.message : policy?.message) || 'Hesabına erişmek için Neta’nın güncel sürümünü yükle.'}</p>
        {versionInfo}
        {updateAction}
        {retryAction()}
        {state.status === 'offline' && (
          <p className="text-label text-muted" role="status">Güncellemek için internet bağlantını kontrol et.</p>
        )}
      </AccessScreen>
    )
  }

  return (
    <>
      {children}
      <Modal open onClose={postpone} size="sm" title="Neta’nın yeni sürümü hazır"
        description={policy?.message || 'Yeni sürümü şimdi yükleyebilir veya daha sonra hatırlatılmasını seçebilirsin.'}
        footer={<><Button onClick={postpone}>Daha sonra</Button>{updateAction}</>}
      >
        {versionInfo}
      </Modal>
    </>
  )
}
