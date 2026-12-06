import { categoryColor, type CategoryId } from '../domain/categories'
import { CategoryIcon } from './CategoryIcon'
import { resolveMerchantBrand } from './merchantBrand'

export interface MerchantBadgeProps {
  /** Transaction description or merchant display label. */
  name: string
  category: CategoryId
  /** Compact size for dense previews and mobile rows. */
  compact?: boolean
  /** Circular shape (used for recurring subscriptions). */
  round?: boolean
  className?: string
}

/**
 * Trademark-safe, 100% on-device merchant identity badge:
 * Renders a crisp brand-palette typographic monogram for recognized merchants
 * and falls back seamlessly to a flat tinted category icon for local/other shops.
 */
export function MerchantBadge({
  name,
  category,
  compact = false,
  round = false,
  className = '',
}: MerchantBadgeProps) {
  const brand = resolveMerchantBrand(name)
  const catColor = categoryColor(category)

  if (brand) {
    return (
      <span
        className={`merchant-badge ${compact ? 'is-compact' : ''} ${round ? 'is-round' : ''} ${className}`.trim()}
        style={{
          backgroundColor: brand.bg,
          color: brand.fg,
          borderColor: brand.ring ?? 'rgba(255, 255, 255, 0.10)',
        }}
        aria-hidden="true"
      >
        <span className="merchant-badge__glyph">{brand.monogram}</span>
      </span>
    )
  }

  return (
    <span
      className={`merchant-badge merchant-badge--category ${compact ? 'is-compact' : ''} ${round ? 'is-round' : ''} ${className}`.trim()}
      style={{
        backgroundColor: `${catColor}14`,
        borderColor: `${catColor}30`,
        color: catColor,
      }}
      aria-hidden="true"
    >
      <CategoryIcon category={category} size={compact ? 15 : 17} />
    </span>
  )
}
