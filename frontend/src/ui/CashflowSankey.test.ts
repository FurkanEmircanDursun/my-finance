import { describe, expect, it } from 'vitest'
import { buildMonthlySankeySeries, buildSankeyLayout } from './CashflowSankey'

describe('CashflowSankey layout and series', () => {
  it('balances income with categories and remaining savings', () => {
    const series = buildMonthlySankeySeries({
      income: 10000000,
      netSpend: 6500000,
      categories: [
        { id: 'rent', label: 'Kira', total: 3500000, color: '#ef4444' },
        { id: 'market', label: 'Market', total: 2000000, color: '#f59e0b' },
        { id: 'dining', label: 'Yemek', total: 1000000, color: '#3b82f6' },
      ],
    })

    expect(series.inflows).toHaveLength(1)
    expect(series.inflows[0].amount).toBe(10000000)
    const savings = series.outflows.find((item) => item.id === 'savings')
    expect(savings?.amount).toBe(3500000)

    const outTotal = series.outflows.reduce((sum, item) => sum + item.amount, 0)
    expect(outTotal).toBe(10000000)
  })

  it('adds deficit inflow when expenses exceed recorded income', () => {
    const series = buildMonthlySankeySeries({
      income: 4000000,
      netSpend: 5500000,
      categories: [
        { id: 'rent', label: 'Kira', total: 3500000, color: '#ef4444' },
        { id: 'market', label: 'Market', total: 2000000, color: '#f59e0b' },
      ],
    })

    expect(series.inflows).toHaveLength(2)
    expect(series.inflows.find((item) => item.id === 'deficit')?.amount).toBe(1500000)
  })

  it('builds non-overlapping label positions and ribbons for multi-inflow spine', () => {
    const layout = buildSankeyLayout({
      inflows: [
        { id: 'salary', label: 'Maaş', amount: 8000000, color: '#34D399' },
        { id: 'freelance', label: 'Ek gelir', amount: 2000000, color: '#10B981' },
      ],
      outflows: [
        { id: 'rent', label: 'Kira', amount: 4500000, color: '#FB7185' },
        { id: 'market', label: 'Market', amount: 2500000, color: '#FBBF24' },
        { id: 'tiny', label: 'Abonelik', amount: 120000, color: '#38BDF8' },
        { id: 'save', label: 'Kalan', amount: 2880000, color: '#34D399' },
      ],
    })

    expect(layout).not.toBeNull()
    expect(layout!.hasSpine).toBe(true)
    expect(layout!.inflowRibbons).toHaveLength(2)
    expect(layout!.outflowRibbons).toHaveLength(4)

    for (let i = 1; i < layout!.outflowNodes.length; i += 1) {
      expect(layout!.outflowNodes[i].labelY - layout!.outflowNodes[i - 1].labelY).toBeGreaterThanOrEqual(24)
    }
  })

  it('returns null when no positive flows exist', () => {
    expect(buildSankeyLayout({ inflows: [], outflows: [] })).toBeNull()
  })
})
