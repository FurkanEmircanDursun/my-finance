import { describe, expect, it } from 'vitest'
import { SUPPORTED_BANKS, errorMeta, formatBytes } from './importUtils'

describe('importUtils supported banks and metadata', () => {
  it('lists all 10 supported Turkish banks plus CSV/TXT', () => {
    const joined = SUPPORTED_BANKS.join(' | ')
    for (const bank of [
      'Akbank',
      'Garanti BBVA',
      'İş Bankası',
      'VakıfBank',
      'Halkbank',
      'QNB',
      'Enpara',
      'Albaraka Türk',
      'Dünya Katılım',
      'TOM Bank',
      'CSV',
    ]) {
      expect(joined).toContain(bank)
    }
    expect(SUPPORTED_BANKS.length).toBeGreaterThanOrEqual(11)
  })

  it('formats file sizes cleanly', () => {
    expect(formatBytes(0)).toBe('')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB')
  })

  it('classifies ownership and reconciliation errors accurately', () => {
    expect(errorMeta('different_holder')).toEqual({ label: 'Farklı kart sahibi', isOwnership: true })
    expect(errorMeta('reconciliation')).toEqual({ label: 'Toplam uyuşmazlığı', isOwnership: false })
  })
})
