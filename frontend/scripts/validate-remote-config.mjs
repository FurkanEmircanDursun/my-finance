import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const templatePath = fileURLToPath(new URL('../../remoteconfig.template.json', import.meta.url))
const rawText = readFileSync(templatePath, 'utf8')
const template = JSON.parse(rawText)

assert.ok(template && typeof template === 'object' && !Array.isArray(template), 'Template root must be a JSON object')
assert.ok(template.parameters && typeof template.parameters === 'object', 'Template must contain a parameters object')

const params = template.parameters

const REQUIRED_KEYS = [
  'min_required_version',
  'latest_version',
  'min_required_version_android',
  'latest_version_android',
  'min_required_version_ios',
  'latest_version_ios',
  'update_url',
  'update_url_android',
  'update_url_ios',
  'update_message',
  'maintenance_mode',
  'maintenance_message',
  'maintenance_allow_offline',
  'force_update_enabled_android',
  'min_required_build_android',
  'force_update_url_android',
  'force_update_message_android',
  'force_update_enabled_ios',
  'min_required_build_ios',
  'force_update_url_ios',
  'force_update_message_ios',
  'billing_enforcement_enabled',
  'paywall_offering_id',
  'paywall_lifetime_enabled',
  'billing_grandfathered_before_ms',
  'free_max_cards',
  'free_max_monthly_statements',
  'paywall_default_plan',
  'paywall_post_import_enabled',
  'cloud_readonly_mode',
  'cloud_readonly_message',
  'feature_cloud_sync_enabled',
  'feature_ecb_rates_enabled',
  'feature_browser_ocr_enabled',
  'feature_store_review_enabled',
  'store_review_min_reconciled',
  'parser_rules_version',
  'bank_parser_notices_json',
  'announcement_banner_json',
  'whats_new_json',
]

const VALID_VALUE_TYPES = new Set(['STRING', 'NUMBER', 'BOOLEAN', 'JSON'])
const VALID_PLANS = new Set(['monthly', 'quarterly', 'semiannual', 'annual'])
const NUMBER_BOUNDS = {
  min_required_build_android: [0, 1_000_000_000],
  min_required_build_ios: [0, 1_000_000_000],
  billing_grandfathered_before_ms: [0, 9_999_999_999_999],
  free_max_cards: [1, 10],
  free_max_monthly_statements: [1, 20],
  store_review_min_reconciled: [1, 20],
  parser_rules_version: [0, 1_000_000],
}

function collectValues(key, entry) {
  const values = []
  assert.ok(entry && typeof entry === 'object', `Parameter ${key} must be an object`)
  assert.ok(VALID_VALUE_TYPES.has(entry.valueType), `Parameter ${key} has invalid valueType: ${entry.valueType}`)
  assert.equal(typeof entry.defaultValue?.value, 'string', `Parameter ${key}.defaultValue.value must be a string`)
  values.push({ label: `${key}.defaultValue`, value: entry.defaultValue.value })
  if (entry.conditionalValues && typeof entry.conditionalValues === 'object') {
    for (const [condName, condVal] of Object.entries(entry.conditionalValues)) {
      if (condVal && typeof condVal.value === 'string') {
        values.push({ label: `${key}.conditionalValues[${condName}]`, value: condVal.value })
      }
    }
  }
  return values
}

function assertSafeHttpsOrEmpty(label, raw) {
  const value = raw.trim()
  if (!value) return
  const parsed = new URL(value)
  assert.equal(parsed.protocol, 'https:', `${label} must use https://`)
  assert.equal(parsed.username, '', `${label} must not embed credentials`)
  assert.equal(parsed.password, '', `${label} must not embed credentials`)
}

function assertSafeCtaOrEmpty(label, raw) {
  if (raw === undefined || raw === null || raw === '') return
  assert.equal(typeof raw, 'string', `${label} must be a string`)
  const value = raw.trim()
  if (!value) return
  if (value.startsWith('/') && !value.startsWith('//')) return
  assertSafeHttpsOrEmpty(label, value)
}

for (const key of REQUIRED_KEYS) {
  assert.ok(key in params, `Missing required Remote Config parameter: ${key}`)
}

