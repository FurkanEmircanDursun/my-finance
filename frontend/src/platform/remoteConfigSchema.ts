import { safeUpdateUrl } from './updatesPolicy'

export type NoticeSeverity = 'info' | 'warning'

export interface RuntimeFlags {
  maintenanceAllowOffline: boolean
  cloudReadonlyMode: boolean
  cloudReadonlyMessage: string
  cloudSyncEnabled: boolean
  ecbRatesEnabled: boolean
  browserOcrEnabled: boolean
  storeReviewEnabled: boolean
  storeReviewMinReconciled: number
  parserRulesVersion: number
}

export interface BankParserNotice {
  bank: string
  severity: NoticeSeverity
  title: string
  body: string
  maxBuild?: number
  expiresAtMs?: number
}

export interface AnnouncementBanner {
  id: string
  severity: NoticeSeverity
  title: string
  body: string
  ctaLabel?: string
  ctaUrl?: string
  minBuild?: number
  maxBuild?: number
  expiresAtMs?: number
}

export interface WhatsNewNotice {
  version: string
  title: string
  items: string[]
  minBuild?: number
}

export interface RemoteOpsConfig {
  flags: RuntimeFlags
  bankNotices: BankParserNotice[]
  announcement: AnnouncementBanner | null
  whatsNew: WhatsNewNotice | null
}

export const DEFAULT_RUNTIME_FLAGS: RuntimeFlags = {
  maintenanceAllowOffline: true,
  cloudReadonlyMode: false,
  cloudReadonlyMessage: '',
  cloudSyncEnabled: true,
  ecbRatesEnabled: true,
  browserOcrEnabled: true,
  storeReviewEnabled: false,
  storeReviewMinReconciled: 2,
  parserRulesVersion: 0,
}

export const DEFAULT_REMOTE_OPS_CONFIG: RemoteOpsConfig = {
  flags: DEFAULT_RUNTIME_FLAGS,
  bankNotices: [],
  announcement: null,
  whatsNew: null,
}

/**
 * Single authoritative Remote Config default map shared across updates,
 * monetization, kill-switches, and in-app operator notices.
 */
export const REMOTE_CONFIG_DEFAULTS: Record<string, string | number | boolean> = {
  // Update & maintenance
  min_required_version: '0.0.0',
  latest_version: '0.0.0',
  min_required_version_android: '',
  latest_version_android: '',
  min_required_version_ios: '',
  latest_version_ios: '',
  update_url: '',
  update_url_android: '',
  update_url_ios: '',
  update_message: '',
  maintenance_mode: 'false',
  maintenance_message: '',
  maintenance_allow_offline: true,
  force_update_enabled_android: false,
  min_required_build_android: 0,
  force_update_url_android: '',
  force_update_message_android: '',
  force_update_enabled_ios: false,
  min_required_build_ios: 0,
  force_update_url_ios: '',
  force_update_message_ios: '',

  // Monetization & A/B testing
  billing_enforcement_enabled: false,
  paywall_offering_id: 'default',
  paywall_lifetime_enabled: false,
  billing_grandfathered_before_ms: 0,
  free_max_cards: 1,
  free_max_monthly_statements: 2,
  paywall_default_plan: 'annual',
  paywall_post_import_enabled: true,

  // Kill-switches & partial maintenance
  cloud_readonly_mode: false,
  cloud_readonly_message: '',
  feature_cloud_sync_enabled: true,
  feature_ecb_rates_enabled: true,
  feature_browser_ocr_enabled: true,
  feature_store_review_enabled: false,
  store_review_min_reconciled: 2,

  // Live operator communications (strictly validated JSON)
  parser_rules_version: 0,
  bank_parser_notices_json: '[]',
  announcement_banner_json: '',
  whats_new_json: '',
}

export const ANNOUNCEMENT_DISMISS_KEY = 'neta:announcement-dismissed:v1'
export const WHATS_NEW_SEEN_KEY = 'neta:whats-new-seen:v1'

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const norm = value.trim().toLowerCase()
    if (norm === 'true' || norm === '1') return true
    if (norm === 'false' || norm === '0') return false
  }
  return fallback
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (value === undefined || value === null) return fallback
  if (typeof value === 'string' && !value.trim()) return fallback
  const num = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(num)) return fallback
  const int = Math.floor(num)
  if (int < min) return min
  if (int > max) return max
  return int
}

