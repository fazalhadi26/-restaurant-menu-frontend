import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api'
import type { User } from '../dashboard/types'
import { retryNetworkRequest } from '../dashboard/retryNetworkRequest'
import { DashboardDataProvider } from '../dashboard/DashboardDataContext'

const OwnerDashboardPage = lazy(() => import('./owner/OwnerDashboardPage').then(({ OwnerDashboardPage }) => ({ default: OwnerDashboardPage })))
const SuperAdminDashboardPage = lazy(() => import('./super-admin/SuperAdminDashboardPage').then(({ SuperAdminDashboardPage }) => ({ default: SuperAdminDashboardPage })))

export function DashboardPage({ token, onSignOut }: { token: string; onSignOut: () => void }) {
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadUser = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError('')
    try {
      const result = await retryNetworkRequest(() => apiGet<{ user: User }>('/auth/me', token), signal)
      if (signal?.aborted) return
      setUser(result.user)
    } catch (requestError) {
      if (signal?.aborted) return
      const message = requestError instanceof Error ? requestError.message : 'Could not load your account.'
      setError(message)
      if (message.includes('session has expired') || message.includes('Sign in') || message.includes('Account not found')) onSignOut()
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [onSignOut, token])

  useEffect(() => {
    const controller = new AbortController()
    void loadUser(controller.signal)
    return () => controller.abort()
  }, [loadUser])

  if (loading) return <div className="app-loading"><span className="spinner" /> Setting the table…</div>
  if (error || !user) return <div className="app-loading app-loading-error"><p role="alert">{error || 'Could not load your account.'}</p><button className="button button-outline" onClick={() => void loadUser()}>Try again</button></div>

  return <DashboardDataProvider key={token} token={token}>
    <Suspense fallback={<div className="app-loading"><span className="spinner" /> Preparing your workspace…</div>}>
      {user.role === 'super_admin'
        ? <SuperAdminDashboardPage token={token} user={user} onSignOut={onSignOut} />
        : <OwnerDashboardPage token={token} user={user} onSignOut={onSignOut} />}
    </Suspense>
  </DashboardDataProvider>
}
