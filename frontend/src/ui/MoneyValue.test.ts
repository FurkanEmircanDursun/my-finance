import { describe, expect, it } from 'vitest'
import { resolveMoneyDisplay } from './MoneyValue'

describe('MoneyValue display and privacy mask', () => {
  it('masks visual and accessible screen-reader output completely under privateMode', () => {
    const masked = resolveMoneyDisplay(42865000, { decimals: true, sign: true, privateMode: true })
    expect(masked.masked).toBe(true)
    expect(masked.visual).toBe('••••')
    expect(masked.exact).toBe('Gizli tutar')
    expect(masked.exact).not.toContain('428')
    expect(masked.exact).not.toContain('₺')
  })

  it('formats Turkish currency values with accurate signs and kuruş precision', () => {
    const pos = resolveMoneyDisplay(123456, { decimals: true, sign: true })
    expect(pos.masked).toBe(false)
    expect(pos.exact).toBe('+₺1.234,56')
    expect(pos.signPrefix).toBe('+')
    expect(pos.majorAbs).toBeCloseTo(1234.56)

    const neg = resolveMoneyDisplay(-50000, { decimals: false })
    expect(neg.exact).toBe('−₺500')
    expect(neg.signPrefix).toBe('−')
    expect(neg.majorAbs).toBe(500)

    const zero = resolveMoneyDisplay(0, { decimals: true, sign: true })
    expect(zero.exact).toBe('₺0,00')
    expect(zero.signPrefix).toBe('')
  })
})
