import { cloudAvailable } from '../firebase/available'
import type { MonetizationPolicy } from './types'

export const NETA_PRO_ENTITLEMENT = 'neta_pro'

export const FREE_LIMITS = {
  maxCards: 1,
  maxMonthlyStatements: 2,
} as const

export const BILLING_POLICY_CACHE_KEY = 'neta:billing-policy:v1'

export const DEFAULT_MONETIZATION_POLICY: MonetizationPolicy = {
  enforcementEnabled: false,
  offeringId: 'default',
  lifetimeEnabled: false,
  grandfatheredBeforeMs: 0,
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

export function parseMonetizationPolicy(raw: Record<string, unknown>): MonetizationPolicy {
  const offeringId = typeof raw.paywall_offering_id === 'string' && raw.paywall_offering_id.trim()
    ? raw.paywall_offering_id.trim().slice(0, 64)
    : DEFAULT_MONETIZATION_POLICY.offeringId

  return {
    enforcementEnabled: parseBool(raw.billing_enforcement_enabled, DEFAULT_MONETIZATION_POLICY.enforcementEnabled),
    offeringId,
    lifetimeEnabled: parseBool(raw.paywall_lifetime_enabled, DEFAULT_MONETIZATION_POLICY.lifetimeEnabled),
    grandfatheredBeforeMs: parseTimestamp(raw.billing_grandfathered_before_ms),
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
 * Fetches monetization flags from Firebase Remote Config without blocking startup.
 * Fails safe to the cached or default policy (enforcement disabled).
 */
export async function fetchMonetizationPolicy(): Promise<MonetizationPolicy> {
  if (!cloudAvailable) return DEFAULT_MONETIZATION_POLICY
  try {
    const [{ getFirebaseApp }, rc] = await Promise.all([
      import('../firebase/config'),
      import('firebase/remote-config'),
    ])
    const remoteConfig = rc.getRemoteConfig(getFirebaseApp())
    remoteConfig.defaultConfig = {
      ...remoteConfig.defaultConfig,
      billing_enforcement_enabled: String(DEFAULT_MONETIZATION_POLICY.enforcementEnabled),
      paywall_offering_id: DEFAULT_MONETIZATION_POLICY.offeringId,
      paywall_lifetime_enabled: String(DEFAULT_MONETIZATION_POLICY.lifetimeEnabled),
      billing_grandfathered_before_ms: String(DEFAULT_MONETIZATION_POLICY.grandfatheredBeforeMs),
    }
    await rc.fetchAndActivate(remoteConfig)
    const policy = parseMonetizationPolicy({
      billing_enforcement_enabled: rc.getString(remoteConfig, 'billing_enforcement_enabled'),
      paywall_offering_id: rc.getString(remoteConfig, 'paywall_offering_id'),
      paywall_lifetime_enabled: rc.getString(remoteConfig, 'paywall_lifetime_enabled'),
      billing_grandfathered_before_ms: rc.getString(remoteConfig, 'billing_grandfathered_before_ms'),
    })
    cacheMonetizationPolicy(policy)
    return policy
  } catch {
    return readCachedMonetizationPolicy()
  }
}