function parseOptionalPositiveInt(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const num = Number(value)
  return Number.isSafeInteger(num) && num > 0 ? num : undefined
}

function parseSeverity(value: unknown): NoticeSeverity {
  return value === 'warning' ? 'warning' : 'info'
}

function safeCtaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && trimmed.length <= 200) return trimmed
  return safeUpdateUrl(trimmed) ?? undefined
}

export function parseRuntimeFlags(raw: Record<string, unknown>): RuntimeFlags {
  return {
    maintenanceAllowOffline: parseBool(raw.maintenance_allow_offline, DEFAULT_RUNTIME_FLAGS.maintenanceAllowOffline),
    cloudReadonlyMode: parseBool(raw.cloud_readonly_mode, DEFAULT_RUNTIME_FLAGS.cloudReadonlyMode),
    cloudReadonlyMessage: typeof raw.cloud_readonly_message === 'string'
      ? raw.cloud_readonly_message.trim().slice(0, 300)
      : '',
    cloudSyncEnabled: parseBool(raw.feature_cloud_sync_enabled, DEFAULT_RUNTIME_FLAGS.cloudSyncEnabled),
    ecbRatesEnabled: parseBool(raw.feature_ecb_rates_enabled, DEFAULT_RUNTIME_FLAGS.ecbRatesEnabled),
    browserOcrEnabled: parseBool(raw.feature_browser_ocr_enabled, DEFAULT_RUNTIME_FLAGS.browserOcrEnabled),
    storeReviewEnabled: parseBool(raw.feature_store_review_enabled, DEFAULT_RUNTIME_FLAGS.storeReviewEnabled),
    storeReviewMinReconciled: clampInt(raw.store_review_min_reconciled, 1, 20, DEFAULT_RUNTIME_FLAGS.storeReviewMinReconciled),
    parserRulesVersion: clampInt(raw.parser_rules_version, 0, 1_000_000, DEFAULT_RUNTIME_FLAGS.parserRulesVersion),
  }
}

export function parseBankParserNotices(rawJson: unknown): BankParserNotice[] {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return []
  try {
    const parsed: unknown = JSON.parse(rawJson)
    if (!Array.isArray(parsed)) return []
    const out: BankParserNotice[] = []
    for (const entry of parsed.slice(0, 12)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
      const item = entry as Record<string, unknown>
      const bank = typeof item.bank === 'string' ? item.bank.trim().slice(0, 60) : ''
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : ''
      const body = typeof item.body === 'string' ? item.body.trim().slice(0, 400) : ''
      if (!bank || !title || !body) continue
      out.push({
        bank,
        severity: parseSeverity(item.severity),
        title,
        body,
        maxBuild: parseOptionalPositiveInt(item.maxBuild),
        expiresAtMs: parseOptionalPositiveInt(item.expiresAtMs),
      })
    }
    return out
  } catch {
    return []
  }
}

export function parseAnnouncementBanner(rawJson: unknown): AnnouncementBanner | null {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return null
  try {
    const parsed: unknown = JSON.parse(rawJson)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const item = parsed as Record<string, unknown>
    const id = typeof item.id === 'string' ? item.id.trim().slice(0, 64) : ''
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : ''
    const body = typeof item.body === 'string' ? item.body.trim().slice(0, 400) : ''
    if (!id || !title || !body) return null
    const ctaUrl = safeCtaUrl(item.ctaUrl)
    const ctaLabel = ctaUrl && typeof item.ctaLabel === 'string' ? item.ctaLabel.trim().slice(0, 40) : undefined
    return {
      id,
      severity: parseSeverity(item.severity),
      title,
      body,
      ...(ctaUrl && ctaLabel ? { ctaLabel, ctaUrl } : {}),
      minBuild: parseOptionalPositiveInt(item.minBuild),
      maxBuild: parseOptionalPositiveInt(item.maxBuild),
      expiresAtMs: parseOptionalPositiveInt(item.expiresAtMs),
    }
  } catch {
    return null
  }
}

