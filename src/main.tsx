import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'

// Cozy mode on a TV runs in its own window, opened on this page with #cozy-screen.
const CozyScreenApp = lazy(() => import('./components/cozy/CozyScreenApp').then((m) => ({ default: m.CozyScreenApp })))

const container = document.getElementById('root')
if (!container) throw new Error('Root element #root is missing from index.html')

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      {window.location.hash === '#cozy-screen' ? (
        <Suspense fallback={null}>
          <CozyScreenApp />
        </Suspense>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>
)
