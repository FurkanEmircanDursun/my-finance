import type { Statement } from '../domain/types'
import { FREE_LIMITS, NETA_PRO_ENTITLEMENT } from './policy'
import type {
  EntitlementSnapshot,
  MonetizationPolicy,
  PaywallValueSummary,
  ProFeatureKey,
} from './types'

export const FREE_ENTITLEMENT: EntitlementSnapshot = {
  tier: 'free',
  active: false,
  entitlementId: NETA_PRO_ENTITLEMENT,
  expiresAtMs: null,
  isLifetime: false,
  grandfathered: false,
  syncedAtMs: 0,
  source: 'default',
}

function isSnapshotActive(snapshot: EntitlementSnapshot | null | undefined, nowMs: number): boolean {
  if (!snapshot) return false
  if (snapshot.verificationFailed) return false
  if (snapshot.grandfathered) return true
  if (!snapshot.active) return false
  if (snapshot.isLifetime || snapshot.expiresAtMs === null) return true
  return snapshot.expiresAtMs > nowMs
}

/**
 * Resolves the effective user entitlement from SDK, server, offline grace cache,
 * and Remote Config grandfathering cutoffs.
 */
export function resolveEffectiveEntitlement({
  sdk = null,
  server = null,
  cached = null,
  policy,
  accountCreatedAtMs = null,
  nowMs = Date.now(),
}: {
  sdk?: EntitlementSnapshot | null
  server?: EntitlementSnapshot | null
  cached?: EntitlementSnapshot | null
  policy: MonetizationPolicy
  accountCreatedAtMs?: number | null
  nowMs?: number
}): EntitlementSnapshot {
  const grandfatheredByDate =
    policy.grandfatheredBeforeMs > 0 &&
    typeof accountCreatedAtMs === 'number' &&
    accountCreatedAtMs > 0 &&
    accountCreatedAtMs < policy.grandfatheredBeforeMs

  if (grandfatheredByDate || server?.grandfathered) {
    return {
      tier: 'pro',
      active: true,
      entitlementId: NETA_PRO_ENTITLEMENT,
      expiresAtMs: null,
      isLifetime: true,
      grandfathered: true,
      syncedAtMs: Math.max(server?.syncedAtMs ?? 0, sdk?.syncedAtMs ?? 0, nowMs),
      source: 'grandfathered',
    }
  }

  // Tamper guard: if native SDK verification explicitly failed, deny client-side SDK grant.
  const sdkTrusted = sdk && !sdk.verificationFailed ? sdk : null
  const serverActive = isSnapshotActive(server, nowMs)
  const sdkActive = isSnapshotActive(sdkTrusted, nowMs)

  if (serverActive && server) return server
  if (sdkActive && sdkTrusted) return sdkTrusted

  if (sdk?.verificationFailed && !server) {
    return { ...FREE_ENTITLEMENT, verificationFailed: true, syncedAtMs: nowMs }
  }

  // Only consult offline grace cache when neither live server nor live SDK responded.
  if (!server && !sdkTrusted && isSnapshotActive(cached, nowMs) && cached) {
    return cached
  }

  return server ?? sdkTrusted ?? { ...FREE_ENTITLEMENT, syncedAtMs: nowMs }
}

export function isFeatureUnlocked(
  _feature: ProFeatureKey,
  entitlement: EntitlementSnapshot,
  policy: MonetizationPolicy,
): boolean {
  if (!policy.enforcementEnabled) return true
  return entitlement.tier === 'pro' && entitlement.active
}

export function canAddCard(
  activeCardCount: number,
  entitlement: EntitlementSnapshot,
  policy: MonetizationPolicy,
): boolean {
  if (!policy.enforcementEnabled || (entitlement.tier === 'pro' && entitlement.active)) return true
  const maxCards = Number.isFinite(policy.freeMaxCards) && policy.freeMaxCards >= 1
    ? policy.freeMaxCards
    : FREE_LIMITS.maxCards
  return activeCardCount < maxCards
}

export function countStatementsImportedInMonth(statements: readonly Statement[], monthKey: string): number {
  let count = 0
  for (const statement of statements) {
    if (!Number.isFinite(statement.importedAt)) continue
    const d = new Date(statement.importedAt)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (key === monthKey) count++
  }
  return count
}

export function canImportStatementThisMonth(
  statements: readonly Statement[],
  monthKey: string,
  entitlement: EntitlementSnapshot,
  policy: MonetizationPolicy,
): boolean {
  if (!policy.enforcementEnabled || (entitlement.tier === 'pro' && entitlement.active)) return true
  const maxStatements = Number.isFinite(policy.freeMaxMonthlyStatements) && policy.freeMaxMonthlyStatements >= 1
    ? policy.freeMaxMonthlyStatements
    : FREE_LIMITS.maxMonthlyStatements
  return countStatementsImportedInMonth(statements, monthKey) < maxStatements
}

/**
 * Builds honest, data-backed value lines for the paywall ("Show, Don't Just Tell").
 * Never fabricates numbers and avoids exclamation marks.
 */
export function buildPaywallValueSummary({
  statementCount,
  cardCount,
  subscriptionCount,
  feeLeakageTotal,
  privateMode = false,
}: {
  statementCount: number
  cardCount: number
  subscriptionCount: number
  feeLeakageTotal: number
  privateMode?: boolean
}): PaywallValueSummary {
  const lines: string[] = []
  if (statementCount > 0) {
    lines.push(`${statementCount} ekstre cihazında işlendi ve mutabakatı kontrol edildi.`)
  }
  if (cardCount > 0) {
    lines.push(`${cardCount} aktif kartın tek ekranda izleniyor.`)
  }
  if (subscriptionCount > 0) {
    lines.push(`${subscriptionCount} düzenli ödeme veya abonelik takip altında.`)
  }
  if (feeLeakageTotal > 0) {
    const formatted = privateMode
      ? '•••'
      : `₺${(feeLeakageTotal / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    lines.push(`Tespit edilen faiz ve kart ücreti toplamı: ${formatted}.`)
  }
  return { statementCount, cardCount, subscriptionCount, feeLeakageTotal, lines }
}
