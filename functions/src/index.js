import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldPath, FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { getStorage } from 'firebase-admin/storage'
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https'
import { onDocumentUpdated } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { logger } from 'firebase-functions'
import { AccountCleanupError, executeAccountCleanup, resolveEnforceAppCheck } from './account-cleanup.js'
import { processRevenueCatWebhook, syncSingleUserEntitlement } from './revenuecat-webhook.js'
import {
  parserFixDeliveryId,
  parserFixMessageFor,
  shouldNotifyParserFix,
} from './parser-notifications.js'
import {
  cleanupExpiredDeliveries,
  cleanupExpiredFailedStatements,
  deliveryId,
  deliverOnce,
  dueReminders,
  isExpiredFailedStatementObject,
  istanbulDate,
  messageFor,
  TIME_ZONE,
} from './reminder-plan.js'

initializeApp()
const db = getFirestore()
const auth = getAuth()
const messaging = getMessaging()
const DAY_MS = 86_400_000
const ACCOUNT_CLEANUP_TIMEOUT_SECONDS = 120
const ACCOUNT_ERASURE_LEASE_MS = (ACCOUNT_CLEANUP_TIMEOUT_SECONDS + 60) * 1000
// ID tokens may stay usable for one hour, including on a device that signed in
// just before Auth deleted the user. Leave a buffer for expiry and clock skew.
const DELETED_ACCOUNT_WRITE_BLOCK_MS = 2 * 60 * 60 * 1000
const ENFORCE_APP_CHECK = resolveEnforceAppCheck(process.env)
const accountErasure = db.collection('accountErasure')

async function openAccountWriteFence(uid) {
  try {
    await auth.getUser(uid)
  } catch (error) {
    if (error?.code === 'auth/user-not-found') {
      throw new AccountCleanupError('unauthenticated', 'Authentication is required.')
    }
    throw error
  }

  const fence = accountErasure.doc(uid)
  const operationId = randomUUID()
  await db.runTransaction(async transaction => {
    const existing = (await transaction.get(fence)).data()
    const now = Date.now()
    if (existing?.leaseUntil?.toMillis() > now) {
      throw new AccountCleanupError('aborted', 'Account deletion is already in progress.')
    }
    const leaseUntil = Timestamp.fromMillis(now + ACCOUNT_ERASURE_LEASE_MS)
    transaction.set(fence, { operationId, leaseUntil, expiresAt: leaseUntil })
  })

  // Extend the fence before calling Auth, even if Auth's reply is lost.
  return () => db.runTransaction(async transaction => {
    const existing = (await transaction.get(fence)).data()
    if (existing?.operationId !== operationId) {
      throw new AccountCleanupError('aborted', 'Account deletion is already in progress.')
    }
    transaction.update(fence, { expiresAt: Timestamp.fromMillis(Date.now() + DELETED_ACCOUNT_WRITE_BLOCK_MS) })
  })
}

