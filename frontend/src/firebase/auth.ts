import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  OAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  revokeAccessToken,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type AuthCredential,
  type User,
} from 'firebase/auth'
import { getFirebaseAuth } from './config'
import { isNative } from '../platform'
import { trackProductEvent } from '../platform/analytics'
import { UserFacingError } from '../core/errors'
import { firebaseErrorMessage } from './errors'

export interface AuthUser {
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
  isAnonymous: boolean
  /** `google.com`, `apple.com`, `password` … — how this account can be signed into. */
  providers: string[]
}

function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    isAnonymous: user.isAnonymous,
    providers: user.providerData.map((p) => p.providerId),
  }
}

const codeOf = (error: unknown): string | undefined => (error as { code?: string })?.code
const messageOf = (error: unknown): string => (error as { message?: string })?.message ?? ''

/** Native Google Credential Manager & Apple ASAuthorizationController report cancellation without Firebase codes. */
function isOAuthCancellation(error: unknown): boolean {
  const code = String(codeOf(error) ?? '')
  return [
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    '12501',
    '1001',
    'SIGN_IN_CANCELLED',
    'ASAuthorizationErrorCanceled',
    'ERR_CANCELED',
  ].includes(code)
    || /(?:CANCELED|CANCELLED|CANCELLATION)/i.test(code)
    || /ASAuthorizationError[^\n]*1001|error\s+1001/i.test(messageOf(error))
    || /(?:user (?:cancelled|canceled)|(?:sign.in|authorization|activity) (?:is )?(?:cancelled|canceled)|(?:cancelled|canceled) by (?:the )?user)/i.test(messageOf(error))
}

function extractRefusedOAuthCredential(error: unknown): AuthCredential | null {
  return (
    GoogleAuthProvider.credentialFromError(error as never) ??
    OAuthProvider.credentialFromError(error as never)
  )
}

/**
 * `onAuthStateChanged` fires on sign-in/sign-out/account-switch, but *not*
 * when `linkWithCredential`/`linkWithPopup` upgrades an already-signed-in
 * anonymous user in place — the uid does not change, so Firebase does not
 * consider it a state change, even though `isAnonymous` and `email` just did.
 * Callers that just linked a credential need this to pick that up.
 */
export function getCurrentAuthUser(): AuthUser | null {
  const user = getFirebaseAuth().currentUser
  return user ? toAuthUser(user) : null
}

/** Fires once immediately with the current session, then on every change. */
export function onAuthChange(callback: (user: AuthUser | null) => void, onError?: (error: unknown) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), (user) => callback(user ? toAuthUser(user) : null), onError)
}

/**
 * Attaches a credential to whoever is signed in — and when it already belongs to
 * another account, signs into *that* account instead.
 *
 * Someone who has been using the app without an account, then signs in with an
 * email, Google, or Apple account that already exists (made on their phone, say),
 * has asked for exactly one thing: to be in that account. Failing with "this
 * credential is already in use" turns a perfectly clear request into a dead end.
 * The workspace starts a fresh data session if this changes the UID.
 */
async function attach(credential: AuthCredential): Promise<void> {
  const auth = getFirebaseAuth()
  const user = auth.currentUser

  if (!user?.isAnonymous) {
    await signInWithCredential(auth, credential)
    return
  }

  try {
    await linkWithCredential(user, credential)
  } catch (error) {
    const code = codeOf(error)
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
      // Firebase hands back the credential it refused when it can.
      const refused = extractRefusedOAuthCredential(error) ?? credential
      await signInWithCredential(auth, refused)
      return
    }
    throw error
  }
}

// ─── Email ────────────────────────────────────────────────────────────────────

export type EmailOutcome = 'signed-in' | 'no-match'

/**
 * One form for both doors.
 *
 * Firebase hides whether an address has an account (so that nobody can probe for
 * who is a customer), which means the form cannot know whether to sign in or to
 * register. So it tries to sign in — what almost everyone returning means — and
 * when that fails reports `no-match`, leaving the screen to offer "create an
 * account" and "reset the password" side by side. The wrong-password case and the
 * no-account case are, by design, indistinguishable here.
 */
export async function continueWithEmail(email: string, password: string): Promise<EmailOutcome> {
  try {
    await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
    return 'signed-in'
  } catch (error) {
    const code = codeOf(error)
    if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
      return 'no-match'
    }
    throw error
  }
}

