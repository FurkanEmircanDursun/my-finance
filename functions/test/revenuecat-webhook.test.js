import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import {
  extractCandidateUids,
  processRevenueCatWebhook,
  syncSingleUserEntitlement,
  verifyWebhookAuth,
} from '../src/revenuecat-webhook.js'

const NOW_MS = 1_800_000_000_000
const NOW_SEC = Math.floor(NOW_MS / 1000)
const ENV = {
  REVENUECAT_WEBHOOK_AUTH_SECRET: 'test-webhook-secret-token',
  REVENUECAT_PROJECT_ID: 'proj_test_123',
  REVENUECAT_API_V2_SECRET_KEY: 'sk_test_v2_key',
}

function makeDeps(overrides = {}) {
  const processed = new Map()
  const entitlements = new Map()
  const users = new Set(['uid_owner', 'uid_target'])
  const fetchCalls = []
  return {
    processed,
    entitlements,
    users,
    fetchCalls,
    isEventProcessed: async (id) => processed.has(id),
    recordEventProcessed: async (id, meta) => { processed.set(id, meta) },
    userExists: async (uid) => users.has(uid),
    readExistingEntitlement: async (uid) => entitlements.get(uid) ?? null,
    writeEntitlement: async (uid, data) => { entitlements.set(uid, data) },
    nowMs: () => NOW_MS,
    fetchImpl: async (url) => {
      fetchCalls.push(url)
      if (url.endsWith('/entitlements')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ items: [{ id: 'entl_neta', lookup_key: 'neta_pro' }], next_page: null }),
        }
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          active_entitlements: {
            items: [{ entitlement_id: 'entl_neta', expires_at: NOW_MS + 86_400_000 }],
          },
        }),
      }
    },
    ...overrides,
  }
}

function sign(rawBody, secret, timestamp = NOW_SEC) {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex')
  return `t=${timestamp},v1=${v1}`
}

test('verifyWebhookAuth fails closed when auth secret is missing', () => {
  const result = verifyWebhookAuth({ authorizationHeader: 'anything', authSecret: '' })
  assert.equal(result.ok, false)
  assert.equal(result.status, 503)
})

test('verifyWebhookAuth rejects missing/wrong Authorization and accepts exact or Bearer token', () => {
  assert.equal(verifyWebhookAuth({ authorizationHeader: '', authSecret: 'secret' }).status, 401)
  assert.equal(verifyWebhookAuth({ authorizationHeader: 'wrong', authSecret: 'secret' }).status, 401)
  assert.equal(verifyWebhookAuth({ authorizationHeader: 'secret', authSecret: 'secret' }).ok, true)
  assert.equal(verifyWebhookAuth({ authorizationHeader: 'Bearer secret', authSecret: 'secret' }).ok, true)
})

test('verifyWebhookAuth validates optional HMAC signature and timestamp window', () => {
  const rawBody = '{"api_version":"1.0","event":{"id":"evt_1","type":"TEST"}}'
  const sig = sign(rawBody, 'hmac-key', NOW_SEC)
  assert.equal(verifyWebhookAuth({
    authorizationHeader: 'Bearer secret',
    signatureHeader: sig,
    rawBody,
    authSecret: 'secret',
    hmacSecret: 'hmac-key',
    nowSeconds: NOW_SEC,
  }).ok, true)

  assert.equal(verifyWebhookAuth({
    authorizationHeader: 'Bearer secret',
    signatureHeader: sign(rawBody, 'wrong-key', NOW_SEC),
    rawBody,
    authSecret: 'secret',
    hmacSecret: 'hmac-key',
    nowSeconds: NOW_SEC,
  }).status, 401)

  assert.equal(verifyWebhookAuth({
    authorizationHeader: 'Bearer secret',
    signatureHeader: sign(rawBody, 'hmac-key', NOW_SEC - 600),
    rawBody,
    authSecret: 'secret',
    hmacSecret: 'hmac-key',
    nowSeconds: NOW_SEC,
  }).status, 401)
})

