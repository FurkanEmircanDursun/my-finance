export type BillingTier = 'free' | 'pro'

export type EntitlementSource =
  | 'default'
  | 'revenuecat_sdk'
  | 'revenuecat_v2'
  | 'offline_cache'
  | 'grandfathered'

export type BillingPackageKind = 'monthly' | 'quarterly' | 'semiannual' | 'annual'

export type ProFeatureKey =
  | 'unlimited_cards'
  | 'unlimited_imports'
  | 'sankey'
  | 'what_if'
  | 'fee_leakage'
  | 'longitudinal'
  | 'smart_budgets'
  | 'card_scorecard'
  | 'asset_history'
  | 'cloud_reminders'

export type PaywallTrigger =
  | 'cards_limit'
  | 'import_limit'
  | 'sankey'
  | 'what_if'
  | 'fee_leakage'
  | 'card_scorecard'
  | 'smart_budgets'
  | 'longitudinal'
  | 'asset_history'
  | 'settings'
  | 'post_import'

export interface EntitlementSnapshot {
  tier: BillingTier
  active: boolean
  entitlementId: string
  expiresAtMs: number | null
  isLifetime: boolean
  grandfathered: boolean
  syncedAtMs: number
  source: EntitlementSource
  verificationFailed?: boolean
}

export interface BillingPackage {
  identifier: string
  kind: BillingPackageKind
  title: string
  durationMonths: number
  priceString: string
  price: number
  currencyCode: string
  /** Dynamic monthly-equivalent price string for multi-month plans (e.g. "₺75,00/ay"). */
  monthlyEquivalentString: string | null
  /** Intro / free trial label derived from store product metadata when eligible. */
  freeTrialLabel: string | null
  /** Computed savings percent relative to monthly * durationMonths (never hardcoded). */
  savingsPercent: number | null
  /** Opaque RevenueCat package object passed back to purchasePackage. */
  raw?: unknown
}

export interface MonetizationPolicy {
  enforcementEnabled: boolean
  offeringId: string
  lifetimeEnabled: boolean
  grandfatheredBeforeMs: number
  freeMaxCards: number
  freeMaxMonthlyStatements: number
  defaultPlan: BillingPackageKind
  postImportOfferEnabled: boolean
}

export interface PaywallValueSummary {
  statementCount: number
  cardCount: number
  subscriptionCount: number
  feeLeakageTotal: number
  lines: string[]
}
