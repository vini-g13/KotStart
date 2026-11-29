import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthProvider'
import ErrorBoundary from './components/ErrorBoundary'
import { MotionConfig } from 'framer-motion'

// After a deploy an open tab can request code files that no longer exist. Reload once to get the new version;
// the ErrorBoundary covers errors React sees, this covers preloads that fail outside React.
window.addEventListener('vite:preloadError', event => {
  if (sessionStorage.getItem('kotstart_chunk_reload')) return
  event.preventDefault()
  sessionStorage.setItem('kotstart_chunk_reload', '1')
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary>
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
