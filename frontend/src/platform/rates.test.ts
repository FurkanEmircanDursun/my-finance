import { afterEach, describe, expect, it, vi } from 'vitest'
import { isQuoteStale, parseEcbRates } from './rates'

const now = Date.parse('2026-12-05T10:30:00Z')
const date = '2026-12-04'
const asOf = Date.parse(date + 'T00:00:00Z')
const header = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE,OBS_STATUS'
function row(currency: string, day: string, value: string) {
  return `EXR.D.${currency}.EUR.SP00.A,D,${currency},EUR,SP00,A,${day},${value},A`
}
const reference = [header, row('TRY', date, '55.082'), row('USD', date, '1.0801')].join('\n')
const response = (body: string) => ({ ok: true, text: async () => body } as Response)

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('ECB euro reference rates', () => {
  it('uses only the same-day EUR base rates and derives the USD cross rate', () => {
    const quotes = parseEcbRates(reference, now)
    expect(quotes.eur).toEqual({ instrument: 'eur', tryPerUnit: 55.082, asOf, source: 'ecb', kind: 'reference', cached: false })
    expect(quotes.usd?.tryPerUnit).toBeCloseTo(55.082 / 1.0801)
    expect(quotes.usd?.asOf).toBe(asOf)
    expect(Object.keys(quotes).sort()).toEqual(['eur', 'usd'])
    expect(isQuoteStale(quotes.usd!, asOf + 37 * 60 * 60 * 1000)).toBe(true)
  })

  it('selects the latest common date even when a newer date lacks USD', () => {
    const csv = [header, row('TRY', '2026-12-05', '90'), row('USD', '2026-12-03', '1'), row('TRY', date, '55.082'), row('USD', date, '1.0801'), row('XAU', date, '100')].join('\r\n')
    expect(parseEcbRates(csv, now).eur?.asOf).toBe(asOf)
    expect(parseEcbRates([header, row('TRY', '2026-12-05', '55'), row('USD', date, '1.08')].join('\n'), now)).toEqual({})
  })

  it.each(['0', '-1', 'NaN', '1.1junk', '9999999999'])('rejects unusable USD rate %s', value => {
    expect(parseEcbRates([header, row('TRY', date, '55.082'), row('USD', date, value)].join('\n'), now)).toEqual({})
  })

  it.each(['2026-12-06', '2026-11-01', '2026-11-31'])('rejects future, old or invalid observation dates %s', unsafe => {
    expect(parseEcbRates([header, row('TRY', unsafe, '55.082'), row('USD', unsafe, '1.08')].join('\n'), now)).toEqual({})
  })
})

describe('ECB rate refresh lifecycle', () => {
  it('deduplicates concurrent refresh, observes cooldown, and calls only the ECB', async () => {
    vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(now)
    const fetcher = vi.fn().mockResolvedValue(response(reference))
    vi.stubGlobal('fetch', fetcher)
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
    const service = await import('./rates')
    const first = service.refreshAssetRates(true)
    expect(service.refreshAssetRates(true)).toBe(first)
    expect(Object.keys((await first).quotes).sort()).toEqual(['eur', 'usd'])
    await service.refreshAssetRates(true)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(new URL(fetcher.mock.calls[0][0]).hostname).toBe('data-api.ecb.europa.eu')
  })

  it('persists only useful ECB quotes and reuses them across an offline restart', async () => {
    vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(now)
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
      removeItem: (key: string) => { storage.delete(key) },
    })
    const fetcher = vi.fn().mockResolvedValue(response(reference))
    vi.stubGlobal('fetch', fetcher)
    const firstLoad = await import('./rates')
    await firstLoad.refreshAssetRates()
    expect(storage.has(firstLoad.RATES_STORAGE_KEY)).toBe(true)

    vi.resetModules()
    vi.setSystemTime(now + 2 * 60 * 60 * 1000)
    fetcher.mockRejectedValue(new Error('offline'))
    const restarted = await import('./rates')
    expect(restarted.cachedAssetRates()?.quotes.usd?.cached).toBe(true)
    const offlineRefresh = await restarted.refreshAssetRates()
    expect(offlineRefresh.quotes.eur?.tryPerUnit).toBe(55.082)
    expect(offlineRefresh.warning).toContain('Son kaydedilen')
    restarted.clearCachedAssetRates()
    expect(storage.has(restarted.RATES_STORAGE_KEY)).toBe(false)
  })

  it('ignores legacy cache records even if copied into the current key', async () => {
    vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(now)
    const service = await import('./rates')
    const oldQuotes = { usd: { instrument: 'usd', tryPerUnit: 99, asOf, source: 'truncgil', kind: 'market', cached: true } }
    const storage = new Map([
      ['mizan:asset-rates.v1', JSON.stringify({ schema: 1, fetchedAt: now, quotes: oldQuotes })],
      [service.RATES_STORAGE_KEY, JSON.stringify({ schema: 2, fetchedAt: now, quotes: oldQuotes })],
    ])
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'))
    vi.stubGlobal('fetch', fetcher)
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null })
    expect(service.cachedAssetRates()).toBeNull()
    expect((await service.refreshAssetRates()).quotes).toEqual({})
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('skips network fetch and returns warning when feature_ecb_rates_enabled kill-switch is false', async () => {
    vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(now)
    vi.doMock('./remoteConfig', () => ({
      getRemoteRuntimeFlags: () => ({ ecbRatesEnabled: false }),
    }))
    const fetcher = vi.fn().mockResolvedValue(response(reference))
    vi.stubGlobal('fetch', fetcher)
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
    const service = await import('./rates')
    const snap = await service.refreshAssetRates(true)
    expect(fetcher).not.toHaveBeenCalled()
    expect(snap.quotes).toEqual({})
    expect(snap.warning).toContain('duraklatıldı')
    vi.doUnmock('./remoteConfig')
  })
})