/** One shared hourly job, not one Scheduler job per card or account. */
export const monthlyStatementReminders = onSchedule({
  schedule: '0 * * * *', timeZone: TIME_ZONE, region: 'europe-west1',
  memory: '256MiB', maxInstances: 1, minInstances: 0, concurrency: 1,
  timeoutSeconds: 300, retryCount: 0,
}, async (event) => {
  const now = new Date()
  const scheduled = event.scheduleTime ? new Date(event.scheduleTime) : now
  // Do not deliver a historical job after its intended hour has passed.
  if (!Number.isFinite(scheduled.getTime()) || now.getTime() - scheduled.getTime() > 55 * 60_000) return
  const hour = istanbulDate(scheduled).hour
  let cursor
  let sent = 0
  let failed = 0
  do {
    let query = db.collectionGroup('pushDevices').where('hour', '==', hour).orderBy(FieldPath.documentId()).limit(100)
    if (cursor) query = query.startAfter(cursor)
    const page = await query.get()
    const accounts = new Map()
    for (const deviceDoc of page.docs) {
      // Only the user-owned path supported by the client is eligible.
      const path = deviceDoc.ref.path.split('/')
      if (path.length !== 4 || path[0] !== 'users' || path[2] !== 'pushDevices') continue
      const device = deviceDoc.data()
      if (device.enabled !== true) continue
      if (!device.updatedAt?.toMillis || device.updatedAt.toMillis() < now.getTime() - 90 * DAY_MS) {
        await deviceDoc.ref.delete()
        continue
      }
      if (typeof device.token !== 'string' || device.token.length < 20 || device.token.length > 4096) continue
      const uid = path[1]
      if (!accounts.has(uid)) {
        const [profileDoc, prefsDoc] = await db.getAll(
          db.doc(`users/${uid}/meta/profile`), db.doc(`users/${uid}/meta/prefs`),
          { fieldMask: ['cards', '_d', 'reminders'] },
        )
        accounts.set(uid, { profile: profileDoc.data(), accountPrefs: prefsDoc.data() })
      }
      const { profile, accountPrefs } = accounts.get(uid)
      const preferences = accountPrefs?.reminders
      if (accountPrefs?._d || (preferences && (preferences.enabled !== true || preferences.cloudPush !== true || preferences.hour !== hour))) continue
      const reminders = dueReminders(profile, device, scheduled)
      let verifiedDeviceStillOptedIn = false
      for (const reminder of reminders) {
        const id = deliveryId(deviceDoc.ref.path, reminder)
        const receipt = db.doc(`users/${path[1]}/notificationDeliveries/${id}`)
        const result = await deliverOnce({
          claim: async () => {
            // Re-verify opt-out only once per multi-reminder device; single-reminder
            // devices were just read in this page query, avoiding an extra read per push.
            if (reminders.length > 1 && verifiedDeviceStillOptedIn) {
              const latest = (await deviceDoc.ref.get()).data()
              if (latest?.enabled !== true || latest.token !== device.token || latest.hour !== hour) return false
            }
            verifiedDeviceStillOptedIn = true
            try {
              return await db.runTransaction(async transaction => {
                const erasure = (await transaction.get(accountErasure.doc(uid))).data()
                if (erasure?.expiresAt?.toMillis() > Date.now()) return false
                transaction.create(receipt, { status: 'claimed', createdAt: FieldValue.serverTimestamp(), expireAt: Timestamp.fromMillis(now.getTime() + 45 * DAY_MS) })
                return true
              })
            } catch (error) {
              if (error?.code === 6 || error?.code === 'already-exists') return false
              throw error
            }
          },
          send: (message) => messaging.send(message),
          finish: async (_id, status) => { await receipt.update({ status, completedAt: FieldValue.serverTimestamp() }) },
          invalidate: () => deviceDoc.ref.delete(),
        }, id, messageFor(device.token, reminder, id, uid))
        if (result === 'sent') sent++
        if (result === 'failed') failed++
      }
    }
    cursor = page.size === 100 ? page.docs.at(-1) : undefined
  } while (cursor)

  // Daily cleanup in the existing job. No extra Scheduler job or billed TTL deletes.
  const cutoff = Timestamp.fromDate(now)
  const removed = await cleanupExpiredDeliveries(hour, async size => {
    const expired = await db.collectionGroup('notificationDeliveries').where('expireAt', '<', cutoff).limit(size).get()
    if (!expired.size) return 0
    const batch = db.batch()
    expired.docs.forEach((item) => batch.delete(item.ref))
    await batch.commit()
    return expired.size
  })
  let removedDiagnostics = 0
  try {
    removedDiagnostics = await cleanupExpiredFailedStatements(hour, async (maxDeletes) => {
      const bucket = getStorage().bucket()
      let deleted = 0
      let pageToken
      for (let page = 0; page < 5 && deleted < maxDeletes; page++) {
        const [files, nextQuery] = await bucket.getFiles({
          prefix: 'users/',
          autoPaginate: false,
          maxResults: 200,
          ...(pageToken ? { pageToken } : {}),
        })
        for (const file of files) {
          if (deleted >= maxDeletes) break
          if (!isExpiredFailedStatementObject(file.name, file.metadata?.timeCreated, now.getTime())) continue
          await file.delete({ ignoreNotFound: true })
          deleted++
        }
        pageToken = nextQuery?.pageToken
        if (!pageToken) break
      }
      return deleted
    })
  } catch (error) {
    logger.warn('Failed-statement storage cleanup skipped', {
      code: typeof error?.code === 'string' ? error.code : 'unknown',
    })
  }

  let removedErasureFences = 0
  try {
    removedErasureFences = await cleanupExpiredDeliveries(hour, size => db.runTransaction(async transaction => {
      const expired = await transaction.get(accountErasure.where('expiresAt', '<=', cutoff).limit(size))
      expired.docs.forEach(item => transaction.delete(item.ref))
      return expired.size
    }))
  } catch (error) {
    logger.warn('Expired account-erasure fences cleanup skipped', {
      code: typeof error?.code === 'string' ? error.code : 'unknown',
    })
  }

  if (failed) logger.warn('Monthly reminder delivery finished with failures', { sent, failed, removed, removedDiagnostics, removedErasureFences })
  else if (sent || removed || removedDiagnostics || removedErasureFences) logger.info('Monthly reminder delivery finished', { sent, removed, removedDiagnostics, removedErasureFences })
})

