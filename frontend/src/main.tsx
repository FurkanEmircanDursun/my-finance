import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import './styles/tokens.css'
import './styles/index.css'
import './styles/components.css'
import './styles/workspace.css'
import './styles/hero-light.css'
import App from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { initializeCrashlytics } from './platform/crashlytics'
import { AppStoreProvider } from './store/AppStore'

initializeCrashlytics()

function handleMobileContextMenu(event: MouseEvent) {
  if (!window.matchMedia('(max-width: 799px)').matches) return
  const target = event.target
  if (target instanceof HTMLElement && (target.closest('input, textarea') || target.isContentEditable)) return
  event.preventDefault()
}

document.addEventListener('contextmenu', handleMobileContextMenu)
import.meta.hot?.dispose(() => document.removeEventListener('contextmenu', handleMobileContextMenu))

const container = document.getElementById('root')
if (!container) throw new Error('#root bulunamadı')

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <AppStoreProvider>
        <App />
      </AppStoreProvider>
    </ErrorBoundary>
  </StrictMode>,
)
