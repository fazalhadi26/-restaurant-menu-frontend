import { lazy, Suspense, useCallback, useState } from 'react'
import './App.css'

const AuthPage = lazy(() => import('./pages/AuthPage').then(({ AuthPage: page }) => ({ default: page })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(({ DashboardPage: page }) => ({ default: page })))
const PublicMenuPage = lazy(() => import('./pages/public/PublicMenuPage').then(({ PublicMenuPage: page }) => ({ default: page })))
const loadingFallback = <div className="app-loading"><span className="spinner" /> Loading…</div>

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('qr-menu-token') || '')

  const signOut = useCallback(() => {
    localStorage.removeItem('qr-menu-token')
    window.history.replaceState(window.history.state, '', '/')
    setToken('')
  }, [])

  if (window.location.pathname.startsWith('/menu/')) {
    const slug = decodeURIComponent(window.location.pathname.split('/')[2] || '')
    return <Suspense fallback={loadingFallback}><PublicMenuPage key={slug} slug={slug} /></Suspense>
  }
  if (!token) {
    return <Suspense fallback={loadingFallback}><AuthPage onAuthenticated={(newToken) => {
      localStorage.setItem('qr-menu-token', newToken)
      setToken(newToken)
    }} /></Suspense>
  }
  return <Suspense fallback={loadingFallback}><DashboardPage token={token} onSignOut={signOut} /></Suspense>
}

export default App