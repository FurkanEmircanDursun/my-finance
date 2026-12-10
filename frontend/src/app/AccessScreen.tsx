import { useId, type ReactNode, type Ref } from 'react'
import { Brand, BrandMark } from '../ui/Brand'
import './access.css'

/**
 * Dual-mode pre-login & security gate container:
 * - `split` (Desktop >= 800px): getquin-style 50/50 split with crisp auth left & obsidian showcase right.
 * - `split` (Mobile < 800px): Waia-caliber full-bleed iOS pre-login with Mizan geometric horizon & trust laurels.
 * - Default (PIN lock, legal gate, deletion): clean centered hairline card.
 */
export function AccessScreen({
  title,
  subtitle,
  children,
  headingRef,
  wide = false,
  split = false,
  showcase,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
  wide?: boolean
  split?: boolean
  showcase?: ReactNode
}) {
  const titleId = useId()

  if (split) {
    return (
      <main className="access-split">
        <section className="access-split__auth" aria-labelledby={titleId}>
          <div className="access-split__auth-inner">
            {/* Desktop brand mark */}
            <header className="access-split__desktop-head">
              <Brand size={34} />
            </header>

            {/* Mobile/iOS minimal architectural equilibrium emblem + trust strip */}
            <div className="access-split__mobile-hero" aria-hidden="true">
              <svg viewBox="0 0 280 76" fill="none" className="access-horizon-svg">
                <line x1="16" y1="68" x2="264" y2="68" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />
                <rect x="34" y="42" width="12" height="26" rx="2" fill="currentColor" fillOpacity="0.12" />
                <rect x="54" y="30" width="12" height="38" rx="2" fill="currentColor" fillOpacity="0.18" />
                <rect x="74" y="48" width="12" height="20" rx="2" fill="currentColor" fillOpacity="0.10" />
                <rect x="94" y="22" width="14" height="46" rx="2" fill="currentColor" fillOpacity="0.22" />
                <rect x="134" y="10" width="12" height="58" rx="2" fill="var(--positive)" fillOpacity="0.88" />
                <rect x="172" y="24" width="14" height="44" rx="2" fill="currentColor" fillOpacity="0.22" />
                <rect x="194" y="38" width="12" height="30" rx="2" fill="currentColor" fillOpacity="0.16" />
                <rect x="214" y="32" width="12" height="36" rx="2" fill="currentColor" fillOpacity="0.12" />
                <rect x="234" y="46" width="12" height="22" rx="2" fill="currentColor" fillOpacity="0.09" />
              </svg>
              <BrandMark size={40} />
            </div>

            <div className="access-split__title-block">
              <h1 id={titleId} ref={headingRef} tabIndex={-1}>
                {title}
              </h1>
              {subtitle && <p className="access-split__subtitle">{subtitle}</p>}
            </div>

            <div className="access-split__trust-mobile" aria-label="Neta gizlilik ilkeleri">
              <div>
                <strong>%100 Cihaz İçi</strong>
                <span>PDF sunucuya gitmez</span>
              </div>
              <i aria-hidden="true" />
              <div>
                <strong>Sıfır Şifre</strong>
                <span>Banka girişi gerekmez</span>
              </div>
            </div>

            {children}
          </div>
        </section>

        {showcase && (
          <aside className="access-split__showcase" aria-label="Neta ürün önizlemesi">
            {showcase}
          </aside>
        )}
      </main>
    )
  }

  return (
    <main className="access-screen">
      <section className={wide ? 'access-panel access-panel--wide' : 'access-panel'} aria-labelledby={titleId}>
        <header className="access-panel__header">
          <Brand size={34} />
          <h1 id={titleId} ref={headingRef} tabIndex={-1}>{title}</h1>
        </header>
        {children}
      </section>
    </main>
  )
}