test('TEST event answers 200 without writing any state', async () => {
  const deps = makeDeps()
  const body = { api_version: '1.0', event: { id: 'evt_test', type: 'TEST' } }
  const res = await processRevenueCatWebhook({
    headers: { authorization: `Bearer ${ENV.REVENUECAT_WEBHOOK_AUTH_SECRET}` },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.action, 'test')
  assert.equal(deps.processed.size, 0)
  assert.equal(deps.entitlements.size, 0)
})

test('duplicate event ID is idempotent and skips re-read', async () => {
  const deps = makeDeps()
  const body = { api_version: '1.0', event: { id: 'evt_dup', type: 'INITIAL_PURCHASE', app_user_id: 'uid_owner' } }
  const first = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  const callsAfterFirst = deps.fetchCalls.length
  const second = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(first.status, 200)
  assert.equal(second.status, 200)
  assert.equal(second.body.action, 'duplicate')
  assert.equal(deps.fetchCalls.length, callsAfterFirst)
})

test('CANCELLATION keeps pro access active when REST API v2 still reports active entitlement', async () => {
  const deps = makeDeps()
  const body = { api_version: '1.0', event: { id: 'evt_cancel', type: 'CANCELLATION', app_user_id: 'uid_owner' } }
  const res = await processRevenueCatWebhook({
    headers: { authorization: `Bearer ${ENV.REVENUECAT_WEBHOOK_AUTH_SECRET}` },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  const stored = deps.entitlements.get('uid_owner')
  assert.equal(stored.tier, 'pro')
  assert.equal(stored.active, true)
  assert.equal(stored.expiresAtMs, NOW_MS + 86_400_000)
})

test('NON_RENEWING_PURCHASE grants lifetime pro with expiresAtMs null', async () => {
  const deps = makeDeps({
    fetchImpl: async (url) => {
      if (url.endsWith('/entitlements')) {
        return { ok: true, status: 200, json: async () => ({ items: [{ id: 'entl_neta', lookup_key: 'neta_pro' }] }) }
      }
      return { ok: true, status: 200, json: async () => ({ active_entitlements: { items: [{ entitlement_id: 'entl_neta', expires_at: null }] } }) }
    },
  })
  const body = { api_version: '1.0', event: { id: 'evt_life', type: 'NON_RENEWING_PURCHASE', app_user_id: 'uid_owner' } }
  const res = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  assert.equal(deps.entitlements.get('uid_owner').isLifetime, true)
  assert.equal(deps.entitlements.get('uid_owner').expiresAtMs, null)
})

test('TRANSFER extracts and updates both transferred_from and transferred_to UIDs, skipping anonymous IDs', async () => {
  const candidates = extractCandidateUids({
    transferred_from: ['$RCAnonymousID:abc', 'uid_owner'],
    transferred_to: ['uid_target'],
  })
  assert.deepEqual(candidates, ['uid_owner', 'uid_target'])

  const deps = makeDeps()
  const body = {
    api_version: '1.0',
    event: { id: 'evt_xfer', type: 'TRANSFER', transferred_from: ['$RCAnonymousID:abc', 'uid_owner'], transferred_to: ['uid_target'] },
  }
  const res = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.updatedUids, ['uid_owner', 'uid_target'])
})

test('out-of-order stale webhook read does not overwrite a newer syncedAtMs record', async () => {
  const deps = makeDeps()
  deps.entitlements.set('uid_owner', { tier: 'pro', active: true, grandfathered: false, syncedAtMs: NOW_MS + 10_000 })
  const body = { api_version: '1.0', event: { id: 'evt_old', type: 'EXPIRATION', app_user_id: 'uid_owner' } }
  const res = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  assert.equal(deps.entitlements.get('uid_owner').syncedAtMs, NOW_MS + 10_000)
  assert.equal(deps.entitlements.get('uid_owner').tier, 'pro')
})

test('grandfathered users keep pro access even when RevenueCat v2 reports no active entitlements', async () => {
  const deps = makeDeps({
    fetchImpl: async (url) => {
      if (url.endsWith('/entitlements')) {
        return { ok: true, status: 200, json: async () => ({ items: [{ id: 'entl_neta', lookup_key: 'neta_pro' }] }) }
      }
      return { ok: true, status: 200, json: async () => ({ active_entitlements: { items: [] } }) }
    },
  })
  deps.entitlements.set('uid_owner', { tier: 'pro', active: true, grandfathered: true, syncedAtMs: NOW_MS - 10_000 })
  const body = { api_version: '1.0', event: { id: 'evt_exp', type: 'EXPIRATION', app_user_id: 'uid_owner' } }
  const res = await processRevenueCatWebhook({
    headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
    rawBody: JSON.stringify(body),
    body,
    env: ENV,
    ...deps,
  })
  assert.equal(res.status, 200)
  assert.equal(deps.entitlements.get('uid_owner').tier, 'pro')
  assert.equal(deps.entitlements.get('uid_owner').grandfathered, true)
})

test('upstream 404 or 500 does not revoke entitlement and does not mark event processed', async () => {
  for (const status of [404, 500]) {
    const deps = makeDeps({
      fetchImpl: async () => ({ ok: false, status, json: async () => ({}) }),
    })
    deps.entitlements.set('uid_owner', { tier: 'pro', active: true, syncedAtMs: NOW_MS - 5000 })
    const body = { api_version: '1.0', event: { id: `evt_err_${status}`, type: 'EXPIRATION', app_user_id: 'uid_owner' } }
    const res = await processRevenueCatWebhook({
      headers: { authorization: ENV.REVENUECAT_WEBHOOK_AUTH_SECRET },
      rawBody: JSON.stringify(body),
      body,
      env: ENV,
      ...deps,
    })
    assert.equal(res.status, 500)
    assert.equal(deps.processed.has(`evt_err_${status}`), false)
    assert.equal(deps.entitlements.get('uid_owner').tier, 'pro')
  }
})

test('syncSingleUserEntitlement refreshes user and respects 60s throttle', async () => {
  const deps = makeDeps()
  const first = await syncSingleUserEntitlement({ uid: 'uid_owner', env: ENV, ...deps })
  assert.equal(first.throttled, false)
  assert.equal(first.entitlement.tier, 'pro')

  const second = await syncSingleUserEntitlement({
    uid: 'uid_owner',
    env: ENV,
    ...deps,
    nowMs: () => NOW_MS + 10_000,
  })
  assert.equal(second.throttled, true)
})
