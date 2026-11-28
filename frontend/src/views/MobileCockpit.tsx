import type { ReactNode } from 'react'
import { ChevronRight, Plus, X } from 'lucide-react'
import { routeHash, type ViewId } from '../app/navigation'
import { useSheets } from '../app/sheets'
import { hapticTap } from '../platform/haptics'
import { MoneyValue } from '../ui/MoneyValue'
import { useOverviewPeriod } from './useOverviewModel'

const modules = [
  { id: 'transactions', label: 'İşlemler' },
  { id: 'cards', label: 'Kartlar' },
  { id: 'future', label: 'Plan & Bütçe' },
  { id: 'analysis', label: 'Analiz' },
  { id: 'assets', label: 'Varlıklar' },
  { id: 'import', label: 'Ekstre Yükle' },
] as const

const illustrations: Record<typeof modules[number]['id'], ReactNode> = {
  transactions: (
    <>
      <path className="cockpit-art-layer" d="m18 11 28 8v20l-28-8z" />
      <path className="cockpit-art-base" d="m18 11 6-4 28 8-6 4zm28 8 6-4v20l-6 4z" />
      <path d="m28 20 12 3.4m-12 2 12 3.4m-12 2 8 2.3" />
      <path d="m22 18 .4.1m-.4 5.8.4.1m-.4 5.8.4.1" strokeWidth="2" />
    </>
  ),
  cards: (
    <>
      <path className="cockpit-art-base" d="m12 24 29-10a4 4 0 0 1 4 1l8 8a3 3 0 0 1-1 5L23 38a4 4 0 0 1-4-1l-8-8a3 3 0 0 1 1-5Z" />
      <path className="cockpit-art-layer" d="m12 17 29-10a4 4 0 0 1 4 1l8 8a3 3 0 0 1-1 5L23 31a4 4 0 0 1-4-1l-8-8a3 3 0 0 1 1-5Z" />
      <path className="cockpit-art-base" d="m21 19 5-1.7 3 2.7-5 1.7z" />
      <path d="m28 25 11-3.8m5-8 3 2.8m-1-4.5 3 2.8" />
    </>
  ),
  future: (
    <>
      <path className="cockpit-art-base" d="m14 17 8-6 30 6v21l-30-5z" />
      <path className="cockpit-art-layer" d="m14 17 30 5v18l-30-5z" />
      <path d="m14 23 30 5m-23-9v-5m15 8v-5m-14 13 1 .2m6 1 1 .2m6 1 1 .2m-15 2.8 1 .2m6 1 1 .2" />
    </>
  ),
  analysis: (
    <>
      <path className="cockpit-art-base" d="m13 27 7-3 8 1-7 3zm18-8 7-3 8 1-7 3zm14-9 7-3 8 1-7 3z" />
      <path className="cockpit-art-layer" d="m13 27 8 1v12l-8-1zm18-8 8 1v18l-8-1zm14-9 8 1v24l-8-1z" />
      <path className="cockpit-art-base" d="m21 28 7-3v12l-7 3zm18-8 7-3v18l-7 3zm14-9 7-3v24l-7 3z" />
      <path d="m8 36 3-23 16-4m-5-2 5 2-3 4" />
    </>
  ),
  assets: (
    <>
      <path className="cockpit-art-base" d="m10 29 6-7 22-5 8 6-6 8-22 5z" />
      <path className="cockpit-art-layer" d="m10 29 9 4 22-5 5-5m-27 10-1 3m23-8-1 3" />
      <path className="cockpit-art-base" d="m28 37 4-6 17-4 7 4-4 7-17 4z" />
      <path className="cockpit-art-layer" d="m28 37 7 3 17-4 4-5" />
      <circle className="cockpit-art-layer" cx="42" cy="15" r="9" />
      <path d="m42 10 3 5-3 5-3-5z" />
    </>
  ),
  import: (
    <>
      <path className="cockpit-art-base" d="m13 27 27-7 12 6v9l-27 7-12-6z" />
      <path className="cockpit-art-layer" d="m13 27 12 6 27-7m-27 7v9" />
      <path className="cockpit-art-layer" d="m23 13 16-5 7 4v16l-23 6z" />
      <path d="m39 8 1 7 6-3m-12 7v10m-4-5 4-5 4 2" />
    </>
  ),
}