for (const [key, entry] of Object.entries(params)) {
  const instances = collectValues(key, entry)
  for (const { label, value } of instances) {
    if (entry.valueType === 'BOOLEAN') {
      assert.ok(value === 'true' || value === 'false', `${label} must be "true" or "false"`)
    }
    if (entry.valueType === 'NUMBER') {
      const num = Number(value)
      assert.ok(Number.isSafeInteger(num), `${label} must be a safe integer (got "${value}")`)
      if (key in NUMBER_BOUNDS) {
        const [min, max] = NUMBER_BOUNDS[key]
        assert.ok(num >= min && num <= max, `${label} must be in [${min}, ${max}] (got ${num})`)
      }
    }
    if (key === 'maintenance_mode') {
      assert.ok(value === 'true' || value === 'false', `${label} must be "true" or "false"`)
    }
    if (key === 'paywall_default_plan') {
      assert.ok(VALID_PLANS.has(value.trim().toLowerCase()), `${label} must be one of annual|semiannual|quarterly|monthly`)
    }
    if (key === 'update_url' || key === 'update_url_android' || key === 'update_url_ios') {
      assertSafeHttpsOrEmpty(label, value)
    }
    if (key === 'force_update_url_android') {
      const parsed = new URL(value)
      assert.equal(parsed.protocol, 'https:', `${label} must use https://`)
      assert.equal(parsed.hostname, 'play.google.com', `${label} must point to play.google.com`)
      assert.equal(parsed.searchParams.get('id'), 'com.faraday.followfinance', `${label} must target com.faraday.followfinance`)
    }
    if (key === 'force_update_url_ios') {
      const parsed = new URL(value)
      assert.equal(parsed.protocol, 'https:', `${label} must use https://`)
      assert.equal(parsed.hostname, 'apps.apple.com', `${label} must point to apps.apple.com`)
      assert.match(parsed.pathname, /\/id6838442964(?:\/|$)/, `${label} must target id6838442964`)
    }
    if (key === 'bank_parser_notices_json' && value.trim()) {
      const parsed = JSON.parse(value)
      assert.ok(Array.isArray(parsed), `${label} must be a JSON array`)
      for (const [idx, item] of parsed.entries()) {
        assert.ok(item && typeof item === 'object' && !Array.isArray(item), `${label}[${idx}] must be an object`)
        assert.ok(typeof item.bank === 'string' && item.bank.trim(), `${label}[${idx}].bank is required`)
        assert.ok(typeof item.title === 'string' && item.title.trim(), `${label}[${idx}].title is required`)
        assert.ok(typeof item.body === 'string' && item.body.trim(), `${label}[${idx}].body is required`)
        if (item.severity !== undefined) {
          assert.ok(item.severity === 'info' || item.severity === 'warning', `${label}[${idx}].severity must be info|warning`)
        }
      }
    }
    if (key === 'announcement_banner_json' && value.trim()) {
      const item = JSON.parse(value)
      assert.ok(item && typeof item === 'object' && !Array.isArray(item), `${label} must be a JSON object`)
      assert.ok(typeof item.id === 'string' && item.id.trim(), `${label}.id is required`)
      assert.ok(typeof item.title === 'string' && item.title.trim(), `${label}.title is required`)
      assert.ok(typeof item.body === 'string' && item.body.trim(), `${label}.body is required`)
      assertSafeCtaOrEmpty(`${label}.ctaUrl`, item.ctaUrl)
    }
    if (key === 'whats_new_json' && value.trim()) {
      const item = JSON.parse(value)
      assert.ok(item && typeof item === 'object' && !Array.isArray(item), `${label} must be a JSON object`)
      assert.ok(typeof item.version === 'string' && item.version.trim(), `${label}.version is required`)
      assert.ok(typeof item.title === 'string' && item.title.trim(), `${label}.title is required`)
      assert.ok(Array.isArray(item.items) && item.items.length > 0 && item.items.every((x) => typeof x === 'string' && x.trim()), `${label}.items must be a non-empty string array`)
    }
  }
}

console.log(`Remote Config template validated (${Object.keys(params).length} parameters, all bounds and JSON schemas OK).`)
