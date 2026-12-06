import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ChevronDown, CircleCheck, CloudOff, Eye, EyeOff, LogOut, Mail, RefreshCw, TriangleAlert } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, Field, Skeleton, TextInput } from '../ui/primitives'
import { ConfirmDialog, FlowScreen, Modal } from '../ui/Modal'
import { count } from '../core/money'
import { useStore } from '../store/AppStore'
import { describeSync, type Tone } from '../sync/present'
import {
  authErrorMessage, continueWithEmail, reauthenticate, registerWithEmail, sendPasswordReset,
  signInWithApple, signInWithGoogle, type AuthUser,
} from '../firebase/auth'
import { useNow } from './useNow'
import { GoogleMark } from './GoogleConnectButton'
import { AppleMark } from './AppleConnectButton'
import { UserFacingError } from '../core/errors'
import { PrivacyPolicyLink } from './legalLinks'

/**
 * Hesap ve senkron — the whole cloud story on one screen, and only when asked.
 *
 * Signed out it offers Apple, Google, or a single e-posta + şifre form: the
 * form tries to sign in, and only when that fails offers to create the account.
 * Firebase hides whether an address is registered, so no screen can know in
 * advance; what it can do is never make the person choose between "kayıt ol"
 * and "giriş yap" before they have typed anything.
 *
 * Signed in it is a status and an exit. The sheet stays open through the
 * sign-in itself — it turns from the form into the status in place — so the
 * answer to "did that work?" is on screen the moment it is true.
 */
