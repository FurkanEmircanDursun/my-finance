import test from 'node:test'
import assert from 'node:assert/strict'
import { AccountCleanupError, executeAccountCleanup, MAX_RECENT_AUTH_SECONDS, resolveEnforceAppCheck } from '../src/account-cleanup.js'

const NOW = 1_795_000_000

test('rejects unauthenticated or malformed UID requests without touching data', async () => {
  let touched = false
  for (const auth of [null, undefined, {}, { uid: '' }, { uid: '../other' }]) {
    await assert.rejects(
      () =>
        executeAccountCleanup({
          auth,
          deleteAccount: false,
          deleteFirestoreUserTree: async () => { touched = true },
          deleteStoragePrefix: async () => { touched = true; return 0 },
          deleteAuthUser: async () => { touched = true },
          nowSeconds: NOW,
        }),
      (err) => err instanceof AccountCleanupError && err.code === 'unauthenticated',
    )
  }
  assert.equal(touched, false)
})

test('requires recent authentication before permanently deleting an Auth account', async () => {
  let touched = false
  await assert.rejects(
    () =>
      executeAccountCleanup({
        auth: { uid: 'user-1', token: { auth_time: NOW - MAX_RECENT_AUTH_SECONDS - 10 } },
        deleteAccount: true,
      protectAccountWrites: async () => { touched = true },
        deleteFirestoreUserTree: async () => { touched = true },
        deleteStoragePrefix: async () => { touched = true; return 0 },
        deleteAuthUser: async () => { touched = true },
        nowSeconds: NOW,
      }),
    (err) => err instanceof AccountCleanupError && err.code === 'failed-precondition',
  )
  assert.equal(touched, false)
})

test('wipes Firestore and Storage while preserving Auth user in wipe mode', async () => {
  const steps = []
  const result = await executeAccountCleanup({
    auth: { uid: 'user-42', token: { auth_time: NOW - 86_400 } },
    deleteAccount: false,
    protectAccountWrites: async () => assert.fail('Wiping must keep the account usable'),
    deleteFirestoreUserTree: async (uid) => { steps.push(`firestore:${uid}`) },
    deleteStoragePrefix: async (prefix) => { steps.push(`storage:${prefix}`); return 3 },
    revokeTokens: async () => { steps.push('revoke') },
    deleteAuthUser: async () => { steps.push('auth') },
    nowSeconds: NOW,
  })
  assert.deepEqual(steps, ['firestore:user-42', 'storage:users/user-42/'])
  assert.deepEqual(result, { ok: true, mode: 'wipe', deletedStorageFiles: 3, authDeleted: false })
})

test('fences writes before erasure and preserves the fence past Auth deletion', async () => {
  const steps = []
  const result = await executeAccountCleanup({
    auth: { uid: 'user-99', token: { auth_time: NOW - 30 } },
    deleteAccount: true,
    protectAccountWrites: async (uid) => {
      steps.push(`fence:${uid}`)
      return async () => { steps.push(`retain:${uid}`) }
    },
    deleteFirestoreUserTree: async (uid) => { steps.push(`firestore:${uid}`) },
    deleteStoragePrefix: async (prefix) => { steps.push(`storage:${prefix}`); return 2 },
    revokeTokens: async (uid) => { steps.push(`revoke:${uid}`) },
    deleteAuthUser: async (uid) => { steps.push(`auth:${uid}`) },
    nowSeconds: NOW,
  })
  assert.deepEqual(steps, [
    'fence:user-99',
    'firestore:user-99',
    'storage:users/user-99/',
    'revoke:user-99',
    'retain:user-99',
    'auth:user-99',
  ])
  assert.deepEqual(result, { ok: true, mode: 'delete', deletedStorageFiles: 2, authDeleted: true })
})

test('tolerates unprovisioned Storage bucket (404) without aborting account deletion', async () => {
  const result = await executeAccountCleanup({
    auth: { uid: 'user-7', token: { auth_time: NOW - 5 } },
    deleteAccount: true,
    protectAccountWrites: async () => async () => {},
    deleteFirestoreUserTree: async () => {},
    deleteStoragePrefix: async () => {
      const error = new Error('The specified bucket does not exist (not found)')
      error.code = 404
      throw error
    },
    deleteAuthUser: async () => {},
    nowSeconds: NOW,
  })
  assert.deepEqual(result, { ok: true, mode: 'delete', deletedStorageFiles: 0, authDeleted: true })
})

test('rejects cleanup before touching state if the signed-in account changed', async () => {
  await assert.rejects(
    () => executeAccountCleanup({
      auth: { uid: 'owner', token: { auth_time: NOW } },
      expectedUid: 'another-account',
      deleteAccount: true,
      protectAccountWrites: async () => assert.fail('Must not fence a mismatched UID'),
      deleteFirestoreUserTree: async () => assert.fail('Firestore cleanup must not run'),
      deleteStoragePrefix: async () => assert.fail('Storage cleanup must not run'),
      deleteAuthUser: async () => assert.fail('Auth cleanup must not run'),
      nowSeconds: NOW,
    }),
    (error) => error instanceof AccountCleanupError && error.code === 'permission-denied',
  )
})

test('enforces App Check fail-closed by default outside the local emulator', () => {
  assert.equal(resolveEnforceAppCheck({}), true)
  assert.equal(resolveEnforceAppCheck({ MIZAN_ENFORCE_APP_CHECK: 'true' }), true)
  assert.equal(resolveEnforceAppCheck({ MIZAN_ENFORCE_APP_CHECK: '1' }), true)
  assert.equal(resolveEnforceAppCheck({ MIZAN_ENFORCE_APP_CHECK: '' }), true)
  assert.equal(resolveEnforceAppCheck({ FUNCTIONS_EMULATOR: 'true' }), false)
  assert.equal(resolveEnforceAppCheck({ FUNCTIONS_EMULATOR: 'true', MIZAN_ENFORCE_APP_CHECK: 'true' }), false)
  assert.equal(resolveEnforceAppCheck({ MIZAN_ENFORCE_APP_CHECK: 'false' }), false)
})

test('retains the Auth account when a Storage cleanup fails for a real bucket', async () => {
  const error = Object.assign(new Error('object not found during pagination'), { code: 404 })
  await assert.rejects(
    () => executeAccountCleanup({
      auth: { uid: 'owner', token: { auth_time: NOW } },
      expectedUid: 'owner',
      deleteAccount: true,
      protectAccountWrites: async () => async () => assert.fail('The temporary fence must expire when cleanup fails'),
      deleteFirestoreUserTree: async () => {},
      deleteStoragePrefix: async () => { throw error },
      deleteAuthUser: async () => assert.fail('Auth cleanup must wait for Storage'),
      nowSeconds: NOW,
    }),
    error,
  )
})
