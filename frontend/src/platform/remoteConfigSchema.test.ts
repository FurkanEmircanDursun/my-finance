import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  clampInt,
  dismissAnnouncement,
  filterActiveBankNotices,
  isAnnouncementActive,
  markWhatsNewSeen,
  parseAnnouncementBanner,
  parseBankParserNotices,
  parseRemoteOpsConfig,
  parseRuntimeFlags,
  parseWhatsNewNotice,
  REMOTE_CONFIG_DEFAULTS,
  shouldShowWhatsNew,
} from './remoteConfigSchema'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, v) },
  }
}

describe('Remote Config ops schema & safety validators', () => {
  it('parses runtime kill-switches with fail-safe defaults and clamped thresholds', () => {
    const flags = parseRuntimeFlags({
      maintenance_allow_offline: 'false',
      cloud_readonly_mode: 'true',
      cloud_readonly_message: '  Bulut bakımı sürüyor.  ',
      feature_cloud_sync_enabled: 'false',
      feature_ecb_rates_enabled: 'false',
      feature_browser_ocr_enabled: 'false',
      feature_store_review_enabled: 'true',
      store_review_min_reconciled: '999',
    })
    expect(flags.maintenanceAllowOffline).toBe(false)
    expect(flags.cloudReadonlyMode).toBe(true)
    expect(flags.cloudReadonlyMessage).toBe('Bulut bakımı sürüyor.')
    expect(flags.cloudSyncEnabled).toBe(false)
    expect(flags.ecbRatesEnabled).toBe(false)
    expect(flags.browserOcrEnabled).toBe(false)
    expect(flags.storeReviewEnabled).toBe(true)
    expect(flags.storeReviewMinReconciled).toBe(20)
    expect(clampInt('-5', 1, 10, 1)).toBe(1)
    expect(clampInt('invalid', 1, 10, 3)).toBe(3)
  })

  it('ignores malformed JSON safely without throwing', () => {
    expect(parseBankParserNotices('{broken')).toEqual([])
    expect(parseAnnouncementBanner('not-json')).toBeNull()
    expect(parseWhatsNewNotice('[]')).toBeNull()
  })

  it('validates bank parser notices and filters by build & expiry', () => {
    const NOW = 1_800_000_000_000
    const notices = parseBankParserNotices(JSON.stringify([
      { bank: 'Akbank', severity: 'warning', title: 'Yeni PDF biçimi', body: 'Güncelleme incelemede.', maxBuild: 48, expiresAtMs: NOW + 60_000 },
      { bank: 'Garanti', title: 'Süresi dolmuş', body: 'Görünmemeli.', expiresAtMs: NOW - 1000 },
      { bank: 'QNB', title: 'Eski build', body: 'Görünmemeli.', maxBuild: 45 },
    ]))
    expect(notices).toHaveLength(3)
    const active = filterActiveBankNotices(notices, 48, NOW)
    expect(active.map((n) => n.bank)).toEqual(['Akbank'])
  })

  it('sanitizes announcement CTA URLs (rejects javascript:/http:) and supports dismissal', () => {
    const storage = memoryStorage()
    const badCta = parseAnnouncementBanner(JSON.stringify({
      id: 'ann-1',
      severity: 'info',
      title: 'Planlı bakım',
      body: 'Yarın 03:00.',
      ctaLabel: 'Aç',
      ctaUrl: 'javascript:alert(1)',
    }))
    expect(badCta?.ctaUrl).toBeUndefined()

    const good = parseAnnouncementBanner(JSON.stringify({
      id: 'ann-2',
      severity: 'warning',
      title: 'Yeni sürüm',
      body: '10 banka desteği.',
      ctaLabel: 'Destek',
      ctaUrl: '/destek',
      minBuild: 45,
      maxBuild: 50,
    }))
    expect(good?.ctaUrl).toBe('/destek')
    expect(isAnnouncementActive(good, 48, Date.now(), storage)).toBe(true)
    expect(isAnnouncementActive(good, 44, Date.now(), storage)).toBe(false)
    dismissAnnouncement('ann-2', storage)
    expect(isAnnouncementActive(good, 48, Date.now(), storage)).toBe(false)
  })

  it('shows What’s New only on upgrade and never on first install', () => {
    const storage = memoryStorage()
    const notice = parseWhatsNewNotice(JSON.stringify({
      version: '5.1.1',
      title: 'Neta 5.1.1 yenilikleri',
      items: ['4 planlı Neta Pro seçenekleri', 'Geliştirilmiş güncelleme kontrolü'],
      minBuild: 48,
    }))
    expect(notice).not.toBeNull()
    // First-ever launch: silently records current version and does not interrupt onboarding.
    expect(shouldShowWhatsNew(notice, '5.1.1', 48, storage)).toBe(false)

    // Upgraded from 5.1.0 -> 5.1.1: shows once.
    markWhatsNewSeen('5.1.0', storage)
    expect(shouldShowWhatsNew(notice, '5.1.1', 48, storage)).toBe(true)
    markWhatsNewSeen('5.1.1', storage)
    expect(shouldShowWhatsNew(notice, '5.1.1', 48, storage)).toBe(false)
  })

  it('keeps remoteconfig.template.json synchronized with REMOTE_CONFIG_DEFAULTS', () => {
    const templatePath = resolve(process.cwd(), '..', 'remoteconfig.template.json')
    const template = JSON.parse(readFileSync(templatePath, 'utf8')) as {
      parameters: Record<string, { defaultValue?: { value?: string } }>
    }
    for (const key of Object.keys(REMOTE_CONFIG_DEFAULTS)) {
      expect(template.parameters).toHaveProperty(key)
    }
    const rawValues: Record<string, string> = {}
    for (const [key, entry] of Object.entries(template.parameters)) {
      rawValues[key] = entry.defaultValue?.value ?? ''
    }
    const ops = parseRemoteOpsConfig(rawValues)
    expect(ops.flags.cloudSyncEnabled).toBe(true)
    expect(ops.flags.maintenanceAllowOffline).toBe(true)
    expect(ops.bankNotices).toEqual([])
  })
})
