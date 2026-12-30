import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowUpRight, CloudOff, Download, Info, Sparkles, X } from 'lucide-react'
import { clsx } from 'clsx'
import { useRuntimeOps } from './UpdateGate'
import {
  dismissAnnouncement,
  isAnnouncementActive,
  markWhatsNewSeen,
  shouldShowWhatsNew,
} from '../platform/remoteConfigSchema'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/primitives'

export function RuntimeBanners({ covered }: { covered: boolean }) {
  const {
    ops,
    currentVersion,
    currentBuild,
    offlineBypassActive,
    flexibleUpdateDownloaded,
    completeFlexibleUpdate,
  } = useRuntimeOps()

  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null)
  const [whatsNewOpen, setWhatsNewOpen] = useState(false)
  const [restarting, setRestarting] = useState(false)

  const announcement = ops.announcement
  const showAnnouncement = Boolean(
    announcement &&
    dismissedBannerId !== announcement.id &&
    isAnnouncementActive(announcement, currentBuild),
  )

  const showReadonly = ops.flags.cloudReadonlyMode || offlineBypassActive
  const readonlyText =
    ops.flags.cloudReadonlyMessage ||
    'Bulut eşitleme geçici olarak salt-okunur modda; verilerin cihazında güvende.'

  useEffect(() => {
    if (shouldShowWhatsNew(ops.whatsNew, currentVersion, currentBuild)) {
      setWhatsNewOpen(true)
    }
  }, [ops.whatsNew, currentVersion, currentBuild])

  const closeWhatsNew = () => {
    if (currentVersion) markWhatsNewSeen(currentVersion)
    setWhatsNewOpen(false)
  }

  const handleRestartUpdate = async () => {
    if (restarting) return
    setRestarting(true)
    try {
      await completeFlexibleUpdate()
    } finally {
      setRestarting(false)
    }
  }

  const handleDismissAnnouncement = () => {
    if (!announcement) return
    dismissAnnouncement(announcement.id)
    setDismissedBannerId(announcement.id)
  }

  const hasBanners = flexibleUpdateDownloaded || showReadonly || showAnnouncement
  if (!hasBanners && !whatsNewOpen) return null

  return (
    <>
      {hasBanners && (
        <div
          className="mx-auto w-full max-w-app space-y-2.5 px-4 pt-3"
          aria-hidden={covered || undefined}
          ref={(element) => element?.toggleAttribute('inert', covered)}
        >
          {flexibleUpdateDownloaded && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-accent-border bg-accent-soft px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-2.5 text-accent-text">
                <Download size={16} className="shrink-0" aria-hidden="true" />
                <p className="text-label font-medium">
                  Neta’nın yeni sürümü indirildi. Uygulamayı yenilemek için yeniden başlatabilirsin.
                </p>
              </div>
              <Button
                size="sm"
                variant="primary"
                disabled={restarting}
                onClick={() => void handleRestartUpdate()}
              >
                {restarting ? 'Yenileniyor…' : 'Şimdi yeniden başlat'}
              </Button>
            </div>
          )}

          {showReadonly && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-warning/35 bg-warning-soft/50 px-4 py-3 text-ink"
            >
              <CloudOff size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
              <p className="text-label leading-relaxed text-ink">{readonlyText}</p>
            </div>
          )}

          {showAnnouncement && announcement && (
            <div
              role="status"
              className={clsx(
                'flex items-start gap-3 rounded-[var(--radius-lg)] border px-4 py-3.5',
                announcement.severity === 'warning'
                  ? 'border-warning/35 bg-warning-soft/50 text-ink'
                  : 'border-accent-border bg-accent-soft text-accent-text',
              )}
            >
              {announcement.severity === 'warning' ? (
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
              ) : (
                <Info size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-body font-medium">{announcement.title}</p>
                <p className="text-label leading-relaxed opacity-90">{announcement.body}</p>
                {announcement.ctaUrl && announcement.ctaLabel && (
                  <a
                    href={announcement.ctaUrl}
                    target={announcement.ctaUrl.startsWith('/') ? undefined : '_blank'}
                    rel={announcement.ctaUrl.startsWith('/') ? undefined : 'noopener noreferrer'}
                    className="mt-1 inline-flex min-h-9 items-center gap-1 text-label font-semibold underline underline-offset-2"
                  >
                    {announcement.ctaLabel}
                    {!announcement.ctaUrl.startsWith('/') && <ArrowUpRight size={13} aria-hidden="true" />}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={handleDismissAnnouncement}
                aria-label="Duyuruyu kapat"
                className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {whatsNewOpen && ops.whatsNew && (
        <Modal
          open
          onClose={closeWhatsNew}
          size="sm"
          title={ops.whatsNew.title}
          description={`Sürüm ${ops.whatsNew.version}`}
          footer={
            <Button variant="primary" onClick={closeWhatsNew}>
              Tamam
            </Button>
          }
        >
          <ul className="space-y-2.5 text-body text-ink">
            {ops.whatsNew.items.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Sparkles size={15} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  )
}