export function AccountSheet({ open, onClose, startDeletion = false }: { open: boolean; onClose: () => void; startDeletion?: boolean }) {
  const { cloudAvailable, authReady, authUser, authError, retryAuth, sessionError } = useStore()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const deleteOpener = useRef<HTMLButtonElement | null>(null)
  const signedIn = authUser && !authUser.isAnonymous
  const deleting = Boolean(signedIn && (startDeletion || deleteOpen))

  useEffect(() => {
    if (deleting || !deleteOpener.current) return
    deleteOpener.current.focus()
    deleteOpener.current = null
  }, [deleting])

  const closeDeletion = () => {
    if (startDeletion) onClose()
    else setDeleteOpen(false)
  }

  return (
    <FlowScreen open={open} onClose={onClose} title={deleting ? 'Hesabı sil' : 'Hesap ve senkron'}>
      {deleting && authUser && (
        <DeleteAccountForm user={authUser} onClose={closeDeletion} onDeleted={onClose} />
      )}
      <div hidden={deleting}>
        {sessionError && <p className="mb-4 text-body text-negative" role="alert">{sessionError}</p>}
        {authError && (
          <div className="mb-5 space-y-2" role="alert">
            <p className="text-body text-negative">{authError}</p>
            <Button onClick={retryAuth}>Bağlantıyı yeniden dene</Button>
          </div>
        )}
        {!cloudAvailable ? (
          <p className="text-body text-muted">Hesap bağlantısı şu anda kullanılamıyor.</p>
        ) : !authReady ? (
          <div className="space-y-3" role="status" aria-label="Hesap yükleniyor">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : signedIn ? (
          <SignedIn user={authUser} onDelete={(opener) => {
            deleteOpener.current = opener
            setDeleteOpen(true)
          }} />
        ) : (
          <AccountSignInForm upgrading={authUser?.isAnonymous === true} />
        )}
        <PrivacyPolicyLink />
      </div>
    </FlowScreen>
  )
}

/* ── Signed out ──────────────────────────────────────────────────────────── */

type Busy = 'apple' | 'google' | 'email' | 'create' | 'reset' | null
type SignInFeedback = { kind: Exclude<Busy, null>; tone: 'error' | 'notice'; text: string }

export function AccountSignInForm({ upgrading }: { upgrading: boolean }) {
  const { refreshAuthUser } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)
  const [feedback, setFeedback] = useState<SignInFeedback | null>(null)
  const [noMatch, setNoMatch] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [shortPassword, setShortPassword] = useState(false)
  const emailErrorId = useId()
  const passwordId = useId()
  const passwordHintId = useId()
  const passwordErrorId = useId()
  const form = useRef<HTMLFormElement>(null)
  const recoveryHeading = useRef<HTMLParagraphElement>(null)

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim())
  const emailError = emailTouched && !emailOk
    ? email.trim() ? 'Geçerli bir e-posta adresi gir.' : 'E-posta adresini gir.'
    : null
  const passwordError = shortPassword
    ? 'Yeni hesap için en az 6 karakter kullan.'
    : passwordTouched && !password ? 'Şifreni gir.' : null
  const providerFeedback = feedback?.kind === 'apple' || feedback?.kind === 'google'

  useEffect(() => {
    if (noMatch) recoveryHeading.current?.focus()
  }, [noMatch])

  function focusField(name: 'email' | 'password') {
    const input = form.current?.elements.namedItem(name)
    if (input instanceof HTMLInputElement) input.focus()
  }

  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value)
    setFeedback(null)
    setNoMatch(false)
    setShortPassword(false)
  }

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void>) => {
    if (busy) return
    setBusy(kind)
    setFeedback(null)
    try {
      await action()
    } catch (err) {
      setFeedback({ kind, tone: 'error', text: authErrorMessage(err) })
    } finally {
      setBusy(null)
    }
  }

  const signInWithProvider = (kind: 'apple' | 'google') =>
    run(kind, async () => {
      const outcome = kind === 'apple' ? await signInWithApple() : await signInWithGoogle()
      if (outcome === 'done') refreshAuthUser()
      if (outcome === 'redirecting') {
        const provider = kind === 'apple' ? 'Apple’a' : 'Google’a'
        setFeedback({ kind, tone: 'notice', text: `${provider} yönlendiriliyorsun…` })
      }
      if (outcome === 'cancelled') {
        setFeedback({ kind, tone: 'notice', text: 'Giriş iptal edildi. İstediğin zaman yeniden deneyebilirsin.' })
      }
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (busy || noMatch) return
    setEmailTouched(true)
    setPasswordTouched(true)
    if (!emailOk || !password) {
      focusField(!emailOk ? 'email' : 'password')
      return
    }
    void run('email', async () => {
      const outcome = await continueWithEmail(email, password)
      if (outcome === 'signed-in') refreshAuthUser()
      else setNoMatch(true)
    })
  }

  const create = () => {
    if (password.length < 6) {
      setShortPassword(true)
      focusField('password')
      return
    }
    void run('create', async () => {
      try {
        await registerWithEmail(email, password)
      } catch (err) {
        // Reached from "no match", so the person has just typed this address with
        // this password and been refused: "sign in if the password is right" would
        // send them in a circle. What is left is a reset, or another way in.
        if ((err as { code?: string })?.code === 'auth/email-already-in-use') {
          throw new UserFacingError(
            'Bu e-posta zaten kayıtlı ve şifre uyuşmuyor. Şifreni sıfırlayabilir ya da hesabını açtığın yöntemle devam edebilirsin.',
          )
        }
        throw err
      }
      refreshAuthUser()
    })
  }

  const reset = () => {
    setEmailTouched(true)
    if (!emailOk) {
      focusField('email')
      return
    }
    void run('reset', async () => {
      await sendPasswordReset(email)
      setFeedback({
        kind: 'reset', tone: 'notice',
        text: 'Bu adreste bir hesap varsa şifre sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.',
      })
    })
  }

  const feedbackMessage = feedback && (
    <p className={clsx('text-label', feedback.tone === 'error' ? 'text-negative' : 'text-muted')}
      role={feedback.tone === 'error' ? 'alert' : 'status'}>
      {feedback.text}
    </p>
  )

  return (
    <div className="space-y-5">
      {upgrading && (
        <p className="rounded-[var(--radius)] bg-warning-soft px-4 py-3 text-label text-warning">
          Şu an hesapsız bir oturum açık: verilerin yedekleniyor ama başka bir cihazdan açılamaz. Apple, Google veya
          e-posta ekleyerek aynı verilere her cihazdan ulaş.
        </p>
      )}

      <p className="text-body text-muted">Telefonunda ve bilgisayarında aynı hesapla kayıtlarına erişebilirsin.</p>

      <div className="space-y-2.5">
        <Button className="apple-connect-button w-full" onClick={() => void signInWithProvider('apple')} disabled={busy !== null} aria-busy={busy === 'apple'}>
          <AppleMark />
          {busy === 'apple' ? 'Apple bekleniyor…' : 'Apple ile devam et'}
        </Button>

        <div className="account-auth-divider">veya şununla devam et</div>

        <Button className="google-connect-button w-full" onClick={() => void signInWithProvider('google')} disabled={busy !== null} aria-busy={busy === 'google'}>
          <GoogleMark />
          {busy === 'google' ? 'Google bekleniyor…' : 'Google ile devam et'}
        </Button>
      </div>

      {providerFeedback && feedbackMessage}

      <details className="account-email-options group">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-[var(--radius)] border border-line bg-sunken px-3.5 text-body font-medium text-ink transition-colors hover:border-line-strong hover:bg-hover">
          <span className="inline-flex items-center gap-2.5">
            <Mail size={16} className="text-accent-text" aria-hidden="true" />
            E-posta ile devam et
          </span>
          <ChevronDown size={16} className="text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <form ref={form} onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <div>
            <Field label="E-posta">
              <TextInput
                required
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="ornek@eposta.com…"
                value={email}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? emailErrorId : undefined}
                onBlur={() => { if (email.trim()) setEmailTouched(true) }}
                onChange={(e) => edit(setEmail)(e.target.value)}
              />
            </Field>
            <p id={emailErrorId} aria-live="polite" className="text-label text-negative [&:not(:empty)]:mt-1.5">{emailError}</p>
          </div>
          <div>
            <label htmlFor={passwordId} className="mb-1.5 block text-label font-medium text-muted">Şifre</label>
            <div className="relative">
              <TextInput
                required
                id={passwordId}
                type={reveal ? 'text' : 'password'}
                name="password"
                autoComplete={noMatch ? 'new-password' : 'current-password'}
                className="pr-11"
                value={password}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? passwordErrorId : noMatch ? undefined : passwordHintId}
                onChange={(e) => edit(setPassword)(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setReveal((v) => !v)}
                aria-label={reveal ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink"
              >
                {reveal ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
            <p id={passwordErrorId} aria-live="polite" className="text-label text-negative [&:not(:empty)]:mt-1.5">{passwordError}</p>
            {!passwordError && !noMatch && (
              <p id={passwordHintId} className="mt-1.5 text-label text-faint">Hesabın yoksa bir sonraki adımda oluşturabilirsin.</p>
            )}
          </div>
          {noMatch ? (
            <div className="space-y-3 rounded-[var(--radius)] bg-sunken p-3.5">
              <div>
                <p ref={recoveryHeading} tabIndex={-1} className="text-body font-medium text-ink">Bu bilgilerle giriş yapılamadı</p>
                <p className="mt-1 text-label text-muted">Yeni hesap oluşturabilir veya şifre sıfırlama bağlantısı isteyebilirsin.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={create} disabled={busy !== null} aria-busy={busy === 'create'}>
                  {busy === 'create' ? 'Oluşturuluyor…' : 'Yeni hesap oluştur'}
                </Button>
                <Button onClick={reset} disabled={busy !== null} aria-busy={busy === 'reset'}>
                  {busy === 'reset' ? 'Gönderiliyor…' : 'Şifremi sıfırla'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="primary" disabled={busy !== null} aria-busy={busy === 'email'}>
                {busy === 'email' ? 'Kontrol ediliyor…' : 'Devam et'}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy !== null} aria-busy={busy === 'reset'}>
                {busy === 'reset' ? 'Gönderiliyor…' : 'Şifremi unuttum'}
              </Button>
            </div>
          )}
          {!providerFeedback && feedbackMessage}
        </form>
      </details>

    </div>
  )
}

/* ── Signed in ───────────────────────────────────────────────────────────── */

const PROVIDER: Record<string, string> = {
  'apple.com': 'Apple',
  'google.com': 'Google',
  password: 'E-posta',
}

function SignedIn({ user, onDelete }: { user: AuthUser; onDelete: (opener: HTMLButtonElement) => void }) {
  const { state, sync, eraseCloud, logout, historyReady } = useStore()
  const [leaving, setLeaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wipeOpen, setWipeOpen] = useState(false)

  const via = user.providers.map((p) => PROVIDER[p]).filter(Boolean).join(' · ')
  const name = user.displayName ?? user.email ?? 'Hesabım'

  const signOut = async () => {
    setBusy(true)
    setError(null)
    try {
      await logout()
    } catch (err) {
      setError(authErrorMessage(err))
      setBusy(false)
    }
  }

  const wipe = async () => {
    setWipeOpen(false)
    setBusy(true)
    setError(null)
    try {
      await eraseCloud({ deleteAccount: false })
    } catch (err) {
      setError(authErrorMessage(err))
      setBusy(false)
    }
  }

  const unsent = sync.pending > 0

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Avatar user={user} />
        <div className="min-w-0">
          <p className="truncate text-title font-semibold text-ink">{name}</p>
          {user.displayName && user.email && <p className="truncate text-label text-muted">{user.email}</p>}
          {via && <p className="text-label text-faint">{via} ile giriş</p>}
        </div>
      </div>

      <StatusPanel />

      <p className="text-label text-muted">
        Hesabında {historyReady && `${count(state.transactions.length)} işlem · `}{count(state.statements.length)} ekstre var.
        Giriş yaptığın diğer cihazlarda aynı veriyi görürsün.
      </p>

      {error && (
        <p className="text-body text-negative" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <Button className="w-full sm:w-auto" onClick={() => setLeaving(true)} disabled={busy}>
          <LogOut size={16} />
          Çıkış yap
        </Button>
      </div>

      <Disclosure title="Veri ve hesap">
        <div className="space-y-5">
          <div className="space-y-2">
            <Button variant="danger" onClick={() => setWipeOpen(true)} disabled={busy}>
              Bulut verilerimi sil
            </Button>
            <p className="text-label text-faint">
              Hesabındaki kayıtlar kalıcı olarak silinir ve çıkış yapılır.
            </p>
          </div>
          <div className="space-y-2">
            <Button variant="danger" onClick={(event) => onDelete(event.currentTarget)} disabled={busy}>
              Hesabımı sil
            </Button>
            <p className="text-label text-faint">Hesap ve buluttaki tüm veriler kalıcı olarak silinir.</p>
          </div>
        </div>
      </Disclosure>

      <Modal
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Çıkış yap"
        footer={<><Button onClick={() => setLeaving(false)}>Vazgeç</Button><Button variant="primary" onClick={() => { setLeaving(false); void signOut() }}>Çıkış yap</Button></>}
      >
        <div className="space-y-4">
          <p className="text-body text-muted">Hesabındaki bulut verileri korunur. Tekrar giriş yaptığında kayıtlarına ulaşabilirsin.</p>
          {unsent && <p className="text-label text-warning" role="status">{sync.pending} değişiklik buluta kaydedilmeyi bekliyor.</p>}
        </div>
      </Modal>

      <ConfirmDialog
        open={wipeOpen}
        title="Bulut verilerini sil"
        message="Hesabındaki işlemler, ekstreler, kategori kuralları, kartlar ve ayarlar kalıcı olarak silinir ve çıkış yapılır."
        confirmLabel="Buluttakini sil"
        destructive
        onCancel={() => setWipeOpen(false)}
        onConfirm={wipe}
      />
    </div>
  )
}

function Avatar({ user }: { user: AuthUser }) {
  const [broken, setBroken] = useState(false)
  const initial = (user.displayName ?? user.email ?? '?').trim().charAt(0).toLocaleUpperCase('tr-TR')

  if (user.photoURL && !broken) {
    return (
      <img
        src={user.photoURL}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-12 w-12 shrink-0 rounded-full bg-sunken object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-title font-semibold text-accent-text"
    >
      {initial}
    </span>
  )
}

const TONE_TEXT: Record<Tone, string> = {
  positive: 'text-positive',
  accent: 'text-accent',
  warning: 'text-warning',
  negative: 'text-negative',
  neutral: 'text-muted',
}

function StatusPanel() {
  const { sync, syncNow } = useStore()
  const now = useNow()
  const view = describeSync(sync, now)

  const Icon = view.busy
    ? RefreshCw
    : sync.status === 'synced'
      ? CircleCheck
      : sync.status === 'offline'
        ? CloudOff
        : TriangleAlert

  return (
    <div className="flex flex-wrap items-start gap-3 rounded-[var(--radius-lg)] bg-sunken p-4" role="status">
      <Icon size={20} className={clsx('mt-0.5 shrink-0', TONE_TEXT[view.tone], view.busy && 'motion-safe:animate-spin')} />
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-ink">{view.title}</p>
        <p className="mt-0.5 text-label text-muted">{view.detail}</p>
      </div>
      <Button size="sm" onClick={syncNow} disabled={view.busy}>
        Şimdi eşitle
      </Button>
    </div>
  )
}

/**
 * Deleting an account is refused unless the sign-in is recent, so this proves it
 * again *before* anything is erased — a refusal halfway through would have wiped
 * the cloud copy of an account that then could not be closed.
 */
function DeleteAccountForm({ user, onClose, onDeleted }: { user: AuthUser; onClose: () => void; onDeleted: () => void }) {
  const { eraseCloud } = useStore()
  const usesApple = user.providers.includes('apple.com')
  const usesPassword = !usesApple && user.providers.includes('password')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const introduction = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    introduction.current?.focus()
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || (usesPassword && !password)) return
    setBusy(true)
    setError(null)
    try {
      const nativeIdToken = await reauthenticate(usesPassword ? password : undefined, { revokeApple: usesApple, expectedUid: user.uid })
      await eraseCloud({ deleteAccount: true, nativeIdToken })
      onDeleted()
    } catch (err) {
      setError(authErrorMessage(err))
      setBusy(false)
    }
  }

  return (
      <form onSubmit={submit} className="space-y-4">
        <p className="text-body text-muted" ref={introduction} tabIndex={-1}>
          Neta hesabın ve hesabındaki finans kayıtları kalıcı olarak silinir. İndirdiğin dosyaları cihazından ayrıca silebilirsin.
        </p>
        {usesPassword ? (
          <Field label="Şifren" hint="Devam etmek için kimliğini doğrula.">
            <TextInput
              required
              type="password"
              name="password"
              autoComplete="current-password"
              readOnly={busy}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError(null)
              }}
            />
          </Field>
        ) : (
          <p className="text-label text-faint">
            Devam edince {usesApple ? 'Apple' : 'Google'} kimliğini yeniden doğrulaman istenecek.
          </p>
        )}
        {error && (
          <p className="text-body text-negative" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <Button onClick={onClose} disabled={busy}>Vazgeç</Button>
          <Button type="submit" variant="danger" disabled={busy} aria-busy={busy}>
            {busy ? 'Siliniyor…' : 'Hesabı kalıcı olarak sil'}
          </Button>
        </div>
      </form>
  )
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[var(--radius)] px-2 text-body font-medium text-muted transition-colors hover:bg-hover hover:text-ink">
        {title}
        <ChevronDown size={16} className="transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}
