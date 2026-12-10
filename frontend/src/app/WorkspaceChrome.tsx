import { Coins, Eye, EyeOff, Plus, Settings2, Upload } from 'lucide-react'
import { memo } from 'react'
import { m } from 'motion/react'
import { Brand, BrandMark } from '../ui/Brand'
import { hapticTap } from '../platform/haptics'
import { AccountPanel } from './AccountPanel'
import { HeaderSearch } from './HeaderSearch'
import { ScopeButton } from './ScopeButton'
import { useSheets } from './sheets'
import { NAV, navigationSection, type NavItem, type ViewId } from './navigation'
import { RouteLink } from './RouteLink'

type Navigate = (view: ViewId) => void

function railCurrent(itemId: ViewId, view: ViewId): 'page' | 'location' | undefined {
  if (view === itemId) return 'page'
  if (itemId === 'cards' && (view === 'card-detail' || view === 'statement')) return 'location'
  if (itemId === 'analysis' && (view === 'spending' || view === 'overview-detail')) return 'location'
  return undefined
}

function NavLink({
  item,
  view,
  onSelect,
  rail = false,
  indicatorGroup,
}: {
  item: NavItem
  view: ViewId
  onSelect: Navigate
  rail?: boolean
  indicatorGroup?: 'rail' | 'tablet' | 'bottom'
}) {
  const { id, label, icon: Icon } = item
  const current = rail
    ? railCurrent(id, view)
    : view === id
      ? 'page'
      : navigationSection(view) === id
        ? 'location'
        : undefined
  return (
    <RouteLink view={id} onNavigate={onSelect} aria-current={current}>
      {current && indicatorGroup === 'rail' && (
        <m.span
          layoutId="workspace-rail-active"
          className="workspace-nav__indicator"
          aria-hidden="true"
          transition={{ type: 'spring', duration: 0.24, bounce: 0 }}
        />
      )}
      {current && indicatorGroup === 'bottom' && (
        <m.span
          layoutId="workspace-bottom-active"
          className="workspace-bottom-nav__indicator"
          aria-hidden="true"
          transition={{ type: 'spring', duration: 0.24, bounce: 0 }}
        />
      )}
      <Icon size={18} strokeWidth={current ? 2.1 : 1.75} aria-hidden="true" />
      <span>{label}</span>
    </RouteLink>
  )
}

/** Desktop slim obsidian/porcelain command rail (>= 1100px). */
export function WorkspaceRail({
  view,
  onSelect,
}: {
  view: ViewId
  onSelect: Navigate
}) {
  const sheets = useSheets()

  return (
    <aside className="workspace-rail">
      <RouteLink
        view="overview"
        onNavigate={onSelect}
        className="workspace-brand"
        aria-label="Neta ana sayfa"
      >
        <Brand size={28} />
      </RouteLink>

      <div className="workspace-rail-actions">
        <button
          type="button"
          className="primary-button w-full"
          onClick={() => {
            hapticTap()
            sheets.openEntry()
          }}
        >
          <Plus size={16} aria-hidden="true" /> İşlem ekle
        </button>
        <button
          type="button"
          className="quiet-button w-full"
          onClick={() => {
            hapticTap()
            sheets.openImport()
          }}
        >
          <Upload size={15} aria-hidden="true" /> Ekstre yükle
        </button>
      </div>

      <nav aria-label="Ana gezinme" className="workspace-nav">
        {NAV.map((item) => (
          <NavLink key={item.id} item={item} view={view} onSelect={onSelect} rail indicatorGroup="rail" />
        ))}
      </nav>

      <div className="workspace-rail-footer">
        <nav aria-label="Varlıklar ve tercihler" className="workspace-nav">
          <NavLink
            item={{ id: 'assets', label: 'Varlıklar', icon: Coins }}
            view={view}
            onSelect={onSelect}
            rail
            indicatorGroup="rail"
          />
          <NavLink
            item={{ id: 'settings', label: 'Ayarlar', icon: Settings2 }}
            view={view}
            onSelect={onSelect}
            rail
            indicatorGroup="rail"
          />
        </nav>
      </div>
    </aside>
  )
}

/** Unified adaptive top bar: Desktop command bar / Mobile single-row iOS header. */
export function WorkspaceToolbar({
  view,
  onNavigate,
  privateMode,
  onTogglePrivate,
  inactive = false,
}: {
  view: ViewId
  onNavigate: Navigate
  privateMode: boolean
  onTogglePrivate: () => void
  inactive?: boolean
}) {
  const sheets = useSheets()
  const showPeriod =
    view === 'overview' ||
    view === 'overview-detail' ||
    view === 'transactions' ||
    view === 'cards' ||
    view === 'card-detail' ||
    view === 'spending' ||
    view === 'future'

  return (
    <header
      className="workspace-toolbar"
      aria-hidden={inactive || undefined}
      ref={(element) => element?.toggleAttribute('inert', inactive)}
    >
      <div className="workspace-toolbar-bar">
        <div className="workspace-toolbar-context">
          <RouteLink
            view="overview"
            onNavigate={onNavigate}
            className="mobile-brand"
            aria-label="Neta ana sayfa"
          >
            <BrandMark size={26} />
          </RouteLink>
          {showPeriod && <ScopeButton />}
        </div>

        <div className="toolbar-right">
          <HeaderSearch
            onNavigate={onNavigate}
            privateMode={privateMode}
            onTogglePrivate={onTogglePrivate}
          />

          <div className="toolbar-actions">
            <button
              type="button"
              className="toolbar-icon"
              onClick={() => {
                hapticTap()
                onTogglePrivate()
              }}
              aria-label={privateMode ? 'Tutarları göster' : 'Tutarları gizle'}
              aria-pressed={privateMode}
              title={privateMode ? 'Tutarları göster' : 'Gizlilik modu'}
            >
              {privateMode ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>

            <AccountPanel onOpen={sheets.openAccount} compact />

            <RouteLink
              view="settings"
              onNavigate={onNavigate}
              aria-label="Ayarlar"
              className="toolbar-icon toolbar-settings"
            >
              <Settings2 size={17} aria-hidden="true" />
            </RouteLink>
          </div>
        </div>
      </div>

      {/* Tablet navigation strip (768px–1099px only) */}
      <nav aria-label="Tablet gezinme" className="workspace-tablet-nav">
        {NAV.map((item) => (
          <NavLink key={item.id} item={item} view={view} onSelect={onNavigate} rail />
        ))}
        <NavLink
          item={{ id: 'assets', label: 'Varlıklar', icon: Coins }}
          view={view}
          onSelect={onNavigate}
          rail
        />
      </nav>
    </header>
  )
}

/** Translucent iOS-native 5-tab bottom dock (< 768px). */
export const BottomNav = memo(function BottomNav({
  view,
  onSelect,
  inactive = false,
}: {
  view: ViewId
  onSelect: Navigate
  inactive?: boolean
}) {
  return (
    <nav
      className="workspace-bottom-nav"
      aria-label="Mobil gezinme"
      aria-hidden={inactive || undefined}
      ref={(element) => element?.toggleAttribute('inert', inactive)}
    >
      {NAV.map((item) => (
        <NavLink key={item.id} item={item} view={view} onSelect={onSelect} indicatorGroup="bottom" />
      ))}
    </nav>
  )
})
