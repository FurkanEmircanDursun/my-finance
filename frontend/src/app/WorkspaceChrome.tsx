import { Eye, EyeOff, Settings2 } from 'lucide-react'
import { memo } from 'react'
import { Brand, BrandMark } from '../ui/Brand'
import { hapticTap } from '../platform/haptics'
import { AccountPanel } from './AccountPanel'
import { HeaderSearch } from './HeaderSearch'
import { ScopeButton } from './ScopeButton'
import { useSheets } from './sheets'
import { NAV, navigationSection, type NavItem, type ViewId } from './navigation'
import { RouteLink } from './RouteLink'

type Navigate = (view: ViewId) => void

function NavLink({ item, view, onSelect }: { item: NavItem; view: ViewId; onSelect: Navigate }) {
  const { id, label, icon: Icon } = item
  return (
    <RouteLink
      view={id}
      onNavigate={onSelect}
      aria-current={
        view === id ? 'page' : navigationSection(view) === id ? 'location' : undefined
      }
    >
      <Icon size={18} aria-hidden="true" />
      <span>{label}</span>
    </RouteLink>
  )
}

export function WorkspaceRail({
  view,
  onSelect,
}: {
  view: ViewId
  onSelect: Navigate
}) {
  return (
    <aside className="workspace-rail">
      <RouteLink
        view="overview"
        onNavigate={onSelect}
        className="workspace-brand"
        aria-label="Mizan ana sayfa"
      >
        <Brand size={34} />
      </RouteLink>

      <nav aria-label="Ana gezinme" className="workspace-nav">
        {NAV.map((item) => (
          <NavLink key={item.id} item={item} view={view} onSelect={onSelect} />
        ))}
      </nav>

      <div className="workspace-rail-footer">
        <nav aria-label="Uygulama tercihleri" className="workspace-nav">
          <NavLink
            item={{ id: 'settings', label: 'Ayarlar', icon: Settings2 }}
            view={view}
            onSelect={onSelect}
          />
        </nav>

      </div>
    </aside>
  )
}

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
      <div className="workspace-toolbar-context">
        <RouteLink
          view="overview"
          onNavigate={onNavigate}
          className="mobile-brand"
          aria-label="Mizan ana sayfa"
        >
          <BrandMark size={30} />
        </RouteLink>
        {showPeriod && <ScopeButton />}
      </div>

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
    </header>
  )
}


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
        <NavLink key={item.id} item={item} view={view} onSelect={onSelect} />
      ))}
    </nav>
  )
})
