import { describe, expect, it } from 'vitest'
import {
  buildPaywallValueSummary,
  canAddCard,
  canImportStatementThisMonth,
  FREE_ENTITLEMENT,
  isFeatureUnlocked,
  resolveEffectiveEntitlement,
} from './entitlements'
import { DEFAULT_MONETIZATION_POLICY, parseMonetizationPolicy } from './policy'
import type { EntitlementSnapshot } from './types'
import type { Statement } from '../domain/types'

const NOW = 1_800_000_000_000

const activePro: EntitlementSnapshot = {
  tier: 'pro',
  active: true,
  entitlementId: 'neta_pro',
  expiresAtMs: NOW + 86_400_000,
  isLifetime: false,
  grandfathered: false,
  syncedAtMs: NOW,
  source: 'revenuecat_v2',
}

function makeStatement(id: string, importedAt: number): Statement {
  return {
    id,
    label: `Ekstre ${id}`,
    fileName: `${id}.pdf`,
    bank: 'Akbank',
    transactionCount: 1,
    skippedCount: 0,
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    dueDate: '2026-12-10',
    importedAt,
    engine: 'pdf-text',
  }
}

describe('entitlement resolution and feature gating', () => {
  it('allows all features when billing_enforcement_enabled is false (safe rollout)', () => {
    const policy = { ...DEFAULT_MONETIZATION_POLICY, enforcementEnabled: false }
    expect(isFeatureUnlocked('sankey', FREE_ENTITLEMENT, policy)).toBe(true)
    expect(canAddCard(5, FREE_ENTITLEMENT, policy)).toBe(true)
    expect(canImportStatementThisMonth([makeStatement('1', NOW), makeStatement('2', NOW)], '2027-01', FREE_ENTITLEMENT, policy)).toBe(true)
  })

  it('enforces 1 active card and 2 monthly statements on free tier when enabled', () => {
    const policy = { ...DEFAULT_MONETIZATION_POLICY, enforcementEnabled: true }
    const janMs = Date.UTC(2027, 0, 10, 12, 0)
    const decMs = Date.UTC(2026, 11, 20, 12, 0)

    expect(canAddCard(0, FREE_ENTITLEMENT, policy)).toBe(true)
    expect(canAddCard(1, FREE_ENTITLEMENT, policy)).toBe(false)
    expect(canAddCard(4, activePro, policy)).toBe(true)

    const statements = [makeStatement('a', janMs), makeStatement('b', janMs + 1000), makeStatement('c', decMs)]
    expect(canImportStatementThisMonth(statements, '2027-01', FREE_ENTITLEMENT, policy)).toBe(false)
    expect(canImportStatementThisMonth(statements, '2026-12', FREE_ENTITLEMENT, policy)).toBe(true)
    expect(canImportStatementThisMonth(statements, '2027-01', activePro, policy)).toBe(true)
  })

  it('rejects tampered SDK entitlement (verificationFailed) when no server grant exists', () => {
    const tampered: EntitlementSnapshot = {
      ...activePro,
      source: 'revenuecat_sdk',
      verificationFailed: true,
    }
    const resolved = resolveEffectiveEntitlement({
      sdk: tampered,
      server: null,
      cached: null,
      policy: DEFAULT_MONETIZATION_POLICY,
      nowMs: NOW,
    })
    expect(resolved.tier).toBe('free')
    expect(resolved.active).toBe(false)
    expect(resolved.verificationFailed).toBe(true)
  })

  it('grants permanent pro to grandfathered accounts by server flag or Remote Config cutoff', () => {
    const byDate = resolveEffectiveEntitlement({
      policy: { ...DEFAULT_MONETIZATION_POLICY, grandfatheredBeforeMs: NOW },
      accountCreatedAtMs: NOW - 86_400_000,
      nowMs: NOW,
    })
    expect(byDate.tier).toBe('pro')
    expect(byDate.grandfathered).toBe(true)

    const byServer = resolveEffectiveEntitlement({
      server: { ...FREE_ENTITLEMENT, grandfathered: true, source: 'revenuecat_v2' },
      policy: DEFAULT_MONETIZATION_POLICY,
      nowMs: NOW,
    })
    expect(byServer.tier).toBe('pro')
    expect(byServer.grandfathered).toBe(true)
  })

  it('falls back to valid offline grace cache only when live server and SDK are absent', () => {
    const cached: EntitlementSnapshot = { ...activePro, source: 'offline_cache' }
    const offline = resolveEffectiveEntitlement({
      sdk: null,
      server: null,
      cached,
      policy: DEFAULT_MONETIZATION_POLICY,
      nowMs: NOW,
    })
    expect(offline.tier).toBe('pro')
    expect(offline.source).toBe('offline_cache')

    const authoritativeFree: EntitlementSnapshot = { ...FREE_ENTITLEMENT, source: 'revenuecat_v2', syncedAtMs: NOW }
    const onlineRevoked = resolveEffectiveEntitlement({
      sdk: null,
      server: authoritativeFree,
      cached,
      policy: DEFAULT_MONETIZATION_POLICY,
      nowMs: NOW,
    })
    expect(onlineRevoked.tier).toBe('free')
  })

  it('masks fee leakage amount in Paywall value summary when privateMode is enabled', () => {
    const visible = buildPaywallValueSummary({
      statementCount: 3,
      cardCount: 2,
      subscriptionCount: 4,
      feeLeakageTotal: 142850,
      privateMode: false,
    })
    expect(visible.lines.join(' ')).toContain('1.428,50')

    const masked = buildPaywallValueSummary({
      statementCount: 3,
      cardCount: 2,
      subscriptionCount: 4,
      feeLeakageTotal: 142850,
      privateMode: true,
    })
    expect(masked.lines.join(' ')).not.toContain('1.428,50')
    expect(masked.lines.join(' ')).toContain('•••')
  })

  it('respects dynamic Remote Config limits with safety clamping', () => {
    const dynamicPolicy = parseMonetizationPolicy({
      billing_enforcement_enabled: 'true',
      free_max_cards: '3',
      free_max_monthly_statements: '5',
      paywall_default_plan: 'semiannual',
      paywall_post_import_enabled: 'false',
    })
    expect(dynamicPolicy.freeMaxCards).toBe(3)
    expect(dynamicPolicy.freeMaxMonthlyStatements).toBe(5)
    expect(dynamicPolicy.defaultPlan).toBe('semiannual')
    expect(dynamicPolicy.postImportOfferEnabled).toBe(false)

    expect(canAddCard(2, FREE_ENTITLEMENT, dynamicPolicy)).toBe(true)
    expect(canAddCard(3, FREE_ENTITLEMENT, dynamicPolicy)).toBe(false)

    const clamped = parseMonetizationPolicy({
      free_max_cards: '0',
      free_max_monthly_statements: '999',
      paywall_default_plan: 'invalid_plan',
    })
    expect(clamped.freeMaxCards).toBe(1)
    expect(clamped.freeMaxMonthlyStatements).toBe(20)
    expect(clamped.defaultPlan).toBe('annual')
  })
})
