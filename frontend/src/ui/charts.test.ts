import { describe, expect, it } from 'vitest'
import { buildScrubbingGeometry } from './ScrubbingCashflowChart'
import { buildWhatIfWaterfallSteps } from './WhatIfWaterfallChart'
import { buildBudgetPaceSeries } from './SpendingPulse'

describe('Modern finance chart geometry and math helpers', () => {
  it('builds scrubbing cashflow & networth SVG paths and handles gaps cleanly', () => {
    const geom = buildScrubbingGeometry(
      [
        { month: '2026-09', income: 7500000, spend: 4200000, netWorth: 18000000 },
        { month: '2026-10', income: null, spend: null, netWorth: 21000000 },
        { month: '2026-11', income: 8200000, spend: 5100000, netWorth: 24500000 },
      ],
      'cashflow',
    )
    expect(geom).not.toBeNull()
    expect(geom!.coords).toHaveLength(3)
    expect(geom!.coords[1].spendY).toBeNull()
    expect(geom!.spendPath).toContain('M ')
    expect(geom!.incomePath).toContain('M ')

    const nwGeom = buildScrubbingGeometry(
      [
        { month: '2026-09', income: null, spend: null, netWorth: 18000000 },
        { month: '2026-10', income: null, spend: null, netWorth: 21000000 },
      ],
      'networth',
    )
    expect(nwGeom).not.toBeNull()
    expect(nwGeom!.netWorthPath).toContain('C ')
    expect(buildScrubbingGeometry([], 'cashflow')).toBeNull()
  })

  it('builds balanced What-If waterfall bridge steps matching 12-month end wealth', () => {
    const steps = buildWhatIfWaterfallSteps({
      baseSaved: 5000000,
      portfolioIncluded: 12000000,
      debtDeducted: 3000000,
      baseTwelveMonthSavings: 18000000,
      extraTwelveMonthSavings: 6000000,
    })
    expect(steps.map((s) => s.id)).toEqual(['base', 'portfolio', 'debt', 'pace', 'extra', 'total'])
    const total = steps[steps.length - 1]
    expect(total.end).toBe(5000000 + 12000000 - 3000000 + 18000000 + 6000000)

    // Clamps debt deduction cleanly to zero floor
    const floored = buildWhatIfWaterfallSteps({
      baseSaved: 100000,
      portfolioIncluded: 0,
      debtDeducted: 500000,
      baseTwelveMonthSavings: 0,
      extraTwelveMonthSavings: 0,
    })
    expect(floored[floored.length - 1].end).toBe(0)
  })

  it('computes budget pace ideal curve and linear end-of-month projection', () => {
    const res = buildBudgetPaceSeries({
      daily: [
        { date: '2026-11-01', label: '1 Kas', amount: 100000, trend: 100000, weekend: true },
        { date: '2026-11-02', label: '2 Kas', amount: 200000, trend: 150000, weekend: false },
        { date: '2026-11-03', label: '3 Kas', amount: 300000, trend: 200000, weekend: false },
      ],
      budgetLimit: 6000000,
      totalDays: 30,
    })
    expect(res.currentSpend).toBe(600000)
    expect(res.projectedMonthEnd).toBe(6000000)
    expect(res.paceRatio).toBeCloseTo(1, 2)
    expect(res.rows).toHaveLength(30)
    expect(res.rows[29].idealPace).toBe(6000000)
    expect(res.rows[29].projected).toBe(6000000)
  })
})
