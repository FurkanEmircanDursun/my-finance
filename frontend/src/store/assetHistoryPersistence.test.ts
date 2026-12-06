import { describe, expect, it } from 'vitest'
import { createAssetValuation, createManualAssetValuation } from '../domain/assetsHistory'
import type { AssetHolding } from '../domain/assets'
import { analyze } from '../analytics/engine'
import { applyChange, diffLocal, emptyChange, hasFinancialData } from '../sync/model'
import { applyBackup, buildBackup, parseBackup } from './backup'
import { defaultProfile, defaultSettings } from './defaults'
import { migratePersisted, STATE_VERSION } from './migrate'
import { initialState, toSnapshot } from './state'

const now = Date.parse('2026-11-14T12:00:00+03:00')
const observation = createManualAssetValuation('2026-10-31', 1_000_000, now)!
const state = { ...initialState, hydrated: true, profile: { ...defaultProfile, assetValuations: [observation] } }

describe('asset history persistence and compatibility', () => {
  it('round trips a history-only profile through export, validation and replacement', () => {
    const backup = buildBackup({ state, overall: analyze([], state.profile), appVersion: '2.6.0' })
    const parsed = parseBackup(JSON.stringify(backup))
    if (!parsed.ok) throw new Error(parsed.error)
    expect(parsed.backup.data.profile.assetValuations).toEqual([observation])
    expect(applyBackup(initialState, parsed.backup.data, 'replace').profile.assetValuations).toEqual([observation])
  })
  it('round trips manual metal prices and rows alongside older provider history', () => {
    const holding: AssetHolding = { id: 'gold', instrument: 'gold-gram', quantityMicros: 1_000_000, manualUnitPriceMinor: 600_000, updatedAt: now }
    const manual = createAssetValuation([holding], {}, now)!
    const quoteAt = Date.parse('2026-10-14T12:00:00+03:00')
    const legacy = {
      id: 'valuation-2026-10', day: '2026-10-14', observedAt: quoteAt, totalMinor: 599_000, origin: 'quotes' as const,
      rows: [{ instrument: 'gold-gram' as const, quantityMicros: 1_000_000, valueMinor: 599_000, tryPerUnit: 5990, quoteAsOf: quoteAt, source: 'truncgil' as const, kind: 'market' as const }],
    }
    const profile = { ...defaultProfile, assets: [holding], assetValuations: [legacy, manual] }
    const backup = buildBackup({ state: { ...state, profile }, overall: analyze([], profile), appVersion: '4.0.0' })
    const parsed = parseBackup(JSON.stringify(backup))
    if (!parsed.ok) throw new Error(parsed.error)
    const restored = applyBackup(initialState, parsed.backup.data, 'replace').profile
    expect(restored.assets).toEqual([holding])
    expect(restored.assetValuations).toEqual([legacy, manual])

    const synced = applyChange(toSnapshot(initialState), { ...emptyChange(), profile }).profile
    expect(synced.assets).toEqual([holding])
    expect(synced.assetValuations).toEqual([legacy, manual])
  })
  it('merges disjoint months and keeps the latest dated observation', () => {
    const september = createManualAssetValuation('2026-09-30', 900_000, now)!
    const oldOctober = createManualAssetValuation('2026-10-01', 500_000, now + 1000)!
    const incoming = { version: STATE_VERSION, transactions: [], statements: [], rules: [], settings: defaultSettings, profile: { ...defaultProfile, assetValuations: [september, oldOctober] } }
    expect(applyBackup(state, incoming, 'merge').profile.assetValuations).toEqual([september, observation])
  })
  it('normalizes legacy and malformed persisted histories without creating earlier data', () => {
    const { assetValuations: _history, ...legacy } = defaultProfile
    expect(migratePersisted({ version: 3, transactions: [], statements: [], rules: [], profile: legacy, settings: defaultSettings })?.state.profile.assetValuations).toEqual([])
    expect(migratePersisted({ version: 3, transactions: [], statements: [], rules: [], profile: { ...defaultProfile, assetValuations: [{ ...observation, totalMinor: -1 }] }, settings: defaultSettings })?.state.profile.assetValuations).toEqual([])
  })
  it('preserves history when an older remote profile omits it while honoring explicit clearing', () => {
    const { assetValuations: _history, ...legacy } = defaultProfile
    expect(applyChange(toSnapshot(state), { ...emptyChange(), profile: legacy }).profile.assetValuations).toEqual([observation])
    expect(applyChange(toSnapshot(state), { ...emptyChange(), profile: { ...defaultProfile, assetValuations: [] } }).profile.assetValuations).toEqual([])
  })
  it('recognizes history-only ownership and uploads it rather than treating it as factory data', () => {
    expect(hasFinancialData(toSnapshot(state))).toBe(true)
    expect(hasFinancialData(toSnapshot(initialState))).toBe(false)
    expect(diffLocal({}, toSnapshot(state), now).writes.some(write => write.kind === 'profile' && !write.deleted)).toBe(true)
  })
  it('converges disjoint device observations without dropping locally known months', () => {
    const september = createManualAssetValuation('2026-09-30', 900_000, now)!
    const incoming = { ...defaultProfile, assetValuations: [september] }
    expect(applyChange(toSnapshot(state), { ...emptyChange(), profile: incoming }).profile.assetValuations).toEqual([september, observation])
    expect(applyChange(toSnapshot(state), { ...emptyChange(), profile: { ...defaultProfile, assetValuations: [{ ...observation, totalMinor: -1 }] } }).profile.assetValuations).toEqual([observation])
  })
})
