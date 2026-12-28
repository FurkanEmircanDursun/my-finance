import { createHmac, timingSafeEqual } from 'node:crypto'

export const ENTITLEMENT_ID = 'neta_pro'
export const DEFAULT_SIGNATURE_TOLERANCE_SECONDS = 300
export const SYNC_THROTTLE_MS = 60_000
export const ENTITLEMENT_CACHE_TTL_MS = 5 * 60_000
const SAFE_UID_RE = /^[A-Za-z0-9:_-]{1,128}$/
const REVENUECAT_API_BASE = 'https://api.revenuecat.com'

const NO_ACCESS_CHANGE_TYPES = new Set([
  'PRICE_INCREASE_CONSENT_REQUIRED',
  'PRICE_INCREASE_CONSENT_APPROVED',
  'INVOICE_ISSUANCE',
  'EXPERIMENT_ENROLLMENT',
  'VIRTUAL_CURRENCY_TRANSACTION',
])

const globalEntitlementCache = {
  projectId: null,
  loadedAtMs: 0,
  byId: new Map(),
}

function safeEqualUtf8(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  const a = Buffer.from(left, 'utf8')
  const b = Buffer.from(right, 'utf8')
  if (a.length !== b.length || a.length === 0) return false
  return timingSafeEqual(a, b)
}

function headerValue(headers, name) {
  if (!headers || typeof headers !== 'object') return ''
  const target = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '')
    }
  }
  return ''
}

function parseSignatureHeader(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const parts = {}
  for (const segment of raw.split(',')) {
    const idx = segment.indexOf('=')
    if (idx <= 0) continue
    const key = segment.slice(0, idx).trim()
    const val = segment.slice(idx + 1).trim()
    if (key && val) parts[key] = val
  }
  const timestamp = Number(parts.t)
  if (!Number.isInteger(timestamp) || timestamp <= 0) return null
  if (typeof parts.v1 !== 'string' || !/^[0-9a-f]{64}$/i.test(parts.v1)) return null
  return { timestamp, v1: parts.v1.toLowerCase() }
}

/**
 * Verifies RevenueCat webhook Authorization header and optional HMAC signature.
 * Fails closed (503) if authSecret is unset or blank.
 */
export function verifyWebhookAuth({
  authorizationHeader = '',
  signatureHeader = '',
  rawBody = '',
  authSecret = '',
  hmacSecret = '',
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = DEFAULT_SIGNATURE_TOLERANCE_SECONDS,
}) {
  const expectedSecret = typeof authSecret === 'string' ? authSecret.trim() : ''
  if (!expectedSecret) {
    return { ok: false, status: 503, reason: 'unconfigured' }
  }

  const providedAuth = typeof authorizationHeader === 'string' ? authorizationHeader.trim() : ''
  const expectedBearer = `Bearer ${expectedSecret}`
  const authMatch = safeEqualUtf8(providedAuth, expectedSecret) || safeEqualUtf8(providedAuth, expectedBearer)
  if (!authMatch) {
    return { ok: false, status: 401, reason: 'unauthorized' }
  }

  const signingSecret = typeof hmacSecret === 'string' ? hmacSecret.trim() : ''
  if (signingSecret) {
    const parsed = parseSignatureHeader(signatureHeader)
    if (!parsed) {
      return { ok: false, status: 401, reason: 'invalid_signature' }
    }
    if (Math.abs(nowSeconds - parsed.timestamp) > toleranceSeconds) {
      return { ok: false, status: 401, reason: 'stale_signature' }
    }
    const bodyText = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '')
    const expectedHmac = createHmac('sha256', signingSecret)
      .update(`${parsed.timestamp}.${bodyText}`, 'utf8')
      .digest('hex')
    if (!safeEqualUtf8(parsed.v1, expectedHmac)) {
      return { ok: false, status: 401, reason: 'invalid_signature' }
    }
  }

  return { ok: true, status: 200 }
}

/**
 * Defensively parses a RevenueCat webhook payload. Unknown event types and
 * optional/null fields are accepted so future RevenueCat additions never break.
 */
