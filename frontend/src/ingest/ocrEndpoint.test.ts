import { describe, expect, it } from 'vitest'
import { isSafeLocalOcrEndpoint } from './extract'

describe('local OCR endpoint SSRF guard', () => {
  it.each([
    'http://127.0.0.1:8005/api/ocr',
    'http://localhost:8005/api/ocr',
    'https://localhost:8443/api/ocr',
    'http://[::1]:8005/api/ocr',
  ])('permits loopback OCR endpoint %s', (endpoint) => {
    expect(isSafeLocalOcrEndpoint(endpoint)).toBe(true)
  })

  it.each([
    '',
    'https://evil.example/api/ocr',
    'http://192.168.1.50:8005/api/ocr',
    'http://10.0.0.5:8005/api/ocr',
    'http://user:pass@127.0.0.1:8005/api/ocr',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'http://127.0.0.1.evil.example/ocr',
  ])('rejects non-loopback or malformed OCR endpoint %s', (endpoint) => {
    expect(isSafeLocalOcrEndpoint(endpoint)).toBe(false)
  })
})
