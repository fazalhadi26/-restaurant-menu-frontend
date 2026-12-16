import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { apiGet, assetUrl } from '../../api'
import type { ApiRestaurantResponse, CategoriesResponse, DashboardStats, IconName, ItemsResponse, MenuItem, Restaurant, Subcategory, User, View } from '../../dashboard/types'
import { retryNetworkRequest } from '../../dashboard/retryNetworkRequest'
import { useDashboardRoute } from '../../dashboard/useDashboardRoute'
import { Icon } from '../../dashboard/ui'

const OWNER_DASHBOARD_VIEWS: readonly View[] = ['overview', 'menu', 'categories', 'restaurant', 'qr', 'tables']
const CategoriesPage = lazy(() => import('./CategoriesPage').then(({ CategoriesPage: page }) => ({ default: page })))
const MenuPage = lazy(() => import('./MenuPage').then(({ MenuPage: page }) => ({ default: page })))
const OverviewPage = lazy(() => import('./OverviewPage').then(({ OverviewPage: page }) => ({ default: page })))
const QrPage = lazy(() => import('./QrPage').then(({ QrPage: page }) => ({ default: page })))
const RestaurantPage = lazy(() => import('./RestaurantPage').then(({ RestaurantPage: page }) => ({ default: page })))
const TablesPage = lazy(() => import('./TablesPage').then(({ TablesPage: page }) => ({ default: page })))

export function OwnerDashboardPage({ token, user, onSignOut }: { token: string; user: User; onSignOut: () => void }) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [publicUrl, setPublicUrl] = useState('')
  const [categories, setCategories] = useState<CategoriesResponse['categories']>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [items, setItems] = useState<MenuItem[]>([])
  const [stats, setStats] = useState<DashboardStats>({ categories: 0, subcategories: 0, items: 0, availableItems: 0 })
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [view, navigate] = useDashboardRoute('/dashboard', OWNER_DASHBOARD_VIEWS, 'overview')

  const fetchWorkspace = useCallback(async (signal?: AbortSignal) => {
    const [restaurantResult, categoryResult, itemResult, statsResult] = await Promise.all([
      retryNetworkRequest(() => apiGet<ApiRestaurantResponse>('/restaurant', token), signal),
      retryNetworkRequest(() => apiGet<CategoriesResponse>('/categories', token), signal),
      retryNetworkRequest(() => apiGet<ItemsResponse>('/items', token), signal),
      retryNetworkRequest(() => apiGet<DashboardStats>('/restaurant/dashboard', token), signal),
    ])
    return { restaurantResult, categoryResult, itemResult, statsResult }
  }, [token])

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const workspace = await fetchWorkspace(signal)
      if (signal?.aborted) return
      setError('')
      setRestaurant(workspace.restaurantResult.restaurant)
      setPublicUrl(workspace.restaurantResult.publicUrl)
      setCategories(workspace.categoryResult.categories)
      setSubcategories(workspace.categoryResult.subcategories)
      setItems(workspace.itemResult.items)
      setStats(workspace.statsResult)
    } catch (requestError) {
      if (signal?.aborted) return
      const message = requestError instanceof Error ? requestError.message : 'Could not load your workspace.'
      setError(message)
      if (message.includes('session has expired') || message.includes('Sign in') || message.includes('Account not found')) onSignOut()
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [fetchWorkspace, onSignOut])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const flash = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }

  const nav: { id: View; label: string; icon: IconName }[] = [
    { id: 'overview', label: 'Overview', icon: 'grid' },
    { id: 'menu', label: 'Menu items', icon: 'menu' },
    { id: 'categories', label: 'Categories', icon: 'layers' },
    { id: 'restaurant', label: 'Restaurant', icon: 'store' },
    { id: 'qr', label: 'QR code', icon: 'qr' },
    { id: 'tables', label: 'Tables & QR codes', icon: 'grid' },
  ]

  if (loading) return <div className="app-loading"><span className="spinner" /> Setting the table…</div>

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <a className="brand" href="/dashboard/overview" onClick={(event) => { event.preventDefault(); navigate('overview') }}><span className={`brand-mark ${restaurant?.logo ? 'restaurant-brand-mark' : ''}`}>{restaurant?.logo ? <img src={assetUrl(restaurant.logo)} alt="" /> : <Icon name="leaf" size={19} />}</span><span className="restaurant-brand-name">{restaurant?.name || 'Restaurant'}</span></a>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="side-nav">
          {nav.map((item) => <button key={item.id} className={`side-link ${view === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'menu' && items.length > 0 && <span className="nav-count">{items.length}</span>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><div className="help-spark">✳</div><b>A note for you</b><p>Your menu, your rules. Update it anytime — changes go live instantly.</p></div>
          <div className="account-row"><div className="avatar">{(user.name || 'R').slice(0, 1).toUpperCase()}</div><div className="account-info"><b>{user.name || 'Restaurant owner'}</b><span>{user.email}</span></div><button className="icon-button" aria-label="Sign out" title="Sign out" onClick={onSignOut}><Icon name="logout" size={16} /></button></div>
        </div>
      </aside>
      <section className="dashboard-main">
        <header className="topbar owner-topbar">
          <div className="breadcrumb">{restaurant?.logo && <img className="dashboard-topbar-logo" src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} />}Workspace <span>/</span> <b>{nav.find((item) => item.id === view)?.label}</b></div>
          <div className="topbar-actions">
            <span className="live-pill"><i /> Menu is live</span>
            <a className="button button-outline button-small topbar-menu-link" href={publicUrl} target="_blank" rel="noreferrer"><span className="topbar-menu-full">View your menu</span><span className="topbar-menu-short">View menu</span><Icon name="external" size={14} /></a>
          </div>
        </header>
        <div className="dashboard-content">
          {notice && <div className="toast"><Icon name="check" size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="close" size={14} /></button></div>}
          {error && <div className="banner-error" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
          <Suspense fallback={<div className="admin-loading"><span className="spinner" /> Loading section…</div>}>
            {view === 'overview' && restaurant && <OverviewPage restaurant={restaurant} publicUrl={publicUrl} stats={stats} items={items} categories={categories} onNavigate={navigate} />}
            {view === 'menu' && restaurant && <MenuPage token={token} restaurant={restaurant} categories={categories} subcategories={subcategories} items={items} refresh={load} flash={flash} />}
            {view === 'categories' && <CategoriesPage token={token} categories={categories} subcategories={subcategories} refresh={load} flash={flash} />}
            {view === 'restaurant' && restaurant && <RestaurantPage token={token} restaurant={restaurant} publicUrl={publicUrl} onSave={load} flash={flash} />}
            {view === 'qr' && restaurant && <QrPage token={token} restaurant={restaurant} publicUrl={publicUrl} />}
            {view === 'tables' && restaurant && <TablesPage token={token} restaurant={restaurant} publicUrl={publicUrl} refresh={load} flash={flash} />}
          </Suspense>
        </div>
      </section>
    </main>
  )
}