export function parseRevenueCatEvent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, reason: 'invalid_body' }
  }
  const event = body.event
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    return { ok: false, reason: 'missing_event' }
  }
  const id = typeof event.id === 'string' ? event.id.trim() : ''
  const type = typeof event.type === 'string' ? event.type.trim().toUpperCase() : ''
  if (!id || id.length > 256 || !type || type.length > 128) {
    return { ok: false, reason: 'invalid_event_fields' }
  }
  return {
    ok: true,
    id,
    type,
    isTest: type === 'TEST',
    shouldReRead: type !== 'TEST' && !NO_ACCESS_CHANGE_TYPES.has(type),
    event,
  }
}

/**
 * Extracts unique, valid non-anonymous Firebase UIDs from any RevenueCat event.
 */
export function extractCandidateUids(event) {
  if (!event || typeof event !== 'object') return []
  const raw = []
  if (typeof event.app_user_id === 'string') raw.push(event.app_user_id)
  if (typeof event.original_app_user_id === 'string') raw.push(event.original_app_user_id)
  for (const field of ['aliases', 'transferred_from', 'transferred_to', 'redeemed_by']) {
    if (Array.isArray(event[field])) {
      for (const item of event[field]) {
        if (typeof item === 'string') raw.push(item)
      }
    }
  }
  const seen = new Set()
  const out = []
  for (const entry of raw) {
    const uid = entry.trim()
    if (!uid || uid.startsWith('$RCAnonymousID:') || !SAFE_UID_RE.test(uid) || seen.has(uid)) continue
    seen.add(uid)
    out.push(uid)
  }
  return out
}

