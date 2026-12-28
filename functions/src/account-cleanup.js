/**
 * Orchestrates account and cloud data erasure via Firebase Admin SDK.
 *
 * Unlike client-side cleanup, this removes:
 * - Every Firestore subcollection under `users/{uid}` (including server-only
 *   `notificationDeliveries` and legacy `meta/settings`),
 * - Every Firebase Storage object under `users/{uid}/` (including failed-statement
 *   diagnostic bundles uploaded from other devices),
 * - Optionally revokes refresh tokens and deletes the Firebase Auth account.
 *
 * Security invariants:
 * - Caller must be authenticated (`auth.uid` is the sole authority; never trust payload UIDs).
 * - Account deletion requires a recent sign-in (`auth_time` within `MAX_RECENT_AUTH_SECONDS`)
 *   so a stolen stale token cannot permanently destroy an account.
 * - Account deletion fences writes from other devices before removing data.
 * - Never logs emails, names, tokens, or financial payloads.
 */

export const MAX_RECENT_AUTH_SECONDS = 15 * 60
const SAFE_UID_RE = /^[A-Za-z0-9:_-]{1,128}$/

/**
 * Fail-closed App Check enforcement policy for callable functions.
 * Enabled by default in production; disabled automatically in the local
 * Functions emulator or only when explicitly opted out with 'false'.
 */
export function resolveEnforceAppCheck(env = process.env) {
  if (env?.FUNCTIONS_EMULATOR === 'true') return false
  return env?.MIZAN_ENFORCE_APP_CHECK !== 'false'
}

export class AccountCleanupError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AccountCleanupError'
    this.code = code
  }
}

export function assertAuthenticatedUid(auth) {
  const uid = typeof auth?.uid === 'string' ? auth.uid.trim() : ''
  if (!uid || !SAFE_UID_RE.test(uid)) {
    throw new AccountCleanupError('unauthenticated', 'Authentication is required.')
  }
  return uid
}

export function assertRecentAuth(auth, nowSeconds = Math.floor(Date.now() / 1000)) {
  const authTime = Number(auth?.token?.auth_time)
  if (!Number.isInteger(authTime) || authTime <= 0 || authTime > nowSeconds + 60 ||
      nowSeconds - authTime > MAX_RECENT_AUTH_SECONDS) {
    throw new AccountCleanupError('failed-precondition', 'Recent authentication is required.')
  }
}

/**
 * Deletes all user-owned cloud data (Firestore + Storage) and optionally the Auth user.
 * Ordered so that if Auth deletion fails, no orphaned financial data remains, and if
 * Firestore/Storage fails, the user keeps their Auth account and can retry cleanly.
 */
export async function executeAccountCleanup({
  auth,
  expectedUid,
  deleteAccount,
  protectAccountWrites,
  deleteFirestoreUserTree,
  deleteStoragePrefix,
  revokeTokens,
  deleteAuthUser,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const uid = assertAuthenticatedUid(auth)
  if (expectedUid !== undefined && expectedUid !== uid) {
    throw new AccountCleanupError('permission-denied', 'The signed-in account changed.')
  }
  if (deleteAccount) {
    assertRecentAuth(auth, nowSeconds)
  }
  const retainWriteProtection = deleteAccount ? await protectAccountWrites(uid) : null

  await deleteFirestoreUserTree(uid)

  let deletedStorageFiles = 0
  try {
    deletedStorageFiles = await deleteStoragePrefix(`users/${uid}/`)
  } catch (error) {
    // Missing/unprovisioned bucket is benign when no Storage objects were ever created.
    const status = Number(error?.code ?? error?.status)
    const msg = String(error?.message ?? '')
    if (status !== 404 || !/bucket (does not exist|was not found|not found)|no such bucket/i.test(msg)) {
      throw error
    }
  }

  let authDeleted = false
  if (deleteAccount) {
    if (revokeTokens) {
      await revokeTokens(uid)
    }
    await retainWriteProtection()
    await deleteAuthUser(uid)
    authDeleted = true
  }

  return {
    ok: true,
    mode: deleteAccount ? 'delete' : 'wipe',
    deletedStorageFiles,
    authDeleted,
  }
}
