import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { recordLegalReceipt, hasLegalReceipt } from '../firebase/legalReceipt'
import { useAuthSync } from '../store/AppStore'
import { Button, Skeleton } from '../ui/primitives'
import { AccessScreen } from './AccessScreen'
import { AccountSheet } from './AccountSheet'
import { PrivacyPolicyLink } from './legalLinks'

export function AccountLegalGate({ children }: { children: ReactNode }) {
  const { authUser } = useAuthSync()
  if (!authUser || authUser.isAnonymous) return <>{children}</>
  return <AccountLegalPrompt key={authUser.uid} uid={authUser.uid}>{children}</AccountLegalPrompt>
}

function AccountLegalPrompt({ uid, children }: { uid: string; children: ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'review' | 'accepted'>('checking')
  const [readError, setReadError] = useState(false)
  const [writeError, setWriteError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    let current = true
    void hasLegalReceipt(uid).then(
      accepted => { if (current) setStatus(accepted ? 'accepted' : 'review') },
      () => {
        if (current) {
          setReadError(true)
          setStatus('review')
        }
      },
    )
    return () => { current = false }
  }, [uid, attempt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setWriteError(false)
    try {
      await recordLegalReceipt(uid)
      setStatus('accepted')
    } catch {
      setWriteError(true)
    } finally {
      setBusy(false)
    }
  }

  if (status === 'accepted') return <>{children}</>
  return (
    <AccessScreen title="Gizlilik ve kullanım koşulları" headingRef={heading}>
        {status === 'checking' ? (
          <div className="access-panel__loading" role="status">
            <p className="text-body text-muted">Hesap onayı kontrol ediliyor…</p>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-3/4" />
          </div>
        ) : readError ? (
          <>
            <p className="text-body text-negative" role="alert">
              Hesap onayı alınamadı. İnternet bağlantını kontrol edip yeniden dene.
            </p>
            <Button onClick={() => {
              setReadError(false)
              setStatus('checking')
              setAttempt(previous => previous + 1)
            }}>Yeniden dene</Button>
          </>
        ) : (
          <>
            <p className="text-body text-muted">
              Mizan hesabını kullanmadan önce belgeleri incele. İsteğe bağlı veri paylaşımlarını daha sonra
              Ayarlar’dan ayrı ayrı seçebilirsin.
            </p>
            <PrivacyPolicyLink documents={['notice', 'privacy', 'terms']} />
            <form onSubmit={(event) => void submit(event)} className="space-y-3">
              <label className="flex min-h-11 items-center gap-3 text-body text-ink">
                <input type="checkbox" name="privacy-notice" className="size-5 shrink-0 accent-[var(--accent)]" required />
                <span>KVKK aydınlatma metnini ve gizlilik politikasını okudum.</span>
              </label>
              <label className="flex min-h-11 items-center gap-3 text-body text-ink">
                <input type="checkbox" name="terms" className="size-5 shrink-0 accent-[var(--accent)]" required />
                <span>Kullanım koşullarını kabul ediyorum.</span>
              </label>
              {writeError && <p className="text-body text-negative" role="alert">Onay kaydedilemedi. Bağlantını kontrol edip yeniden dene.</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy} aria-busy={busy}>
                {busy ? 'Kaydediliyor…' : 'Onayı kaydet ve devam et'}
              </Button>
            </form>
          </>
        )}
        <Button variant="ghost" onClick={() => setAccountOpen(true)}>Hesabımı yönet</Button>
        {accountOpen && <AccountSheet open onClose={() => setAccountOpen(false)} />}
    </AccessScreen>
  )
}
