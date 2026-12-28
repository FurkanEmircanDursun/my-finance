import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ReconciliationBadge, ReconciliationTable } from '../ui/statements'
import { RewardsCard, RewardsSection } from '../ui/rewards'
import { ProGate } from '../ui/ProGate'
import type { Reconciliation } from '../domain/types'
import type { ProgrammeRewards, RewardsReport } from '../analytics/rewards'

const sampleRecon: Reconciliation = {
  status: 'mismatch',
  printedDebt: 4782050,
  previousBalance: 1200000,
  payments: 1200000,
  expectedCharges: 4782050,
  parsedCharges: 4769550,
  delta: -12500,
}

const sampleProgramme: ProgrammeRewards = {
  bank: 'Garanti BBVA',
  programme: 'Bonus',
  statements: 2,
  balance: 34250,
  balanceAsOf: '2026-12-01',
  earned: 51200,
  spent: 16950,
  earnedBy: [{ label: 'Kampanya', amount: 51200, count: 2 }],
  spentOn: [{ label: 'Market', amount: 16950, count: 1 }],
}

const sampleRewardsReport: RewardsReport = {
  programmes: [sampleProgramme],
  earned: 51200,
  spent: 16950,
}

describe('Phase 2 privacy masking and ProGate craft invariants', () => {
  it('masks reconciliation badge and table figures completely under privateMode', () => {
    const visibleBadge = renderToStaticMarkup(
      createElement(ReconciliationBadge, { reconciliation: sampleRecon, privateMode: false }),
    )
    expect(visibleBadge).toContain('125,00')

    const maskedBadge = renderToStaticMarkup(
      createElement(ReconciliationBadge, { reconciliation: sampleRecon, privateMode: true }),
    )
    expect(maskedBadge).not.toContain('125')
    expect(maskedBadge).not.toContain('₺')
    expect(maskedBadge).toContain('••••')

    const maskedTable = renderToStaticMarkup(
      createElement(ReconciliationTable, { reconciliation: sampleRecon, privateMode: true }),
    )
    expect(maskedTable).not.toContain('47.820')
    expect(maskedTable).not.toContain('125')
    expect(maskedTable).not.toContain('₺')
    expect(maskedTable).toContain('••••')
  })

  it('masks rewards card and rewards summary section completely under privateMode', () => {
    const maskedCard = renderToStaticMarkup(
      createElement(RewardsCard, { programme: sampleProgramme, privateMode: true }),
    )
    expect(maskedCard).not.toContain('512,00')
    expect(maskedCard).not.toContain('342,50')
    expect(maskedCard).not.toContain('₺')

    const maskedSection = renderToStaticMarkup(
      createElement(RewardsSection, { report: sampleRewardsReport, onOpen: () => {}, privateMode: true }),
    )
    expect(maskedSection).not.toContain('512,00')
    expect(maskedSection).not.toContain('342,50')
    expect(maskedSection).not.toContain('₺')
    expect(maskedSection).toContain('••••')
  })

  it('renders ProGate editorial lock with metricHint and unwraps cleanly when unlocked', () => {
    const lockedHtml = renderToStaticMarkup(
      createElement(ProGate, {
        locked: true,
        title: 'Gizli faiz radarı',
        summary: 'Dönem faizi ve banka kesintilerini tek ekranda yakala.',
        metricHint: '3 kesinti kalemi tespit edildi',
        trigger: 'fee_leakage',
        onUnlock: () => {},
        children: createElement('div', null, 'SECRET_CONTENT'),
      }),
    )
    expect(lockedHtml).toContain('Neta Pro')
    expect(lockedHtml).toContain('3 kesinti kalemi tespit edildi')
    expect(lockedHtml).not.toContain('SECRET_CONTENT')
    expect(lockedHtml).not.toContain('!')

    const unlockedHtml = renderToStaticMarkup(
      createElement(ProGate, {
        locked: false,
        title: 'Gizli faiz radarı',
        summary: 'Özet',
        trigger: 'fee_leakage',
        onUnlock: () => {},
        children: createElement('div', null, 'UNLOCKED_CONTENT'),
      }),
    )
    expect(unlockedHtml).toContain('UNLOCKED_CONTENT')
    expect(unlockedHtml).not.toContain('Neta Pro')
  })
})