/**
 * Signing up while an anonymous session is active *links* the new credential to
 * it instead of starting a fresh account — the uid stays the same, so whatever
 * was already pushed to Firestore under it is still there afterwards.
 */
export async function registerWithEmail(email: string, password: string): Promise<void> {
  const auth = getFirebaseAuth()
  const cleaned = email.trim()

  if (auth.currentUser?.isAnonymous) {
    try {
      await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(cleaned, password))
    } catch (error) {
      if (codeOf(error) !== 'auth/email-already-in-use') throw error
      // The address already has an account. If the password typed is *its*
      // password, this person simply has an account already: sign them in.
      await signInWithEmailAndPassword(auth, cleaned, password)
    }
    return
  }

  await createUserWithEmailAndPassword(auth, cleaned, password)
}

/** Upgrade a legacy anonymous account in place, including on credential conflicts. */
export async function linkLegacySessionEmail(expectedUid: string, email: string, password: string): Promise<void> {
  const user = getFirebaseAuth().currentUser
  if (!user?.isAnonymous || user.uid !== expectedUid) {
    throw new UserFacingError('Oturum değişti. Uygulamayı yeniden açıp tekrar dene.')
  }
  try {
    await linkWithCredential(user, EmailAuthProvider.credential(email.trim(), password))
  } catch (error) {
    if (codeOf(error) !== 'auth/email-already-in-use' && codeOf(error) !== 'auth/credential-already-in-use') throw error
    throw new UserFacingError('Bu e-posta başka bir hesaba bağlı. Kayıtlarını mevcut oturumda korumak için farklı bir e-posta kullan.')
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebaseAuth(), email.trim())
}

// ─── OAuth (Google & Apple) ───────────────────────────────────────────────────

export type OAuthOutcome = 'done' | 'redirecting' | 'cancelled'
export type GoogleOutcome = OAuthOutcome

/**
 * On the web this is a popup, with a full-page redirect as the way out when the
 * popup cannot open (blocked, or inside an in-app browser that has no popups).
 * Inside the native WebView there is no popup to open at all, so the native
 * build asks the OS for a Google credential (via `@capacitor-firebase/authentication`,
 * configured with `skipNativeAuth: true`) and feeds the idToken into this same
 * Firebase JS session, which is what the rest of the app reads. Every path ends
 * in the one session, attached the same way.
 */
let googleSignInFlight: Promise<OAuthOutcome> | null = null

/** Sharing one in-flight request prevents competing Google account pickers. */
export function signInWithGoogle(): Promise<OAuthOutcome> {
  if (!googleSignInFlight) {
    googleSignInFlight = performGoogleSignIn().then(outcome => {
      if (outcome === 'done') trackProductEvent('sign_in_completed')
      return outcome
    }).finally(() => { googleSignInFlight = null })
  }
  return googleSignInFlight
}

async function performGoogleSignIn(): Promise<OAuthOutcome> {
  const auth = getFirebaseAuth()

  if (isNative()) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    try {
      const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
      const idToken = result.credential?.idToken
      if (!idToken) throw new UserFacingError('Google kimliği alınamadı. Yeniden dene veya e-posta ile giriş yap.')
      await attach(GoogleAuthProvider.credential(idToken))
      return 'done'
    } catch (error) {
      if (isOAuthCancellation(error)) return 'cancelled'
      throw error
    }
  }

  const provider = new GoogleAuthProvider()
  // Always offer the account chooser: silently reusing whichever Google account
  // the browser happens to be in is how people end up in the wrong one.
  provider.setCustomParameters({ prompt: 'select_account' })

  const user = auth.currentUser
  try {
    if (user?.isAnonymous) await linkWithPopup(user, provider)
    else await signInWithPopup(auth, provider)
    return 'done'
  } catch (error) {
    switch (codeOf(error)) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'cancelled'

      case 'auth/popup-blocked':
      case 'auth/operation-not-supported-in-this-environment':
        if (user?.isAnonymous) await linkWithRedirect(user, provider)
        else await signInWithRedirect(auth, provider)
        return 'redirecting'

      case 'auth/credential-already-in-use': {
        const refused = extractRefusedOAuthCredential(error)
        if (!refused) throw error
        await signInWithCredential(auth, refused)
        return 'done'
      }

      default:
        throw error
    }
  }
}

let appleSignInFlight: Promise<OAuthOutcome> | null = null

