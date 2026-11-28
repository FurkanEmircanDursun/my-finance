import test from 'node:test'
import assert from 'node:assert/strict'
import { AccountCleanupError, executeAccountCleanup, MAX_RECENT_AUTH_SECONDS } from '../src/account-cleanup.js'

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
        deleteFirestoreUserTree: async () => { touched = true },
        deleteStoragePrefix: async () => { touched = true; return 0 },
        deleteAuthUser: async () => { touched = true },
        nowSeconds: NOW,
      }),
    (err) => err instanceof AccountCleanupError && err.code === 'failed-precondition',
  )
  assert.equal(touched, false)
})

test('wipes Firestore and Storage atomically while preserving Auth user in wipe mode', async () => {
  const steps = []
  const result = await executeAccountCleanup({
    auth: { uid: 'user-42', token: { auth_time: NOW - 86_400 } },
    deleteAccount: false,
    deleteFirestoreUserTree: async (uid) => { steps.push(`firestore:${uid}`) },
    deleteStoragePrefix: async (prefix) => { steps.push(`storage:${prefix}`); return 3 },
    revokeTokens: async () => { steps.push('revoke') },
    deleteAuthUser: async () => { steps.push('auth') },
    nowSeconds: NOW,
  })
  assert.deepEqual(steps, ['firestore:user-42', 'storage:users/user-42/'])
  assert.deepEqual(result, { ok: true, mode: 'wipe', deletedStorageFiles: 3, authDeleted: false })
})

test('deletes Firestore, Storage, revokes tokens, and deletes Auth user in strict order for deleteAccount', async () => {
  const steps = []
  const result = await executeAccountCleanup({
    auth: { uid: 'user-99', token: { auth_time: NOW - 30 } },
    deleteAccount: true,
    deleteFirestoreUserTree: async (uid) => { steps.push(`firestore:${uid}`) },
    deleteStoragePrefix: async (prefix) => { steps.push(`storage:${prefix}`); return 2 },
    revokeTokens: async (uid) => { steps.push(`revoke:${uid}`) },
    deleteAuthUser: async (uid) => { steps.push(`auth:${uid}`) },
    nowSeconds: NOW,
  })
  assert.deepEqual(steps, [
    'firestore:user-99',
    'storage:users/user-99/',
    'revoke:user-99',
    'auth:user-99',
  ])
  assert.deepEqual(result, { ok: true, mode: 'delete', deletedStorageFiles: 2, authDeleted: true })
})

test('tolerates unprovisioned Storage bucket (404) without aborting account deletion', async () => {
  const result = await executeAccountCleanup({
    auth: { uid: 'user-7', token: { auth_time: NOW - 5 } },
    deleteAccount: true,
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
