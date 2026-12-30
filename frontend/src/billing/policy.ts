import { cloudAvailable } from '../firebase/available'
import { refreshRemoteConfig, subscribeRemoteConfig } from '../platform/remoteConfig'
import { clampInt } from '../platform/remoteConfigSchema'
import type { BillingPackageKind, MonetizationPolicy } from './types'

export const NETA_PRO_ENTITLEMENT = 'neta_pro'

export const FREE_LIMITS = {
  maxCards: 1,
  maxMonthlyStatements: 2,
} as const

export const BILLING_POLICY_CACHE_KEY = 'neta:billing-policy:v1'

const VALID_PLANS = new Set<BillingPackageKind>(['monthly', 'quarterly', 'semiannual', 'annual'])

export const DEFAULT_MONETIZATION_POLICY: MonetizationPolicy = {
  enforcementEnabled: false,
  offeringId: 'default',
  lifetimeEnabled: false,
  grandfatheredBeforeMs: 0,
  freeMaxCards: FREE_LIMITS.maxCards,
  freeMaxMonthlyStatements: FREE_LIMITS.maxMonthlyStatements,
  defaultPlan: 'annual',
  postImportOfferEnabled: true,
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
  }
  return fallback
}

function parseTimestamp(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim())
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0
}

function parseDefaultPlan(value: unknown): BillingPackageKind {
  if (typeof value === 'string') {
    const norm = value.trim().toLowerCase() as BillingPackageKind
    if (VALID_PLANS.has(norm)) return norm
  }
  return DEFAULT_MONETIZATION_POLICY.defaultPlan
}

export function parseMonetizationPolicy(raw: Record<string, unknown>): MonetizationPolicy {
  const offeringId = typeof raw.paywall_offering_id === 'string' && raw.paywall_offering_id.trim()
    ? raw.paywall_offering_id.trim().slice(0, 64)
    : DEFAULT_MONETIZATION_POLICY.offeringId

  return {
    enforcementEnabled: parseBool(raw.billing_enforcement_enabled, DEFAULT_MONETIZATION_POLICY.enforcementEnabled),
    offeringId,
    lifetimeEnabled: parseBool(raw.paywall_lifetime_enabled, DEFAULT_MONETIZATION_POLICY.lifetimeEnabled),
    grandfatheredBeforeMs: parseTimestamp(raw.billing_grandfathered_before_ms),
    freeMaxCards: clampInt(raw.free_max_cards, 1, 10, DEFAULT_MONETIZATION_POLICY.freeMaxCards),
    freeMaxMonthlyStatements: clampInt(
      raw.free_max_monthly_statements,
      1,
      20,
      DEFAULT_MONETIZATION_POLICY.freeMaxMonthlyStatements,
    ),
    defaultPlan: parseDefaultPlan(raw.paywall_default_plan),
    postImportOfferEnabled: parseBool(
      raw.paywall_post_import_enabled,
      DEFAULT_MONETIZATION_POLICY.postImportOfferEnabled,
    ),
  }
}

export function readCachedMonetizationPolicy(storage?: Storage): MonetizationPolicy {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return DEFAULT_MONETIZATION_POLICY
  try {
    const raw = target.getItem(BILLING_POLICY_CACHE_KEY)
    if (!raw) return DEFAULT_MONETIZATION_POLICY
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return parseMonetizationPolicy({
      billing_enforcement_enabled: parsed.enforcementEnabled,
      paywall_offering_id: parsed.offeringId,
      paywall_lifetime_enabled: parsed.lifetimeEnabled,
      billing_grandfathered_before_ms: parsed.grandfatheredBeforeMs,
      free_max_cards: parsed.freeMaxCards,
      free_max_monthly_statements: parsed.freeMaxMonthlyStatements,
      paywall_default_plan: parsed.defaultPlan,
      paywall_post_import_enabled: parsed.postImportOfferEnabled,
    })
  } catch {
    return DEFAULT_MONETIZATION_POLICY
  }
}

export function cacheMonetizationPolicy(policy: MonetizationPolicy, storage?: Storage): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return
  try {
    target.setItem(BILLING_POLICY_CACHE_KEY, JSON.stringify(policy))
  } catch { /* Restricted storage mode. */ }
}

/**
 * Fetches monetization flags through the single centralized Remote Config hub.
 * Fails safe to the cached or default policy (enforcement disabled).
 */
export async function fetchMonetizationPolicy(): Promise<MonetizationPolicy> {
  if (!cloudAvailable) return DEFAULT_MONETIZATION_POLICY
  try {
    const snapshot = await refreshRemoteConfig(false)
    if (snapshot.status !== 'ready') return readCachedMonetizationPolicy()
    const policy = parseMonetizationPolicy(snapshot.values)
    cacheMonetizationPolicy(policy)
    return policy
  } catch {
    return readCachedMonetizationPolicy()
  }
}

/**
 * Subscribes to live monetization policy updates (including Remote Config onConfigUpdate).
 */
export function subscribeMonetizationPolicy(listener: (policy: MonetizationPolicy) => void): () => void {
  if (!cloudAvailable) {
    listener(DEFAULT_MONETIZATION_POLICY)
    return () => {}
  }
  return subscribeRemoteConfig((snapshot) => {
    if (snapshot.status === 'ready') {
      const policy = parseMonetizationPolicy(snapshot.values)
      cacheMonetizationPolicy(policy)
      listener(policy)
    } else if (snapshot.status === 'offline' || snapshot.status === 'unavailable') {
      listener(readCachedMonetizationPolicy())
    }
  })
}
