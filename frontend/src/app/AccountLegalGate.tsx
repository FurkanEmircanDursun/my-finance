import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { recordLegalReceipt, hasLegalReceipt } from '../firebase/legalReceipt'
import { useStore } from '../store/AppStore'
import { Brand } from '../ui/Brand'
import { Button } from '../ui/primitives'
import { AccountSheet } from './AccountSheet'
import { PrivacyPolicyLink } from './legalLinks'

export function AccountLegalGate({ children }: { children: ReactNode }) {
  const { authUser } = useStore()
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
    <main className="workspace-access">
      <section className="workspace-access__panel">
        <Brand size={40} />
        <h1>Gizlilik ve kullanım koşulları</h1>
        {status === 'checking' ? (
          <p className="text-body text-muted" role="status">Hesap onayı kontrol ediliyor…</p>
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
                <input type="checkbox" className="size-5 shrink-0 accent-[var(--accent)]" required />
                <span>KVKK aydınlatma metnini ve gizlilik politikasını okudum.</span>
              </label>
              <label className="flex min-h-11 items-center gap-3 text-body text-ink">
                <input type="checkbox" className="size-5 shrink-0 accent-[var(--accent)]" required />
                <span>Kullanım koşullarını kabul ediyorum.</span>
              </label>
              {writeError && <p className="text-body text-negative" role="alert">Onay kaydedilemedi. Bağlantını kontrol edip yeniden dene.</p>}
              <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
                {busy ? 'Kaydediliyor…' : 'Onayı kaydet ve devam et'}
              </Button>
            </form>
          </>
        )}
        <Button variant="ghost" onClick={() => setAccountOpen(true)}>Hesabımı yönet</Button>
        {accountOpen && <AccountSheet open startDeletion onClose={() => setAccountOpen(false)} />}
      </section>
    </main>
  )
}
