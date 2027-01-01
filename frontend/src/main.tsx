import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'motion/react'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/index.css'
import './styles/components.css'
import './styles/workspace.css'
import App from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { initializeCrashlytics } from './platform/crashlytics'
import { migrateLegacyStorageKeys } from './platform/storageMigration'
import { AppStoreProvider } from './store/AppStore'

const loadMotionFeatures = () => import('./ui/motionFeatures').then((mod) => mod.default)

migrateLegacyStorageKeys()
initializeCrashlytics()

const container = document.getElementById('root')
if (!container) throw new Error('#root bulunamadı')

createRoot(container).render(
  <StrictMode>
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <AppStoreProvider>
            <App />
          </AppStoreProvider>
        </ErrorBoundary>
      </MotionConfig>
    </LazyMotion>
  </StrictMode>,
)