async function deleteStoragePrefixObjects(prefix) {
  const bucket = getStorage().bucket()
  let deleted = 0
  let pageToken
  do {
    const [files, nextQuery] = await bucket.getFiles({
      prefix,
      versions: true,
      autoPaginate: false,
      maxResults: 200,
      ...(pageToken ? { pageToken } : {}),
    })
    if (files.length) {
      await Promise.all(files.map((file) => file.delete({ ignoreNotFound: true })))
      deleted += files.length
    }
    pageToken = nextQuery?.pageToken
  } while (pageToken)
  return deleted
}

async function handleCleanupCall(request, deleteAccount) {
  try {
    let cleanupAuth = request.auth
    const nativeIdToken = request.data?.nativeIdToken
    if (deleteAccount && nativeIdToken !== undefined) {
      if (!cleanupAuth?.uid || typeof nativeIdToken !== 'string' || nativeIdToken.length > 8192) {
        throw new AccountCleanupError('unauthenticated', 'Authentication is required.')
      }
      const decoded = await auth.verifyIdToken(nativeIdToken, true).catch(() => null)
      if (decoded?.uid !== cleanupAuth.uid || decoded.firebase?.sign_in_provider !== 'apple.com') {
        throw new AccountCleanupError('permission-denied', 'The signed-in account changed.')
      }
      cleanupAuth = { uid: cleanupAuth.uid, token: decoded }
    }
    const outcome = await executeAccountCleanup({
      auth: cleanupAuth,
      expectedUid: request.data?.expectedUid,
      deleteAccount,
      protectAccountWrites: openAccountWriteFence,
      deleteFirestoreUserTree: async (uid) => {
        await db.recursiveDelete(db.doc(`users/${uid}`))
      },
      deleteStoragePrefix: deleteStoragePrefixObjects,
      revokeTokens: (uid) => auth.revokeRefreshTokens(uid),
      deleteAuthUser: (uid) => auth.deleteUser(uid),
    })
    logger.info('Account cloud cleanup completed', {
      mode: outcome.mode,
      deletedStorageFiles: outcome.deletedStorageFiles,
      authDeleted: outcome.authDeleted,
    })
    return outcome
  } catch (error) {
    if (error instanceof AccountCleanupError) {
      throw new HttpsError(error.code, error.message)
    }
    logger.error('Account cloud cleanup failed', {
      mode: deleteAccount ? 'delete' : 'wipe',
      code: typeof error?.code === 'string' ? error.code : 'unknown',
    })
    throw new HttpsError('internal', 'Account cleanup could not be completed.')
  }
}

const cleanupOptions = {
  region: 'europe-west1',
  memory: '256MiB',
  maxInstances: 10,
  minInstances: 0,
  timeoutSeconds: ACCOUNT_CLEANUP_TIMEOUT_SECONDS,
  enforceAppCheck: ENFORCE_APP_CHECK,
}

/** Wipes Firestore subcollections and Storage objects for the authenticated caller. */
export const wipeUserCloudData = onCall(cleanupOptions, (request) => handleCleanupCall(request, false))

/** Deletes cloud data and closes the Firebase Auth account after recent-auth verification. */
export const deleteUserAccount = onCall(cleanupOptions, (request) => handleCleanupCall(request, true))

const billingWebhookEvents = db.collection('billingWebhookEvents')

async function writeEntitlementMonotonic(uid, incoming, readStartedAtMs) {
  const ref = db.doc(`users/${uid}/meta/entitlement`)
  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref)
    const existing = snap.exists ? snap.data() : null
    if (existing && Number.isFinite(existing.syncedAtMs) && existing.syncedAtMs > readStartedAtMs) {
      return
    }
    const grandfathered = existing?.grandfathered === true
    const active = grandfathered || incoming.active === true
    transaction.set(ref, {
      tier: active ? 'pro' : 'free',
      active,
      entitlementId: incoming.entitlementId,
      expiresAtMs: incoming.active ? incoming.expiresAtMs : null,
      isLifetime: incoming.active ? incoming.isLifetime === true : false,
      grandfathered,
      syncedAtMs: readStartedAtMs,
      source: incoming.source,
      updatedAt: FieldValue.serverTimestamp(),
    })
  })
}