function CockpitLink({ view, onNavigate, className, children }: {
  view: ViewId
  onNavigate: (view: ViewId) => void
  className: string
  children: ReactNode
}) {
  return (
    <a
      className={className}
      href={routeHash(view)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(view)
      }}
    >
      {children}
    </a>
  )
}

function Figure({ value, privateMode }: { value: number; privateMode: boolean }) {
  return privateMode ? (
    <span className="mobile-cockpit__figure">
      <span aria-hidden="true">••••</span>
      <span className="sr-only">Tutar gizli</span>
    </span>
  ) : (
    <MoneyValue
      className={`mobile-cockpit__figure${value < 0 ? ' mobile-cockpit__figure--negative' : ''}`}
      value={value}
      duration={0}
    />
  )
}

export function MobileCockpit({ onNavigate, privateMode }: {
  onNavigate: (view: ViewId) => void
  privateMode: boolean
}) {
  const { openImport, openIncomeEntry } = useSheets()
  const { demo, setDemo, income, spend, period } = useOverviewPeriod()

  return (
    <div className="mobile-cockpit">
      <header className="mobile-cockpit__heading">
        <h1>Kokpit</h1>
        {demo && (
          <button
            type="button"
            className="mobile-cockpit__sample"
            aria-label="Örnek bütçeyi kapat"
            onClick={() => setDemo(false)}
          >
            <span>Örnek bütçe</span><X size={15} aria-hidden="true" />
          </button>
        )}
      </header>

      <section className="mobile-cockpit__summary" aria-label={`${period} özeti`}>
        <CockpitLink view="overview-detail" onNavigate={onNavigate} className="mobile-cockpit__metric mobile-cockpit__metric--link">
          <span>Net Harcama</span>
          <Figure value={spend} privateMode={privateMode} />
          <ChevronRight size={16} aria-hidden="true" />
        </CockpitLink>
        {income > 0 ? (
          <div className="mobile-cockpit__metric">
            <span>Gelirden Kalan</span>
            <Figure value={income - spend} privateMode={privateMode} />
          </div>
        ) : (
          <button
            type="button"
            className="mobile-cockpit__metric mobile-cockpit__metric--link"
            onClick={() => {
              hapticTap()
              openIncomeEntry()
            }}
          >
            <span>Gelirden Kalan</span>
            <span className="mobile-cockpit__income-cta"><Plus size={16} aria-hidden="true" /> Gelir ekle</span>
          </button>
        )}
      </section>

      <nav className="mobile-cockpit__modules" aria-label="Kokpit kısayolları">
        {modules.map(({ id, label }) => {
          const content = (
            <>
              <svg viewBox="0 0 64 48" className="cockpit-art" aria-hidden="true" focusable="false">
                <ellipse cx="33" cy="42" rx="23" ry="3" className="cockpit-art-shadow" />
                {illustrations[id]}
              </svg>
              <span className="mobile-cockpit__tile-label">{label}<ChevronRight size={16} aria-hidden="true" /></span>
            </>
          )
          return id === 'import' ? (
            <button
              key={id}
              type="button"
              className="mobile-cockpit__tile"
              onClick={() => {
                hapticTap()
                openImport()
              }}
            >
              {content}
            </button>
          ) : (
            <CockpitLink key={id} view={id} onNavigate={onNavigate} className="mobile-cockpit__tile">
              {content}
            </CockpitLink>
          )
        })}
      </nav>
    </div>
  )
}