/** Sharing one in-flight request prevents competing Apple sign-in sheets. */
export function signInWithApple(): Promise<OAuthOutcome> {
  if (!appleSignInFlight) {
    appleSignInFlight = performAppleSignIn().then(outcome => {
      if (outcome === 'done') trackProductEvent('sign_in_completed')
      return outcome
    }).finally(() => { appleSignInFlight = null })
  }
  return appleSignInFlight
}

async function performAppleSignIn(): Promise<OAuthOutcome> {
  const auth = getFirebaseAuth()

  if (isNative()) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    try {
      const result = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: true })
      const idToken = result.credential?.idToken
      if (!idToken) throw new UserFacingError('Apple kimliği alınamadı. Yeniden dene veya başka bir giriş yöntemi seç.')
      const rawNonce = result.credential?.nonce
      const provider = new OAuthProvider('apple.com')
      await attach(provider.credential({ idToken, ...(rawNonce ? { rawNonce } : {}) }))
      return 'done'
    } catch (error) {
      if (isOAuthCancellation(error)) return 'cancelled'
      throw error
    }
  }

  const provider = new OAuthProvider('apple.com')
  provider.addScope('email')
  provider.addScope('name')
  provider.setCustomParameters({ locale: 'tr' })

  const user = auth.currentUser
  try {
    if (user?.isAnonymous) await linkWithPopup(user, provider)
    else await signInWithPopup(auth, provider)
    return 'done'
  } catch (error) {
    switch (codeOf(error)) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'cancelled'

      case 'auth/popup-blocked':
      case 'auth/operation-not-supported-in-this-environment':
        if (user?.isAnonymous) await linkWithRedirect(user, provider)
        else await signInWithRedirect(auth, provider)
        return 'redirecting'

      case 'auth/credential-already-in-use': {
        const refused = extractRefusedOAuthCredential(error)
        if (!refused) throw error
        await signInWithCredential(auth, refused)
        return 'done'
      }

      default:
        throw error
    }
  }
}

/**
 * Completes an OAuth sign-in (Google or Apple) that left the page and came back.
 * Called once at start-up; a no-op when the page was not reached by a redirect.
 */
export async function completeRedirectSignIn(): Promise<void> {
  // The native picker returns credentials directly; browser redirects do not
  // participate in its lifecycle and must not delay native session recovery.
  if (isNative()) return
  const auth = getFirebaseAuth()
  try {
    await getRedirectResult(auth)
  } catch (error) {
    if (codeOf(error) === 'auth/credential-already-in-use') {
      const refused = extractRefusedOAuthCredential(error)
      if (refused) {
        await signInWithCredential(auth, refused)
        return
      }
    }
    throw error
  }
}

// ─── Leaving ──────────────────────────────────────────────────────────────────

/** A session with no credentials yet — kept for accounts that were started that way; the interface no longer offers it. */
export async function startAnonymousSession(): Promise<void> {
  await signInAnonymously(getFirebaseAuth())
}

export async function signOutSession(expectedUid?: string): Promise<void> {
  if (expectedUid && getFirebaseAuth().currentUser?.uid !== expectedUid) throw new UserFacingError('Hesap değişti. Lütfen işlemi yeniden başlat.')
  await import('../platform/push').then((push) => push.disconnectCloudPush())
  if (expectedUid && getFirebaseAuth().currentUser?.uid !== expectedUid) throw new UserFacingError('Hesap değişti. Lütfen işlemi yeniden başlat.')
  await signOut(getFirebaseAuth())
  // Only clears the OS-level account cache the native plugin keeps;
  // `skipNativeAuth` means there was never a second native Firebase session to
  // sign out of. Without this, the next sign-in could silently reuse the same
  // account with no picker.
  if (isNative()) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    // The JS sign-out already succeeded. An unavailable OS credential cache
    // must not turn that success into a misleading account error.
    await FirebaseAuthentication.signOut().catch(() => undefined)
  }
}

