import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveTextFile } from './files'

const native = vi.hoisted(() => ({ save: vi.fn() }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => native,
}))

describe('native backup export', () => {
  beforeEach(() => { native.save.mockReset() })

  it('reports a real save after writing the complete text to the selected document', async () => {
    native.save.mockResolvedValue({ saved: true })
    const text = '{"not":"Örnek tutar ₺47,00"}'
    await expect(saveTextFile('neta-yedek.json', text, 'application/json')).resolves.toBe('downloaded')
    expect(native.save).toHaveBeenCalledOnce()
    expect(native.save).toHaveBeenCalledWith({ filename: 'neta-yedek.json', text, mimeType: 'application/json' })
  })

  it('reports cancellation and passes a media type suitable for the native picker', async () => {
    native.save.mockResolvedValue({ saved: false })
    await expect(saveTextFile('neta-islemler.csv', 'Tutar\n4700', 'text/csv;charset=utf-8')).resolves.toBe('cancelled')
    expect(native.save).toHaveBeenCalledWith({ filename: 'neta-islemler.csv', text: 'Tutar\n4700', mimeType: 'text/csv' })
  })

  it('reports a write failure so the caller can offer the clipboard fallback', async () => {
    native.save.mockRejectedValue(new Error('Destination unavailable'))
    await expect(saveTextFile('neta-yedek.json', '{}', 'application/json')).resolves.toBe('failed')
    expect(native.save).toHaveBeenCalledOnce()
  })
})
