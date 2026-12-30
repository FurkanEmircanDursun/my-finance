import { describe, expect, it } from 'vitest'
import type { PurchasesOffering, PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { classifyPackageKind, mapOfferingPackages } from './revenuecat'

function makePkg(
  identifier: string,
  packageType: string,
  price: number,
  priceString: string,
  intro?: { price: number; periodNumberOfUnits: number; periodUnit: string },
): PurchasesPackage {
  return {
    identifier,
    packageType,
    offeringIdentifier: 'default',
    product: {
      identifier: identifier.replace('$rc_', 'neta_pro_'),
      price,
      priceString,
      currencyCode: 'TRY',
      introPrice: intro ?? null,
    },
  } as unknown as PurchasesPackage
}

describe('RevenueCat 4-plan offering mapper', () => {
  it('classifies monthly, quarterly, semiannual, and annual packages and excludes lifetime', () => {
    expect(classifyPackageKind({ identifier: '$rc_monthly', packageType: 'MONTHLY' as PurchasesPackage['packageType'] })).toBe('monthly')
    expect(classifyPackageKind({ identifier: '$rc_three_month', packageType: 'THREE_MONTH' as PurchasesPackage['packageType'] })).toBe('quarterly')
    expect(classifyPackageKind({ identifier: '$rc_six_month', packageType: 'SIX_MONTH' as PurchasesPackage['packageType'] })).toBe('semiannual')
    expect(classifyPackageKind({ identifier: '$rc_annual', packageType: 'ANNUAL' as PurchasesPackage['packageType'] })).toBe('annual')
    expect(classifyPackageKind({ identifier: '$rc_lifetime', packageType: 'LIFETIME' as PurchasesPackage['packageType'] })).toBeNull()
    expect(classifyPackageKind({ identifier: 'neta_pro_lifetime', packageType: 'CUSTOM' as PurchasesPackage['packageType'] })).toBeNull()
  })

  it('sorts annual -> semiannual -> quarterly -> monthly with dynamic savings and monthly equivalents', () => {
    const offering = {
      identifier: 'default',
      availablePackages: [
        makePkg('$rc_monthly', 'MONTHLY', 129.99, '₺129,99'),
        makePkg('$rc_lifetime', 'LIFETIME', 2499.99, '₺2.499,99'),
        makePkg('$rc_three_month', 'THREE_MONTH', 329.99, '₺329,99'),
        makePkg('$rc_six_month', 'SIX_MONTH', 549.99, '₺549,99'),
        makePkg('$rc_annual', 'ANNUAL', 899.99, '₺899,99', { price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' }),
      ],
    } as unknown as PurchasesOffering

    const packages = mapOfferingPackages(offering)
    expect(packages.map((p) => p.kind)).toEqual(['annual', 'semiannual', 'quarterly', 'monthly'])
    expect(packages.map((p) => p.durationMonths)).toEqual([12, 6, 3, 1])

    const [annual, semiannual, quarterly, monthly] = packages
    expect(annual.savingsPercent).toBe(42)
    expect(annual.freeTrialLabel).toBe('7 gün ücretsiz deneme')
    expect(annual.monthlyEquivalentString).toContain('75,00')
    expect(annual.monthlyEquivalentString).toContain('/ay')

    expect(semiannual.savingsPercent).toBe(29)
    expect(semiannual.freeTrialLabel).toBeNull()
    expect(semiannual.monthlyEquivalentString).toContain('91,67')

    expect(quarterly.savingsPercent).toBe(15)
    expect(quarterly.freeTrialLabel).toBeNull()
    expect(quarterly.monthlyEquivalentString).toContain('110,00')

    expect(monthly.savingsPercent).toBeNull()
    expect(monthly.monthlyEquivalentString).toBeNull()
  })
})