async function fetchEntitlementLookupMap({
  projectId,
  secretKey,
  fetchImpl,
  cache = globalEntitlementCache,
  nowMs = Date.now(),
  forceReload = false,
}) {
  if (
    !forceReload &&
    cache.projectId === projectId &&
    cache.byId.size > 0 &&
    nowMs - cache.loadedAtMs < ENTITLEMENT_CACHE_TTL_MS
  ) {
    return cache.byId
  }

  const nextMap = new Map()
  let nextUrl = `${REVENUECAT_API_BASE}/v2/projects/${encodeURIComponent(projectId)}/entitlements`
  for (let page = 0; page < 10 && nextUrl; page++) {
    const res = await fetchImpl(nextUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${secretKey}`, Accept: 'application/json' },
    })
    if (!res.ok) {
      throw new Error(`RevenueCat entitlements fetch failed: HTTP ${res.status}`)
    }
    const payload = await res.json()
    const items = Array.isArray(payload?.items) ? payload.items : []
    for (const item of items) {
      if (typeof item?.id === 'string' && typeof item?.lookup_key === 'string') {
        nextMap.set(item.id, item.lookup_key)
      }
    }
    const nextPage = typeof payload?.next_page === 'string' && payload.next_page.startsWith('/v2/')
      ? `${REVENUECAT_API_BASE}${payload.next_page}`
      : null
    nextUrl = nextPage
  }

  cache.projectId = projectId
  cache.loadedAtMs = nowMs
  cache.byId = nextMap
  return nextMap
}

/**
 * Re-reads authoritative customer entitlements from RevenueCat REST API v2.
 * Never revokes on 404 or malformed payloads.
 */
export async function fetchCustomerEntitlementFromV2({
  projectId,
  secretKey,
  customerId,
  fetchImpl = globalThis.fetch,
  entitlementLookupCache = globalEntitlementCache,
  nowMs = Date.now(),
  entitlementId = ENTITLEMENT_ID,
}) {
  if (!projectId?.trim() || !secretKey?.trim()) {
    throw new Error('RevenueCat REST API v2 credentials are not configured')
  }
  const url = `${REVENUECAT_API_BASE}/v2/projects/${encodeURIComponent(projectId)}/customers/${encodeURIComponent(customerId)}`
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${secretKey}`, Accept: 'application/json' },
  })
  if (res.status === 404) {
    return { notFound: true, status: 404 }
  }
  if (!res.ok) {
    const err = new Error(`RevenueCat customer fetch failed: HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  const customer = await res.json()
  if (!customer || typeof customer !== 'object' || !Array.isArray(customer?.active_entitlements?.items)) {
    throw new Error('RevenueCat customer response missing active_entitlements.items')
  }

  let lookupMap = await fetchEntitlementLookupMap({
    projectId,
    secretKey,
    fetchImpl,
    cache: entitlementLookupCache,
    nowMs,
  })

  const items = customer.active_entitlements.items
  const hasUnknownId = items.some((item) => typeof item?.entitlement_id === 'string' && !lookupMap.has(item.entitlement_id))
  if (hasUnknownId) {
    lookupMap = await fetchEntitlementLookupMap({
      projectId,
      secretKey,
      fetchImpl,
      cache: entitlementLookupCache,
      nowMs,
      forceReload: true,
    })
  }

  let matched = null
  for (const item of items) {
    const lookupKey = lookupMap.get(item?.entitlement_id)
    if (lookupKey !== entitlementId) continue
    const rawExpiry = item?.expires_at
    const expiresAtMs = rawExpiry === null || rawExpiry === undefined ? null : Number(rawExpiry)
    if (expiresAtMs !== null && (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs)) continue
    matched = { expiresAtMs, isLifetime: expiresAtMs === null }
    break
  }

  const active = Boolean(matched)
  return {
    notFound: false,
    entitlement: {
      tier: active ? 'pro' : 'free',
      active,
      entitlementId,
      expiresAtMs: matched ? matched.expiresAtMs : null,
      isLifetime: matched ? matched.isLifetime : false,
      syncedAtMs: nowMs,
      source: 'revenuecat_v2',
    },
  }
}

export function mergeWithExistingEntitlement(existing, incoming, readStartedAtMs) {
  if (existing && Number.isFinite(existing.syncedAtMs) && existing.syncedAtMs > readStartedAtMs) {
    return { skip: true, reason: 'stale_read' }
  }
  const grandfathered = existing?.grandfathered === true
  const active = grandfathered || incoming.active
  return {
    skip: false,
    data: {
      tier: active ? 'pro' : 'free',
      active,
      entitlementId: incoming.entitlementId ?? ENTITLEMENT_ID,
      expiresAtMs: incoming.active ? incoming.expiresAtMs : null,
      isLifetime: incoming.active ? incoming.isLifetime : false,
      grandfathered,
      syncedAtMs: readStartedAtMs,
      source: incoming.source ?? 'revenuecat_v2',
    },
  }
}

/**
 * Full RevenueCat webhook handler pipeline (auth → parse → idempotency → v2 re-read → monotonic write).
 */
export async function processRevenueCatWebhook({
  headers = {},
  rawBody = '',
  body,
  env = process.env,
  isEventProcessed,
  recordEventProcessed,
  userExists,
  readExistingEntitlement,
  writeEntitlement,
  fetchImpl = globalThis.fetch,
  entitlementLookupCache = globalEntitlementCache,
  nowMs = () => Date.now(),
}) {
  const currentMs = nowMs()
  const authResult = verifyWebhookAuth({
    authorizationHeader: headerValue(headers, 'authorization'),
    signatureHeader: headerValue(headers, 'x-revenuecat-webhook-signature'),
    rawBody,
    authSecret: env?.REVENUECAT_WEBHOOK_AUTH_SECRET ?? '',
    hmacSecret: env?.REVENUECAT_WEBHOOK_HMAC_SECRET ?? '',
    nowSeconds: Math.floor(currentMs / 1000),
  })
  if (!authResult.ok) {
    return { status: authResult.status, body: { ok: false, error: authResult.reason } }
  }

  const parsed = parseRevenueCatEvent(body)
  if (!parsed.ok) {
    return { status: 400, body: { ok: false, error: parsed.reason } }
  }
  if (parsed.isTest) {
    return { status: 200, body: { ok: true, action: 'test' } }
  }

  if (await isEventProcessed(parsed.id)) {
    return { status: 200, body: { ok: true, action: 'duplicate' } }
  }

  const updatedUids = []
  if (parsed.shouldReRead) {
    const projectId = env?.REVENUECAT_PROJECT_ID ?? ''
    const secretKey = env?.REVENUECAT_API_V2_SECRET_KEY ?? ''
    const candidates = extractCandidateUids(parsed.event)

    for (const uid of candidates) {
      const exists = await userExists(uid)
      if (!exists) continue
      const readStartedAtMs = nowMs()
      let result
      try {
        result = await fetchCustomerEntitlementFromV2({
          projectId,
          secretKey,
          customerId: uid,
          fetchImpl,
          entitlementLookupCache,
          nowMs: readStartedAtMs,
        })
      } catch (error) {
        return {
          status: 500,
          body: { ok: false, error: 'upstream_reread_failed', code: error?.status ?? 'error' },
        }
      }
      if (result.notFound) {
        // Never revoke on 404 (wrong project/key or deleted RC customer). Keep retrying.
        return { status: 500, body: { ok: false, error: 'customer_not_found' } }
      }
      const existing = await readExistingEntitlement(uid)
      const merged = mergeWithExistingEntitlement(existing, result.entitlement, readStartedAtMs)
      if (!merged.skip) {
        await writeEntitlement(uid, merged.data, readStartedAtMs)
        updatedUids.push(uid)
      }
    }
  }

  await recordEventProcessed(parsed.id, {
    type: parsed.type,
    processedAtMs: nowMs(),
    updatedCount: updatedUids.length,
  })

  return { status: 200, body: { ok: true, action: 'processed', updatedUids } }
}

/**
 * Post-login / post-restore authoritative sync for a single authenticated UID.
 */
export async function syncSingleUserEntitlement({
  uid,
  env = process.env,
  readExistingEntitlement,
  writeEntitlement,
  fetchImpl = globalThis.fetch,
  entitlementLookupCache = globalEntitlementCache,
  nowMs = () => Date.now(),
  throttleMs = SYNC_THROTTLE_MS,
}) {
  if (typeof uid !== 'string' || !SAFE_UID_RE.test(uid) || uid.startsWith('$RCAnonymousID:')) {
    const err = new Error('Invalid user ID')
    err.code = 'invalid-argument'
    throw err
  }
  const existing = await readExistingEntitlement(uid)
  const currentMs = nowMs()
  if (existing && Number.isFinite(existing.syncedAtMs) && currentMs - existing.syncedAtMs < throttleMs) {
    return { throttled: true, entitlement: existing }
  }
  const projectId = env?.REVENUECAT_PROJECT_ID ?? ''
  const secretKey = env?.REVENUECAT_API_V2_SECRET_KEY ?? ''
  if (!projectId.trim() || !secretKey.trim()) {
    const err = new Error('RevenueCat server credentials are not configured')
    err.code = 'failed-precondition'
    throw err
  }
  const result = await fetchCustomerEntitlementFromV2({
    projectId,
    secretKey,
    customerId: uid,
    fetchImpl,
    entitlementLookupCache,
    nowMs: currentMs,
  })
  if (result.notFound) {
    const fallback = mergeWithExistingEntitlement(
      existing,
      {
        tier: 'free',
        active: false,
        entitlementId: ENTITLEMENT_ID,
        expiresAtMs: null,
        isLifetime: false,
        source: 'revenuecat_v2_absent',
      },
      currentMs,
    )
    if (!fallback.skip) {
      await writeEntitlement(uid, fallback.data, currentMs)
      return { throttled: false, entitlement: fallback.data }
    }
    return { throttled: false, entitlement: existing }
  }
  const merged = mergeWithExistingEntitlement(existing, result.entitlement, currentMs)
  if (!merged.skip) {
    await writeEntitlement(uid, merged.data, currentMs)
    return { throttled: false, entitlement: merged.data }
  }
  return { throttled: false, entitlement: existing }
}
