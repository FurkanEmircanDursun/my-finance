import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useAuthSync } from '../store/AppStore'
import { firebaseErrorMessage } from '../firebase/errors'
import { Button, Field, TextInput } from '../ui/primitives'
import { setBackInterceptor } from '../platform/native'
import { isNative } from '../platform'
import { AccessScreen } from './AccessScreen'
import { LegalLink, PrivacyPolicyLink } from './legalLinks'

const ReleaseTour = lazy(() => import('./ReleaseTour').then((m) => ({ default: m.ReleaseTour })))
const WebLanding = lazy(() => import('./WebLanding').then((m) => ({ default: m.WebLanding })))

export const RELEASE_ENTRY_VERSION = '3.1.0'
const entryVersionKey = 'neta:release-entry-version'

function enteredRelease() {
  try {
    if (localStorage.getItem(entryVersionKey) === RELEASE_ENTRY_VERSION) return true
  } catch { /* Try tab storage when persistent storage is restricted. */ }
  try {
    return sessionStorage.getItem(entryVersionKey) === RELEASE_ENTRY_VERSION
  } catch {
    return false
  }
}

/** Shows the release tour before access to the workspace, even with restored Auth credentials. */
export function ReleaseEntryGate({ children, deletionRequested }: { children: ReactNode; deletionRequested: boolean }) {
  const { authReady, authUser, logoutForRelease, refreshAuthUser } = useAuthSync()
  const [entered, setEntered] = useState(enteredRelease)
  const [linkUid, setLinkUid] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)

  const complete = useCallback(() => {
    try {
      localStorage.setItem(entryVersionKey, RELEASE_ENTRY_VERSION)
    } catch {
      try { sessionStorage.setItem(entryVersionKey, RELEASE_ENTRY_VERSION) } catch { /* Continue in memory. */ }
    }
    setEntered(true)
  }, [])

  useEffect(() => {
    if (linkUid && authUser?.uid === linkUid && !authUser.isAnonymous) complete()
  }, [authUser, complete, linkUid])

  useEffect(() => {
    if (!entered && authReady && !isNative() && !authUser && !deletionRequested) {
      complete()
    }
  }, [entered, authReady, authUser, deletionRequested, complete])

  const enter = async () => {
    if (running.current) return
    if (authUser?.isAnonymous) {
      setLinkUid(authUser.uid)
      return
    }
    if (!authUser) {
      complete()
      return
    }
    running.current = true
    setPending(true)
    setError(null)
    try {
      await logoutForRelease(authUser.uid)
      complete()
    } catch (cause) {
      setError(firebaseErrorMessage(cause, 'session'))
    } finally {
      running.current = false
      setPending(false)
    }
  }

  if (entered || !authReady || deletionRequested) return <>{children}</>
  // Signed-out web visitors see the full WebLanding directly via WorkspaceAccess,
  // avoiding a duplicate intro gate.
  if (!isNative() && !authUser) return <>{children}</>
  if (linkUid && linkUid === authUser?.uid && authUser.isAnonymous) {
    return (
      <LegacySessionLink
        uid={linkUid}
        onBack={() => setLinkUid(null)}
        onLinked={refreshAuthUser}
      />
    )
  }
  if (!isNative()) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
        <WebLanding
          onStart={() => void enter()}
          returning={Boolean(authUser && !authUser.isAnonymous)}
          pending={pending}
          error={error}
          legalLinks={<PrivacyPolicyLink />}
        />
      </Suspense>
    )
  }
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
      <ReleaseTour
        onDone={() => void enter()}
        returning={Boolean(authUser && !authUser.isAnonymous)}
        pending={pending}
        error={error}
        legalLinks={<PrivacyPolicyLink />}
      />
    </Suspense>
  )
}

function LegacySessionLink({ uid, onBack, onLinked }: {
  uid: string
  onBack: () => void
  onLinked: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    setBackInterceptor(() => {
      if (!busy.current) onBack()
      return true
    })
    return () => setBackInterceptor(null)
  }, [onBack])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    setSubmitting(true)
    setError(null)
    try {
      const { linkLegacySessionEmail } = await import('../firebase/auth')
      await linkLegacySessionEmail(uid, email, password)
      onLinked()
    } catch (cause) {
      setError(firebaseErrorMessage(cause, 'auth'))
    } finally {
      busy.current = false
      setSubmitting(false)
    }
  }

  return (
    <AccessScreen title="Bu oturuma giriş bilgisi ekle" headingRef={heading}>
        <p className="text-body text-muted">
          Eski oturumunda giriş bilgisi bulunmuyor. Kullanılmamış bir e-posta ve şifre ekleyerek aynı hesabı ve kayıtlarını koru.
        </p>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="E-posta">
            <TextInput required type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email}
              onChange={event => setEmail(event.target.value)} />
          </Field>
          <Field label="Yeni şifre" hint="En az 6 karakter kullan.">
            <TextInput required type="password" name="password" autoComplete="new-password" minLength={6}
              value={password} onChange={event => setPassword(event.target.value)} />
          </Field>
          <div className="text-label text-muted">
            <LegalLink document="terms" />
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="terms" className="size-5 shrink-0 accent-[var(--accent)]" required />
              Kullanım koşullarını kabul ediyorum.
            </label>
          </div>
          {error && <p role="alert" className="text-body text-negative">{error}</p>}
          <Button type="submit" variant="primary" disabled={submitting} aria-busy={submitting}>
            {submitting ? 'Giriş bilgisi ekleniyor…' : 'Giriş bilgisi ekle'}
          </Button>
        </form>
        <Button variant="ghost" disabled={submitting} onClick={onBack}>Tanıtıma dön</Button>
        <PrivacyPolicyLink documents={['notice', 'privacy', 'deletion', 'support']} />
    </AccessScreen>
  )
}
