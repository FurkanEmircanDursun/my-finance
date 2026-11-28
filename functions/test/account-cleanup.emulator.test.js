import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'

const projectId = 'demo-my-finance-rules'
const functionsHost = process.env.MIZAN_FUNCTIONS_EMULATOR_HOST
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
const emulatorHosts = [
  functionsHost, authHost, process.env.FIRESTORE_EMULATOR_HOST, process.env.FIREBASE_STORAGE_EMULATOR_HOST,
]

if (!emulatorHosts.every(host => /^(127\.0\.0\.1|localhost):\d+$/.test(host ?? ''))) {
  throw new Error('Run against the loopback Auth, Firestore, Storage and Functions emulators.')
}

async function createSession() {
  const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: 'synthetic-test-password', returnSecureToken: true }),
  })
  assert.equal(response.status, 200)
  return await response.json()
}

async function openAnotherSession(email) {
  const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'synthetic-test-password', returnSecureToken: true }),
  })
  assert.equal(response.status, 200)
  return await response.json()
}

async function syncPreferences(session) {
  const path = `users/${session.localId}/meta/prefs`
  return fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${projectId}/databases/(default)/documents/${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.idToken}` },
    body: JSON.stringify({ fields: {
      theme: { stringValue: 'system' },
      periodGrouping: { stringValue: 'calendar' },
      _u: { integerValue: String(Date.now()) },
    } }),
  })
}

async function deleteAccount(idToken, expectedUid) {
  const response = await fetch(`http://${functionsHost}/${projectId}/europe-west1/deleteUserAccount`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { expectedUid } }),
  })
  return { status: response.status, body: await response.json() }
}

test('callable deletes the confirmed synthetic account and its complete scope only', async () => {
  const app = initializeApp({ projectId, storageBucket: `${projectId}.appspot.com` }, 'cleanup-test')
  try {
    const owner = await createSession()
    const other = await createSession()
    const secondDevice = await openAnotherSession(owner.email)
    const auth = getAuth(app)
    const db = getFirestore(app)
    const bucket = getStorage(app).bucket()
    const ownerPaths = [
      `users/${owner.localId}/transactions/legacy`,
      `users/${owner.localId}/meta/profile`,
      `users/${owner.localId}/notificationDeliveries/receipt`,
      `users/${owner.localId}/legalReceipts/2026-11-28`,
    ]
    const otherDoc = db.doc(`users/${other.localId}/transactions/legacy`)
    const ownerFile = bucket.file(`users/${owner.localId}/failed-statements/${'a'.repeat(64)}/source.pdf`)
    const otherFile = bucket.file(`users/${other.localId}/failed-statements/${'b'.repeat(64)}/report.json`)
    await Promise.all([
      ...ownerPaths.map(path => db.doc(path).set({ synthetic: true })),
      otherDoc.set({ synthetic: true }),
      ownerFile.save('synthetic-owner-pdf', { resumable: false }),
      otherFile.save('synthetic-other-report', { resumable: false }),
    ])
    assert.equal((await syncPreferences(secondDevice)).status, 200)

    const mismatch = await deleteAccount(owner.idToken, other.localId)
    assert.equal(mismatch.status, 403)
    assert.equal(mismatch.body.error.status, 'PERMISSION_DENIED')
    assert.equal((await db.doc(ownerPaths[0]).get()).exists, true)
    assert.equal((await ownerFile.exists())[0], true)

    const deletion = await deleteAccount(owner.idToken, owner.localId)
    assert.equal(deletion.status, 200, JSON.stringify(deletion.body))
    assert.deepEqual(deletion.body.result, { ok: true, mode: 'delete', deletedStorageFiles: 1, authDeleted: true })
    for (const path of ownerPaths) assert.equal((await db.doc(path).get()).exists, false)
    assert.equal((await ownerFile.exists())[0], false)
    await assert.rejects(auth.getUser(owner.localId), { code: 'auth/user-not-found' })
    const staleSessionWrite = await syncPreferences(secondDevice)
    assert.equal(staleSessionWrite.status, 403)
    assert.equal((await db.doc(`users/${owner.localId}/meta/prefs`).get()).exists, false)

    assert.equal((await otherDoc.get()).exists, true)
    assert.equal((await otherFile.exists())[0], true)
    assert.equal((await auth.getUser(other.localId)).uid, other.localId)
    assert.equal((await syncPreferences(other)).status, 200)
  } finally {
    await deleteApp(app)
  }
})