export function parseWhatsNewNotice(rawJson: unknown): WhatsNewNotice | null {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return null
  try {
    const parsed: unknown = JSON.parse(rawJson)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const item = parsed as Record<string, unknown>
    const version = typeof item.version === 'string' ? item.version.trim().slice(0, 32) : ''
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 100) : ''
    const rawItems = Array.isArray(item.items) ? item.items : []
    const items = rawItems
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, 6)
      .map((x) => x.trim().slice(0, 200))
    if (!version || !title || items.length === 0) return null
    return {
      version,
      title,
      items,
      minBuild: parseOptionalPositiveInt(item.minBuild),
    }
  } catch {
    return null
  }
}

export function parseRemoteOpsConfig(raw: Record<string, unknown>): RemoteOpsConfig {
  return {
    flags: parseRuntimeFlags(raw),
    bankNotices: parseBankParserNotices(raw.bank_parser_notices_json),
    announcement: parseAnnouncementBanner(raw.announcement_banner_json),
    whatsNew: parseWhatsNewNotice(raw.whats_new_json),
  }
}

export function filterActiveBankNotices(
  notices: readonly BankParserNotice[],
  currentBuild: number | null,
  nowMs = Date.now(),
): BankParserNotice[] {
  return notices.filter((n) => {
    if (n.expiresAtMs !== undefined && n.expiresAtMs <= nowMs) return false
    if (n.maxBuild !== undefined && currentBuild !== null && currentBuild > n.maxBuild) return false
    return true
  })
}

export function isAnnouncementActive(
  banner: AnnouncementBanner | null,
  currentBuild: number | null,
  nowMs = Date.now(),
  storage?: Pick<Storage, 'getItem'>,
): boolean {
  if (!banner) return false
  if (banner.expiresAtMs !== undefined && banner.expiresAtMs <= nowMs) return false
  if (banner.minBuild !== undefined && currentBuild !== null && currentBuild < banner.minBuild) return false
  if (banner.maxBuild !== undefined && currentBuild !== null && currentBuild > banner.maxBuild) return false
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (target) {
    try {
      const dismissed = JSON.parse(target.getItem(ANNOUNCEMENT_DISMISS_KEY) ?? '[]') as unknown
      if (Array.isArray(dismissed) && dismissed.includes(banner.id)) return false
    } catch { /* ignore */ }
  }
  return true
}

export function dismissAnnouncement(id: string, storage?: Pick<Storage, 'getItem' | 'setItem'>): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target || !id) return
  try {
    const prev = JSON.parse(target.getItem(ANNOUNCEMENT_DISMISS_KEY) ?? '[]') as unknown
    const list = Array.isArray(prev) ? prev.filter((x): x is string => typeof x === 'string') : []
    if (!list.includes(id)) list.push(id)
    target.setItem(ANNOUNCEMENT_DISMISS_KEY, JSON.stringify(list.slice(-20)))
  } catch { /* ignore */ }
}

/**
 * Shows "What's New" once when an existing user upgrades onto the matching version.
 * Fresh installs record their initial version silently so onboarding is never interrupted.
 */
export function shouldShowWhatsNew(
  notice: WhatsNewNotice | null,
  currentVersion: string | null,
  currentBuild: number | null,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): boolean {
  if (!notice || !currentVersion || notice.version !== currentVersion) return false
  if (notice.minBuild !== undefined && currentBuild !== null && currentBuild < notice.minBuild) return false
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return false
  try {
    const lastSeen = target.getItem(WHATS_NEW_SEEN_KEY)
    if (!lastSeen) {
      // First-time launch on this device: mark current version silently.
      target.setItem(WHATS_NEW_SEEN_KEY, currentVersion)
      return false
    }
    return lastSeen !== currentVersion
  } catch {
    return false
  }
}

export function markWhatsNewSeen(version: string, storage?: Pick<Storage, 'setItem'>): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target || !version) return
  try {
    target.setItem(WHATS_NEW_SEEN_KEY, version)
  } catch { /* ignore */ }
}