/** Deleting an account is refused unless the sign-in is recent; this proves it again. */
export async function reauthenticate(password?: string, { revokeApple = false, expectedUid }: {
  revokeApple?: boolean
  expectedUid?: string
} = {}): Promise<string | undefined> {
  const auth = getFirebaseAuth()
  const user = auth.currentUser
  if (!user || (expectedUid && user.uid !== expectedUid)) {
    throw new UserFacingError('Hesap değişti. Lütfen işlemi yeniden başlat.')
  }

  const usesPassword = user.providerData.some((p) => p.providerId === 'password')
  if (!revokeApple && usesPassword && password !== undefined && user.email) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
    return
  }

  const usesApple = user.providerData.some((p) => p.providerId === 'apple.com')
  const usesGoogle = user.providerData.some((p) => p.providerId === 'google.com')
  if (usesApple && (revokeApple || !usesGoogle)) {
    if (isNative()) {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
      if (revokeApple) {
        // The iOS revoke API needs a native Firebase currentUser. A short-lived
        // native session proves recent auth to the same callable without making
        // the rest of the app use a second persistent sign-in.
        try {
          const result = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: false })
          if (result.user?.uid !== user.uid) {
            throw new UserFacingError('Bu Apple hesabı açık Mizan hesabıyla eşleşmiyor.')
          }
          const token = result.credential?.authorizationCode ?? result.credential?.accessToken
          if (!token) throw new UserFacingError('Apple erişimi kaldırılamadı. Apple ile tekrar doğrulayarak yeniden dene.')
          const { token: nativeIdToken } = await FirebaseAuthentication.getIdToken({ forceRefresh: true })
          await FirebaseAuthentication.revokeAccessToken({ token })
          return nativeIdToken
        } finally {
          await FirebaseAuthentication.signOut().catch(() => undefined)
        }
      }
      const result = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: true })
      const idToken = result.credential?.idToken
      if (!idToken) throw new UserFacingError('Apple girişi tamamlanamadı. Yeniden dene veya başka bir yöntem seç.')
      const rawNonce = result.credential?.nonce
      await reauthenticateWithCredential(
        user,
        new OAuthProvider('apple.com').credential({ idToken, ...(rawNonce ? { rawNonce } : {}) }),
      )
      return
    }
    const provider = new OAuthProvider('apple.com')
    provider.addScope('email')
    provider.addScope('name')
    const result = await reauthenticateWithPopup(user, provider)
    if (revokeApple) {
      const token = OAuthProvider.credentialFromResult(result)?.accessToken
      if (!token) throw new UserFacingError('Apple erişimi kaldırılamadı. Apple ile tekrar doğrulayarak yeniden dene.')
      await revokeAccessToken(auth, token)
    }
    return
  }

  if (isNative()) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
    const idToken = result.credential?.idToken
    if (!idToken) throw new UserFacingError('Google girişi tamamlanamadı. Yeniden dene veya e-posta ile giriş yap.')
    await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken))
    return
  }

  await reauthenticateWithPopup(user, new GoogleAuthProvider())
}

export async function finishDeletedAccountSession(expectedUid: string): Promise<void> {
  if (getFirebaseAuth().currentUser?.uid === expectedUid) await signOutSession(expectedUid)
}

// ─── Words for what went wrong ────────────────────────────────────────────────

/** Firebase errors carry a `code` like "auth/wrong-password"; this turns it into something to show. */
export function authErrorMessage(error: unknown): string {
  const code = codeOf(error)
  if (error instanceof UserFacingError) return error.message
  if (isOAuthCancellation(error)) return 'Giriş iptal edildi. Hazır olduğunda yeniden deneyebilirsin.'
  const message = messageOf(error)
  if (code === '10' || /(?:DEVELOPER_ERROR|(?:^|\s)10:|serverClientId.*(?:invalid|incorrect))/i.test(message)) {
    return 'Bu Android sürümünün Google giriş yapılandırması doğrulanamadı. E-posta ile giriş yapabilir, durumu geliştiriciye iletebilirsin.'
  }
  if (code === '1000' || /ASAuthorizationError[^\n]*1000/i.test(message)) {
    return 'Apple ile giriş bu cihazda tamamlanamadı. Cihazında iCloud oturumunun açık olduğunu kontrol et veya Google / e-posta ile devam et.'
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Bu giriş yöntemi şu an etkin değil. Google veya e-posta ile devam edebilirsin.'
  }
  if (/NoCredentialException|no credentials available|no google accounts/i.test(message)) {
    return 'Bu telefonda kullanılabilir Google hesabı bulunamadı. Telefon ayarlarından Google hesabı ekle veya e-posta ile devam et.'
  }
  if (!code && /network|unable to resolve host|connection.*failed/i.test(message)) return firebaseErrorMessage({ code: 'auth/network-request-failed' }, 'auth')
  return firebaseErrorMessage(error, 'auth')
}