/** Authoritative RevenueCat webhook receiver (europe-west1, fail-closed auth + v2 re-read). */
export const revenueCatWebhook = onRequest({
  region: 'europe-west1',
  memory: '256MiB',
  maxInstances: 10,
  minInstances: 0,
  timeoutSeconds: 30,
  secrets: [
    'REVENUECAT_PROJECT_ID',
    'REVENUECAT_API_V2_SECRET_KEY',
    'REVENUECAT_WEBHOOK_AUTH_SECRET',
  ],
}, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method_not_allowed' })
    return
  }
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {})
  const outcome = await processRevenueCatWebhook({
    headers: req.headers,
    rawBody,
    body: req.body,
    env: process.env,
    isEventProcessed: async (eventId) => (await billingWebhookEvents.doc(eventId).get()).exists,
    recordEventProcessed: async (eventId, meta) => {
      await billingWebhookEvents.doc(eventId).set({
        ...meta,
        recordedAt: FieldValue.serverTimestamp(),
      })
    },
    userExists: async (uid) => {
      try {
        await auth.getUser(uid)
        return true
      } catch (error) {
        if (error?.code === 'auth/user-not-found') return false
        throw error
      }
    },
    readExistingEntitlement: async (uid) => {
      const snap = await db.doc(`users/${uid}/meta/entitlement`).get()
      return snap.exists ? snap.data() : null
    },
    writeEntitlement: writeEntitlementMonotonic,
  })
  if (outcome.status >= 500) {
    logger.warn('RevenueCat webhook deferred for retry', { status: outcome.status, error: outcome.body?.error })
  }
  res.status(outcome.status).json(outcome.body)
})

/** Post-login / post-restore RevenueCat entitlement refresh for the signed-in non-anonymous user. */
export const syncRevenueCatEntitlement = onCall({
  region: 'europe-west1',
  memory: '256MiB',
  maxInstances: 10,
  minInstances: 0,
  timeoutSeconds: 30,
  enforceAppCheck: ENFORCE_APP_CHECK,
  secrets: [
    'REVENUECAT_PROJECT_ID',
    'REVENUECAT_API_V2_SECRET_KEY',
  ],
}, async (request) => {
  const uid = request.auth?.uid
  const provider = request.auth?.token?.firebase?.sign_in_provider
  if (!uid || provider === 'anonymous') {
    throw new HttpsError('unauthenticated', 'Authentication is required.')
  }
  try {
    return await syncSingleUserEntitlement({
      uid,
      env: process.env,
      readExistingEntitlement: async (targetUid) => {
        const snap = await db.doc(`users/${targetUid}/meta/entitlement`).get()
        return snap.exists ? snap.data() : null
      },
      writeEntitlement: writeEntitlementMonotonic,
    })
  } catch (error) {
    if (error?.code === 'failed-precondition') {
      throw new HttpsError('failed-precondition', 'Billing sync is not configured.')
    }
    logger.warn('RevenueCat entitlement sync failed', { code: typeof error?.status === 'number' ? error.status : 'unknown' })
    throw new HttpsError('unavailable', 'Entitlement sync could not be completed.')
  }
})

/**
 * Fires when an operator marks a user's `pendingParserRequests/{reportId}` as
 * `resolved` after publishing a declarative parser rules update. Sends a
 * zero-PII FCM notification to the user's enabled devices so opening Neta
 * automatically re-parses the locally queued PDF.
 */
export const notifyParserFixReady = onDocumentUpdated({
  document: 'users/{uid}/pendingParserRequests/{reportId}',
  region: 'europe-west1',
  memory: '256MiB',
  maxInstances: 5,
  minInstances: 0,
  timeoutSeconds: 60,
}, async (event) => {
  const before = event.data?.before?.data()
  const after = event.data?.after?.data()
  if (!shouldNotifyParserFix(before, after)) return

  const { uid, reportId } = event.params
  const devicesSnap = await db.collection(`users/${uid}/pushDevices`).where('enabled', '==', true).limit(20).get()
  if (devicesSnap.empty) return

  let sent = 0
  let failed = 0
  const now = Date.now()
  for (const deviceDoc of devicesSnap.docs) {
    const device = deviceDoc.data()
    if (typeof device.token !== 'string' || device.token.length < 20 || device.token.length > 4096) continue
    const id = parserFixDeliveryId(deviceDoc.ref.path, reportId)
    const receipt = db.doc(`users/${uid}/notificationDeliveries/${id}`)
    const outcome = await deliverOnce({
      claim: async () => {
        try {
          return await db.runTransaction(async (transaction) => {
            const erasure = (await transaction.get(accountErasure.doc(uid))).data()
            if (erasure?.expiresAt?.toMillis() > Date.now()) return false
            transaction.create(receipt, {
              status: 'claimed',
              createdAt: FieldValue.serverTimestamp(),
              expireAt: Timestamp.fromMillis(now + 45 * DAY_MS),
            })
            return true
          })
        } catch (error) {
          if (error?.code === 6 || error?.code === 'already-exists') return false
          throw error
        }
      },
      send: (message) => messaging.send(message),
      finish: async (_id, status) => { await receipt.update({ status, completedAt: FieldValue.serverTimestamp() }) },
      invalidate: () => deviceDoc.ref.delete(),
    }, id, parserFixMessageFor(device.token, reportId, id, uid))
    if (outcome === 'sent') sent++
    if (outcome === 'failed') failed++
  }

  if (sent || failed) {
    logger.info('Parser fix push delivery finished', { sent, failed })
  }
})
