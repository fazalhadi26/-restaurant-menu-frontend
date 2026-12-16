import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { api, assetUrl } from './api'
import { CURRENT_YEAR, MENU_LANGUAGES } from './dashboard/types'
import type { AdminStats, AdminView, ApiRestaurantResponse, Category, CategoriesResponse, DashboardStats, IconName, ItemsResponse, ManagedRestaurant, MenuItem, MenuLanguage, OrderMethod, Restaurant, Subcategory, User, View, Weekday } from './dashboard/types'
import { getPublicMenuCopy } from './dashboard/publicMenuCopy'
import { Icon, ItemPrice, MenuThumb, Modal } from './dashboard/ui'
import { formatPrice, getMenuItemPrice } from './dashboard/format'
import { CategoriesPage } from './pages/owner/CategoriesPage'
import { MenuPage } from './pages/owner/MenuPage'
import { OverviewPage } from './pages/owner/OverviewPage'
import { QrPage } from './pages/owner/QrPage'
import { RestaurantPage } from './pages/owner/RestaurantPage'
import { OwnersPage } from './pages/super-admin/OwnersPage'
import { RestaurantsPage } from './pages/super-admin/RestaurantsPage'
import { OverviewPage as SuperAdminOverviewPage } from './pages/super-admin/OverviewPage'
import './App.css'
const OWNER_DASHBOARD_VIEWS: readonly View[] = ['overview', 'menu', 'categories', 'restaurant', 'qr']
const SUPER_ADMIN_DASHBOARD_VIEWS: readonly AdminView[] = ['overview', 'restaurants', 'owners']
type AppliedCoupon = { couponCode: string; subtotal: number; discount: number; total: number }
type CartLine = { itemId: string; variantId: string; addonIds: string[]; quantity: number }
function getCartLineKey(itemId: string, variantId: string, addonIds: string[]) {
  return `${itemId}:${variantId}:${[...addonIds].sort().join(',')}`
}
function getConfiguredItemPrice(item: MenuItem, variantId: string, addonIds: string[]) {
  const variant = item.variants?.find((option) => option._id === variantId)
  const basePrice = variant?.price ?? (item.variants?.length
    ? Math.min(...item.variants.map((option) => option.price))
    : getMenuItemPrice(item))
  const addonsPrice = addonIds.reduce((total, addonId) => total + (item.addons?.find((option) => option._id === addonId)?.price || 0), 0)
  return basePrice + addonsPrice
}
const WEEKDAY_INDEX: Record<Weekday, number> = {
  monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5, sunday: 6,
}

function formatWeekday(day: Weekday, language: MenuLanguage) {
  const date = new Date(Date.UTC(2024, 0, 1 + WEEKDAY_INDEX[day]))
  return new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(date)
}
function useDashboardRoute<T extends string>(basePath: string, views: readonly T[], defaultView: T, enabled = true): [T, (view: T) => void] {
  const readView = useCallback(() => {
    const prefix = `${basePath}/`
    const pathname = window.location.pathname
    const viewPath = pathname.startsWith(prefix) ? pathname.slice(prefix.length).replace(/\/+$/, '') : ''
    return views.find((view) => view === viewPath) || defaultView
  }, [basePath, defaultView, views])
  const [view, setView] = useState(readView)

  useEffect(() => {
    if (!enabled) return
    const handlePopState = () => setView(readView())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [enabled, readView])

  useEffect(() => {
    if (!enabled) return
    const path = `${basePath}/${view}`
    if (window.location.pathname !== path) window.history.replaceState(window.history.state, '', path)
  }, [basePath, enabled, view])

  const navigate = useCallback((nextView: T) => {
    const path = `${basePath}/${nextView}`
    if (window.location.pathname !== path) window.history.pushState(window.history.state, '', path)
    setView(nextView)
  }, [basePath])

  return [view, navigate]
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('qr-menu-token') || '')
  const [user, setUser] = useState<User | null>(null)

  const signOut = useCallback(() => {
    localStorage.removeItem('qr-menu-token')
    window.history.replaceState(window.history.state, '', '/')
    setToken('')
    setUser(null)
  }, [])

  if (window.location.pathname.startsWith('/menu/')) {
    const slug = decodeURIComponent(window.location.pathname.split('/')[2] || '')
    return <PublicMenu key={slug} slug={slug} />
  }
  if (!token) {
    return <AuthScreen onAuthenticated={(newToken, newUser) => {
      localStorage.setItem('qr-menu-token', newToken)
      setToken(newToken)
      setUser(newUser)
    }} />
  }
  return <Dashboard token={token} user={user} setUser={setUser} onSignOut={signOut} />
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (token: string, user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup')
  const [form, setForm] = useState({ name: '', email: '', password: '', restaurantName: '', slug: '', whatsappNumber: '', address: '', currency: 'QAR' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value, ...(key === 'restaurantName' && !current.slug ? { slug: slugFromName(value) } : {}) }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api<{ token: string; user: User }>('/auth/' + mode, {
        method: 'POST',
        body: mode === 'signup' ? form : { email: form.email, password: form.password },
      })
      onAuthenticated(result.token, result.user)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to continue.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-image">
        <div className="auth-brand"><span className="brand-mark"><Icon name="leaf" size={20} /></span> thyme<span>.</span></div>
        <div className="auth-story">
          <span className="eyebrow light">YOUR MENU, REIMAGINED</span>
          <h1>A little more<br /><em>you</em> in every bite.</h1>
          <p>One scan to a better table experience. Build a menu that feels like your restaurant.</p>
          <div className="auth-note"><span className="mini-qr">▦</span><span>Scan. Discover. Enjoy.<small>A simple menu, made personal.</small></span></div>
        </div>
        <div className="auth-image-footer">Made for the places people love.</div>
      </div>
      <div className="auth-panel">
        <div className="mobile-brand"><span className="brand-mark"><Icon name="leaf" size={19} /></span> thyme<span>.</span></div>
        <div className="auth-form-wrap">
          <span className="eyebrow">WELCOME TO THYME</span>
          <h2>{mode === 'signup' ? 'Start your story' : 'Welcome back'}</h2>
          <p className="auth-subtitle">{mode === 'signup' ? 'Set up your space. Your first menu is just around the corner.' : 'Sign in to pick up right where you left off.'}</p>
          <form onSubmit={submit} className="auth-form">
            {mode === 'signup' && (
              <>
                <label>Your name<input autoComplete="name" required minLength={2} value={form.name} onChange={update('name')} placeholder="e.g. Alex Morgan" /></label>
                <label>Restaurant name<input required minLength={2} value={form.restaurantName} onChange={update('restaurantName')} placeholder="e.g. Olive & Oak" /></label>
                <div className="form-row">
                  <label>Menu URL<input required value={form.slug} onChange={update('slug')} placeholder="olive-and-oak" /></label>
                  <label>Currency<select value={form.currency} onChange={update('currency')}><option>QAR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option><option>SAR</option></select></label>
                </div>
                <label>WhatsApp number <span className="optional">optional</span><input value={form.whatsappNumber} onChange={update('whatsappNumber')} placeholder="+974 5555 5555" /></label>
              </>
            )}
            <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={update('email')} placeholder="you@restaurant.com" /></label>
            <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 8 : undefined} value={form.password} onChange={update('password')} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-dark button-wide" type="submit" disabled={busy}>{busy ? 'One moment…' : mode === 'signup' ? 'Create your account' : 'Sign in'} <Icon name="arrow" size={16} /></button>
          </form>
          <p className="auth-switch">{mode === 'signup' ? 'Already have a space?' : 'New to thyme?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'signup' ? 'login' : 'signup') }}>{mode === 'signup' ? 'Sign in' : 'Create an account'}</button></p>
          <p className="auth-legal">By continuing, you agree to keep your customers’ experience delicious.</p>
        </div>
      </div>
    </main>
  )
}

function Dashboard({ token, user, setUser, onSignOut }: { token: string; user: User | null; setUser: (user: User) => void; onSignOut: () => void }) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [publicUrl, setPublicUrl] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [items, setItems] = useState<MenuItem[]>([])
  const [stats, setStats] = useState<DashboardStats>({ categories: 0, subcategories: 0, items: 0, availableItems: 0 })
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [view, navigate] = useDashboardRoute('/dashboard', OWNER_DASHBOARD_VIEWS, 'overview', !loading && user?.role !== 'super_admin')

  const fetchWorkspace = useCallback(async () => {
    const me = await api<{ user: User }>('/auth/me', { token })
    if (me.user.role === 'super_admin') return { me, admin: true as const }
    const [restaurantResult, categoryResult, itemResult, statsResult] = await Promise.all([
      api<ApiRestaurantResponse>('/restaurant', { token }),
      api<CategoriesResponse>('/categories', { token }),
      api<ItemsResponse>('/items', { token }),
      api<DashboardStats>('/restaurant/dashboard', { token }),
    ])
    return { me, admin: false as const, restaurantResult, categoryResult, itemResult, statsResult }
  }, [token])

  const applyWorkspace = useCallback((workspace: Awaited<ReturnType<typeof fetchWorkspace>>) => {
    setError('')
    setUser(workspace.me.user)
    if (workspace.admin) return
    setRestaurant(workspace.restaurantResult.restaurant)
    setPublicUrl(workspace.restaurantResult.publicUrl)
    setCategories(workspace.categoryResult.categories)
    setSubcategories(workspace.categoryResult.subcategories)
    setItems(workspace.itemResult.items)
    setStats(workspace.statsResult)
  }, [setUser])

  const handleLoadError = useCallback((requestError: unknown) => {
    const message = requestError instanceof Error ? requestError.message : 'Could not load your workspace.'
    setError(message)
    if (message.includes('session has expired') || message.includes('Sign in') || message.includes('Account not found')) onSignOut()
  }, [onSignOut])

  const load = useCallback(async () => {
    try {
      applyWorkspace(await fetchWorkspace())
    } catch (requestError) {
      handleLoadError(requestError)
    } finally {
      setLoading(false)
    }
  }, [applyWorkspace, fetchWorkspace, handleLoadError])

  useEffect(() => {
    let active = true
    void fetchWorkspace()
      .then((result) => { if (active) applyWorkspace(result) })
      .catch((requestError: unknown) => { if (active) handleLoadError(requestError) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applyWorkspace, fetchWorkspace, handleLoadError])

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
  ]

  if (loading) return <div className="app-loading"><span className="spinner" /> Setting the table…</div>
  if (user?.role === 'super_admin') return <SuperAdminDashboard token={token} user={user} onSignOut={onSignOut} />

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
          <div className="account-row"><div className="avatar">{(user?.name || 'R').slice(0, 1).toUpperCase()}</div><div className="account-info"><b>{user?.name || 'Restaurant owner'}</b><span>{user?.email}</span></div><button className="icon-button" aria-label="Sign out" title="Sign out" onClick={onSignOut}><Icon name="logout" size={16} /></button></div>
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
          {view === 'overview' && restaurant && <OverviewPage restaurant={restaurant} publicUrl={publicUrl} stats={stats} items={items} categories={categories} onNavigate={navigate} />}
          {view === 'menu' && restaurant && <MenuPage token={token} restaurant={restaurant} categories={categories} subcategories={subcategories} items={items} refresh={load} flash={flash} />}
          {view === 'categories' && <CategoriesPage token={token} categories={categories} subcategories={subcategories} refresh={load} flash={flash} />}
          {view === 'restaurant' && restaurant && <RestaurantPage token={token} restaurant={restaurant} publicUrl={publicUrl} onSave={load} flash={flash} />}
          {view === 'qr' && restaurant && <QrPage token={token} restaurant={restaurant} publicUrl={publicUrl} />}
        </div>
      </section>
    </main>
  )
}

function SuperAdminDashboard({ token, user, onSignOut }: { token: string; user: User; onSignOut: () => void }) {
  const [view, navigate] = useDashboardRoute('/super-admin', SUPER_ADMIN_DASHBOARD_VIEWS, 'overview')
  const [restaurants, setRestaurants] = useState<ManagedRestaurant[]>([])
  const [stats, setStats] = useState<AdminStats>({ restaurants: 0, active: 0, paused: 0, owners: 0, menuItems: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ManagedRestaurant | null | false>(false)

  const fetchAdminData = useCallback(() => Promise.all([
    api<AdminStats>('/admin/dashboard', { token }),
    api<{ restaurants: ManagedRestaurant[] }>('/admin/restaurants', { token }),
  ]), [token])

  const applyAdminData = useCallback(([nextStats, restaurantResult]: Awaited<ReturnType<typeof fetchAdminData>>) => {
    setError('')
    setStats(nextStats)
    setRestaurants(restaurantResult.restaurants)
  }, [])

  useEffect(() => {
    let active = true
    void fetchAdminData()
      .then((result) => { if (active) applyAdminData(result) })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load the admin workspace.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applyAdminData, fetchAdminData])

  const refresh = async () => {
    try {
      applyAdminData(await fetchAdminData())
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not refresh the restaurant list.')
    }
  }
  const flash = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }

  const filteredRestaurants = restaurants.filter((restaurant) => {
    const query = search.trim().toLowerCase()
    return !query || [
      restaurant.name,
      restaurant.slug,
      restaurant.owner?.name || '',
      restaurant.owner?.email || '',
    ].some((value) => value.toLowerCase().includes(query))
  })
  const filteredOwners = filteredRestaurants.filter((restaurant) => restaurant.owner)

  const removeRestaurant = async (restaurant: ManagedRestaurant) => {
    const ownerEmail = restaurant.owner?.email || 'its owner'
    if (!window.confirm(`Permanently delete ${restaurant.name}, all its menu data, and the owner account (${ownerEmail})? This cannot be undone.`)) return
    try {
      await api(`/admin/restaurants/${restaurant._id}`, { method: 'DELETE', token })
      await refresh()
      flash(`${restaurant.name} and its owner account were deleted.`)
    } catch (requestError) {
      flash(requestError instanceof Error ? requestError.message : 'Could not delete this restaurant.')
    }
  }

  const toggleRestaurant = async (restaurant: ManagedRestaurant) => {
    const status = restaurant.status === 'active' ? 'paused' : 'active'
    try {
      await api(`/admin/restaurants/${restaurant._id}`, { method: 'PATCH', token, body: { status } })
      await refresh()
      flash(`${restaurant.name} is now ${status}.`)
    } catch (requestError) {
      flash(requestError instanceof Error ? requestError.message : 'Could not update restaurant status.')
    }
  }

  const nav = [
    { id: 'overview' as const, label: 'Overview', icon: 'grid' as const },
    { id: 'restaurants' as const, label: 'Restaurants', icon: 'store' as const },
    { id: 'owners' as const, label: 'Owners', icon: 'users' as const },
  ]

  return (
    <main className="dashboard-shell admin-shell">
      <aside className="sidebar">
        <a className="brand" href="/super-admin/overview" onClick={(event) => { event.preventDefault(); navigate('overview') }}><span className="brand-mark"><Icon name="leaf" size={19} /></span> thyme<span>.</span></a>
        <div className="sidebar-section-label">PLATFORM</div>
        <nav className="side-nav">
          {nav.map((item) => <button key={item.id} className={`side-link ${view === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'restaurants' && <span className="nav-count">{restaurants.length}</span>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><div className="help-spark">✳</div><b>Platform steward</b><p>Manage restaurant accounts and keep every menu running smoothly.</p></div>
          <div className="account-row"><div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div><div className="account-info"><b>{user.name}</b><span>Super admin</span></div><button className="icon-button" aria-label="Sign out" title="Sign out" onClick={onSignOut}><Icon name="logout" size={16} /></button></div>
        </div>
      </aside>
      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb">Platform <span>/</span> <b>{view === 'overview' ? 'Overview' : view === 'restaurants' ? 'Restaurants' : 'Owners'}</b></div>
          <div className="topbar-actions"><span className="admin-role-pill">SUPER ADMIN</span><button className="button button-outline button-small" onClick={onSignOut}><Icon name="logout" size={14} /> Sign out</button></div>
        </header>
        <div className="dashboard-content">
          {notice && <div className="toast"><Icon name="check" size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="close" size={14} /></button></div>}
          {error && <div className="banner-error" role="alert">{error}<button onClick={() => void refresh()}>Try again</button></div>}
          {loading ? <div className="admin-loading"><span className="spinner" /> Loading platform data…</div> : view === 'overview' ? <SuperAdminOverviewPage
            user={user}
            stats={stats}
            restaurants={restaurants}
            onAdd={() => setEditing(null)}
            onNavigate={() => navigate('restaurants')}
            onEdit={setEditing}
            onToggle={(restaurant) => void toggleRestaurant(restaurant)}
            onDelete={(restaurant) => void removeRestaurant(restaurant)}
          /> : view === 'restaurants' ? <RestaurantsPage
            restaurants={restaurants}
            filteredRestaurants={filteredRestaurants}
            search={search}
            setSearch={setSearch}
            onAdd={() => setEditing(null)}
            onEdit={setEditing}
            onToggle={(restaurant) => void toggleRestaurant(restaurant)}
            onDelete={(restaurant) => void removeRestaurant(restaurant)}
          /> : <OwnersPage
            restaurants={restaurants}
            filteredOwners={filteredOwners}
            search={search}
            setSearch={setSearch}
            onAdd={() => setEditing(null)}
            onEdit={setEditing}
            onDelete={(restaurant) => void removeRestaurant(restaurant)}
          />}
        </div>
      </section>
      {editing !== false && <AdminRestaurantModal token={token} restaurant={editing || undefined} intent={view === 'owners' ? 'owner' : 'restaurant'} onClose={() => setEditing(false)} onSaved={async (message) => { setEditing(false); await refresh(); flash(message) }} />}
    </main>
  )
}

function AdminRestaurantModal({ token, restaurant, intent = 'restaurant', onClose, onSaved }: { token: string; restaurant?: ManagedRestaurant; intent?: 'owner' | 'restaurant'; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
  const [form, setForm] = useState({
    ownerName: restaurant?.owner?.name || '',
    ownerEmail: restaurant?.owner?.email || '',
    ownerPassword: '',
    name: restaurant?.name || '',
    slug: restaurant?.slug || '',
    address: restaurant?.address || '',
    whatsappNumber: restaurant?.whatsappNumber || '',
    currency: restaurant?.currency || 'QAR',
    status: restaurant?.status || 'active',
    showUnavailable: restaurant?.menuSettings?.showUnavailable || false,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { ownerPassword, ...restaurantFields } = form
    const body = restaurant ? restaurantFields : { ...restaurantFields, ownerPassword }
    try {
      await api(restaurant ? `/admin/restaurants/${restaurant._id}` : '/admin/restaurants', {
        method: restaurant ? 'PATCH' : 'POST',
        token,
        body,
      })
      await onSaved(restaurant ? 'Restaurant details updated.' : 'Restaurant and owner account created.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save this restaurant.')
    } finally {
      setBusy(false)
    }
  }

  return <Modal title={restaurant ? intent === 'owner' ? 'Edit owner and restaurant' : 'Edit restaurant' : intent === 'owner' ? 'Add an owner' : 'Add a restaurant'} subtitle={restaurant ? 'Update the owner account and its restaurant details.' : 'Create the owner login together with their restaurant.'} onClose={onClose}>
    <form className="edit-form admin-restaurant-form" onSubmit={(event) => void submit(event)}>
      <div className="admin-form-section"><span className="eyebrow">OWNER ACCOUNT</span><div className="form-row"><label>Owner name<input required minLength={2} maxLength={80} value={form.ownerName} onChange={update('ownerName')} /></label><label>Owner email<input required type="email" value={form.ownerEmail} onChange={update('ownerEmail')} /></label></div>{!restaurant && <label>Temporary password <span className="optional">required only for a new owner account</span><input type="password" minLength={8} maxLength={128} autoComplete="new-password" value={form.ownerPassword} onChange={update('ownerPassword')} placeholder="At least 8 characters" /></label>}</div>
      <div className="admin-form-section"><span className="eyebrow">RESTAURANT PROFILE</span><label>Restaurant name<input required minLength={2} maxLength={100} value={form.name} onChange={update('name')} /></label><div className="form-row"><label>Public menu slug<input required value={form.slug} onChange={update('slug')} placeholder="olive-and-oak" /></label><label>Currency<select value={form.currency} onChange={update('currency')}><option>QAR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option><option>SAR</option><option>KWD</option></select></label></div><label>Address<textarea rows={2} maxLength={300} value={form.address} onChange={update('address')} placeholder="Street, neighborhood, city" /></label><label>WhatsApp number<input maxLength={24} value={form.whatsappNumber} onChange={update('whatsappNumber')} placeholder="+974 5555 5555" /></label>{restaurant && <div className="form-row"><label>Menu status<select value={form.status} onChange={update('status')}><option value="active">Active</option><option value="paused">Paused</option></select></label><label className="admin-checkbox-label"><input type="checkbox" checked={form.showUnavailable} onChange={update('showUnavailable')} /> Show unavailable items</label></div>}</div>
      {!restaurant && <p className="admin-modal-note">If this owner email already has an account without a restaurant, the restaurant will be linked to it. Otherwise, a new owner login will be created.</p>}
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : restaurant ? 'Save changes' : intent === 'owner' ? 'Create owner' : 'Create restaurant'}</button></div>
    </form>
  </Modal>
}

function PublicMenu({ slug }: { slug: string }) {
  const [data, setData] = useState<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] } | null>(null)
  const [error, setError] = useState('')
  const [selectedLanguage, setSelectedLanguage] = useState<MenuLanguage>('en')
  const [activeCategory, setActiveCategory] = useState('all')
  const [heroSlideIndex, setHeroSlideIndex] = useState(0)
  const [cart, setCart] = useState<Record<string, CartLine>>({})
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null)
  const [selectedQuantity, setSelectedQuantity] = useState(1)
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([])
  const [addedItemId, setAddedItemId] = useState('')
  const [addedMessage, setAddedMessage] = useState('')
  const [cartAnimationKey, setCartAnimationKey] = useState(0)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [note, setNote] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [selectedOrderMethod, setSelectedOrderMethod] = useState<OrderMethod>('dineIn')
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [couponError, setCouponError] = useState('')
  const [couponBusy, setCouponBusy] = useState(false)
  const [whatsappUrl, setWhatsappUrl] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const audioContext = useRef<AudioContext | null>(null)
  const addedFeedbackTimer = useRef<number | null>(null)
  const couponRequestId = useRef(0)

  useEffect(() => {
    api<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] }>(`/public/${encodeURIComponent(slug)}`)
      .then(setData)
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'This menu is not available.'))
  }, [slug])

  const heroImages = data?.restaurant.heroImages || []
  const supportedLanguages = data?.restaurant.menuSettings?.supportedLanguages || ['en']
  const language = supportedLanguages.includes(selectedLanguage) ? selectedLanguage : 'en'
  const copy = getPublicMenuCopy(language)
  const isRtl = language === 'ar' || language === 'ur' || language === 'fa'

  useEffect(() => {
    if (heroImages.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setHeroSlideIndex((current) => (current + 1) % heroImages.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [heroImages.length])

  useEffect(() => () => {
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    if (audioContext.current && audioContext.current.state !== 'closed') void audioContext.current.close()
  }, [])

  const visibleItems = useMemo(() => (data?.items || []).filter((item) => activeCategory === 'all' || item.categoryId === activeCategory), [data?.items, activeCategory])
  const cartLines = Object.values(cart)
  const cartItems = [...new Set(cartLines.map((line) => line.itemId))]
    .map((itemId) => data?.items.find((item) => item._id === itemId))
    .filter((item): item is MenuItem => Boolean(item))
  const cartQuantity = (itemId: string) => cartLines.filter((line) => line.itemId === itemId).reduce((sum, line) => sum + line.quantity, 0)
  const totalCount = cartLines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cartLines.reduce((sum, line) => {
    const item = data?.items.find((entry) => entry._id === line.itemId)
    return sum + (item ? getConfiguredItemPrice(item, line.variantId, line.addonIds) * line.quantity : 0)
  }, 0)
  const invalidateCoupon = () => {
    couponRequestId.current += 1
    setCouponBusy(false)
    setAppliedCoupon(null)
    setCouponError('')
  }
  const setQuantity = (lineKey: string, quantity: number) => {
    const currentQuantity = cart[lineKey]?.quantity || 0
    setCheckoutError('')
    setWhatsappUrl('')
    invalidateCoupon()
    setCart((current) => {
      const next = { ...current }
      if (quantity <= 0) delete next[lineKey]
      else if (next[lineKey]) next[lineKey] = { ...next[lineKey], quantity }
      return next
    })
    if (quantity !== currentQuantity) playCartSound(quantity > currentQuantity ? 'add' : 'remove')
  }
  const getCartAudioContext = () => {
    if (typeof window.AudioContext === 'undefined') return
    let context = audioContext.current
    try {
      if (!context || context.state === 'closed') {
        context = new window.AudioContext()
        audioContext.current = context
      }
    } catch (soundError) {
      console.warn('Could not initialize the cart sound.', soundError)
      return
    }
    return context
  }
  const prepareCartAudio = () => {
    const context = getCartAudioContext()
    if (context && context.state !== 'running') {
      void context.resume().catch((soundError: unknown) => {
        console.warn('Could not prepare the cart sound.', soundError)
      })
    }
  }
  const playCartSound = (action: 'add' | 'remove') => {
    const context = getCartAudioContext()
    if (!context) return

    const playTone = () => {
      const start = context.currentTime + 0.01
      const frequencies = action === 'add' ? [660, 880] : [520, 390]
      frequencies.forEach((frequency, index) => {
        const noteStart = start + index * 0.085
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, noteStart)
        gain.gain.setValueAtTime(0.0001, noteStart)
        gain.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.13)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(noteStart)
        oscillator.stop(noteStart + 0.14)
      })
    }

    if (context.state === 'running') {
      playTone()
      return
    }

    const resumePromise = context.resume()
    playTone()
    void resumePromise.catch((soundError: unknown) => {
      console.warn('Could not play the cart sound.', soundError)
    })
  }
  const updateCartItem = (item: MenuItem, variantId: string, addonIds: string[], quantity: number, mode: 'add' | 'set' = 'add') => {
    const lineKey = getCartLineKey(item._id, variantId, addonIds)
    const currentQuantity = cart[lineKey]?.quantity || 0
    const otherQuantity = cartQuantity(item._id) - currentQuantity
    const availableQuantity = Math.max(0, 99 - otherQuantity)
    const nextQuantity = mode === 'set' ? Math.min(quantity, availableQuantity) : Math.min(currentQuantity + quantity, availableQuantity)
    if (nextQuantity === currentQuantity) return
    setCheckoutError('')
    setWhatsappUrl('')
    invalidateCoupon()
    setCart((current) => ({
      ...current,
      [lineKey]: { itemId: item._id, variantId, addonIds: [...addonIds].sort(), quantity: nextQuantity },
    }))
    setCartAnimationKey((current) => current + 1)
    setAddedItemId(lineKey)
    setAddedMessage(mode === 'set' && currentQuantity > 0
      ? `${item.name} ${copy.quantityUpdated} ${quantity}`
      : `${quantity} ${quantity === 1 ? copy.addPortion : copy.addPortions} ${item.name} ${copy.added}`)
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    addedFeedbackTimer.current = window.setTimeout(() => {
      setAddedItemId('')
      setAddedMessage('')
      addedFeedbackTimer.current = null
    }, 1400)
    if (nextQuantity !== currentQuantity) playCartSound(nextQuantity > currentQuantity ? 'add' : 'remove')
  }
  const openItem = (item: MenuItem) => {
    const existing = cartLines.find((line) => line.itemId === item._id)
    setSelectedQuantity(existing?.quantity || 1)
    setSelectedVariantId(existing?.variantId || '')
    setSelectedAddonIds(existing?.addonIds || [])
    setSelectedItem(item)
  }

  if (error) return <div className="public-error"><span className="brand-mark"><Icon name="leaf" /></span><h1>{copy.notFound}</h1><p>{error}</p></div>
  if (!data) return <div className="public-loading" lang={language} dir={isRtl ? 'rtl' : 'ltr'}><span className="spinner" /> {copy.loading}</div>
  const { restaurant, categories } = data
  const orderSettings = restaurant.orderSettings ?? { dineIn: true, takeaway: false, delivery: false, deliveryCharge: 0 }
  const enabledOrderMethods = [
    { value: 'dineIn' as const, label: copy.dineIn, enabled: orderSettings.dineIn },
    { value: 'takeaway' as const, label: copy.takeaway, enabled: orderSettings.takeaway },
    { value: 'delivery' as const, label: copy.delivery, enabled: orderSettings.delivery },
  ].filter((method) => method.enabled)
  const activeOrderMethod = enabledOrderMethods.some(({ value }) => value === selectedOrderMethod)
    ? selectedOrderMethod
    : enabledOrderMethods[0]?.value || 'dineIn'
  const deliveryFee = activeOrderMethod === 'delivery' ? Number(orderSettings.deliveryCharge) || 0 : 0
  const total = Math.max(0, subtotal - (appliedCoupon?.discount || 0)) + deliveryFee
  const socialProfiles = [
    { platform: 'instagram' as const, label: 'Instagram', url: restaurant.socialLinks?.instagram },
    { platform: 'facebook' as const, label: 'Facebook', url: restaurant.socialLinks?.facebook },
    { platform: 'tiktok' as const, label: 'TikTok', url: restaurant.socialLinks?.tiktok },
  ].filter((profile) => profile.url)
  const contactPhone = restaurant.whatsappNumber.replace(/[^\d+]/g, '')
  const applyCoupon = async () => {
    const code = couponCode.trim()
    if (!code) {
      setCouponError('Enter a coupon code.')
      return
    }
    const requestId = ++couponRequestId.current
    setCouponBusy(true)
    setCouponError('')
    try {
      const result = await api<AppliedCoupon>(`/public/${encodeURIComponent(slug)}/coupon`, {
        method: 'POST',
        body: {
          couponCode: code,
          items: cartLines.map(({ itemId, variantId, addonIds, quantity }) => ({ itemId, variantId: variantId || undefined, addonIds, quantity })),
        },
      })
      if (requestId === couponRequestId.current) {
        setCouponCode(result.couponCode)
        setAppliedCoupon(result)
      }
    } catch (requestError) {
      if (requestId === couponRequestId.current) setCouponError(requestError instanceof Error ? requestError.message : 'Could not apply this coupon.')
    } finally {
      if (requestId === couponRequestId.current) setCouponBusy(false)
    }
  }
  const removeCoupon = () => {
    invalidateCoupon()
    setCouponCode('')
  }
  const placeOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')
    setWhatsappUrl('')
    const popup = window.open('about:blank', '_blank')
    if (popup) popup.opener = null
    setCheckoutBusy(true)
    try {
      const result = await api<{ whatsappUrl: string }>(`/public/${encodeURIComponent(slug)}/order-message`, {
        method: 'POST',
        body: {
          customerName,
          customerPhone,
          note,
          orderMethod: activeOrderMethod,
          deliveryAddress,
          couponCode: appliedCoupon?.couponCode || '',
          items: cartLines.map(({ itemId, variantId, addonIds, quantity }) => ({ itemId, variantId: variantId || undefined, addonIds, quantity })),
        },
      })
      setWhatsappUrl(result.whatsappUrl)
      if (popup) popup.location.href = result.whatsappUrl
      else setCheckoutError('Your browser blocked the new tab. Use the link below to continue.')
    } catch (requestError) {
      popup?.close()
      setCheckoutError(requestError instanceof Error ? requestError.message : 'Could not prepare your WhatsApp order.')
    } finally {
      setCheckoutBusy(false)
    }
  }

  return <main className="public-menu" lang={language} dir={isRtl ? 'rtl' : 'ltr'} onPointerDownCapture={prepareCartAudio} onKeyDownCapture={(event) => {
    if (event.key === 'Enter' || event.key === ' ') prepareCartAudio()
  }}>
    <header className="public-header"><a className="public-brand" href="#">{restaurant.logo ? <img className="public-header-logo" src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} /> : <span className="brand-mark"><Icon name="leaf" size={18} /></span>}<span className="public-brand-name">{restaurant.name}</span></a><span className="public-header-note">{copy.headerNote}</span><div className="public-header-actions">{supportedLanguages.length > 1 && <div className="public-language-select"><select aria-label={copy.language} value={language} onChange={(event) => { const selected = MENU_LANGUAGES.find(({ code }) => code === event.currentTarget.value); if (selected) setSelectedLanguage(selected.code) }}>{MENU_LANGUAGES.filter(({ code }) => supportedLanguages.includes(code)).map(({ code, name }) => <option key={code} value={code}>{name}</option>)}</select></div>}<button key={cartAnimationKey} className={`public-cart-button ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><Icon name="bag" size={17} /> {copy.order} <span>{totalCount}</span></button></div></header>
    {restaurant.announcement && <div className="public-announcement" role="status"><div className="public-announcement-track"><span dir="auto">{restaurant.announcement}</span><span aria-hidden="true" dir="auto">{restaurant.announcement}</span></div></div>}
    {heroImages.length > 0 && <section className="public-hero-carousel" role="region" aria-label={`${restaurant.name} featured photos`} aria-roledescription="carousel">
      {heroImages.map((image, index) => <div className={`public-hero-slide ${index === heroSlideIndex ? 'active' : ''}`} key={image} aria-hidden={index !== heroSlideIndex}>
        <img src={assetUrl(image)} alt={`${restaurant.name} featured photo ${index + 1}`} />
      </div>)}
      {heroImages.length > 1 && <>
        <button type="button" className="public-hero-arrow previous" aria-label={copy.previousPhoto} onClick={() => setHeroSlideIndex((current) => (current - 1 + heroImages.length) % heroImages.length)}>‹</button>
        <button type="button" className="public-hero-arrow next" aria-label={copy.nextPhoto} onClick={() => setHeroSlideIndex((current) => (current + 1) % heroImages.length)}>›</button>
        <div className="public-hero-dots" role="group" aria-label={copy.choosePhoto}>
          {heroImages.map((image, index) => <button type="button" key={image} className={index === heroSlideIndex ? 'active' : ''} aria-label={`${copy.showPhoto} ${index + 1}`} aria-pressed={index === heroSlideIndex} onClick={() => setHeroSlideIndex(index)} />)}
        </div>
      </>}
    </section>}
    <div className="public-menu-content">
      <div className="public-category-tabs"><button className={activeCategory === 'all' ? 'active' : ''} onClick={() => setActiveCategory('all')}>{copy.everything}</button>{categories.map((category) => <button key={category._id} className={activeCategory === category._id ? 'active' : ''} onClick={() => setActiveCategory(category._id)}>{category.name}</button>)}</div>
      {visibleItems.length === 0 ? <div className="public-empty"><Icon name="leaf" size={25} /><h3>{copy.emptyTitle}</h3><p>{copy.emptyText}</p></div> : <div className="public-items-grid">{visibleItems.map((item) => {
        return <article className={`public-item ${!item.isAvailable ? 'public-unavailable' : ''} ${item.discountedPrice != null ? 'public-item-discounted' : ''}`} key={item._id}>
          <button type="button" className="public-item-open" aria-label={`${item.name}${item.isAvailable ? '' : `, ${copy.unavailable}`}`} onClick={() => openItem(item)} />
          <div className="public-item-photo"><MenuThumb item={item} large /></div>
          <div className="public-item-copy"><h3>{item.name}</h3>{item.variants?.length ? <span className="public-item-price-display"><b>From {formatPrice(Math.min(...item.variants.map((variant) => variant.price)), restaurant.currency)}</b></span> : <ItemPrice item={item} currency={restaurant.currency} className="public-item-price-display" />}</div>
          {cartQuantity(item._id) > 0 && <div className="item-quantity"><span>{copy.inOrder}</span><div className="quantity-controls"><button type="button" onClick={() => { const line = cartLines.find((entry) => entry.itemId === item._id); if (line) setQuantity(getCartLineKey(line.itemId, line.variantId, line.addonIds), line.quantity - 1) }} aria-label={`${copy.removeOne} ${item.name}`}><Icon name="minus" size={14} /></button><b>{cartQuantity(item._id)}</b><button type="button" disabled={cartQuantity(item._id) >= 99} onClick={() => { const line = cartLines.find((entry) => entry.itemId === item._id); if (line) updateCartItem(item, line.variantId, line.addonIds, 1) }} aria-label={`${copy.addOne} ${item.name}`}><Icon name="plus" size={14} /></button></div></div>}
        </article>
      })}</div>}
    </div>
    <footer className="public-footer">
      <div className="public-footer-main">
        <section className="public-footer-about">
          <div className="public-footer-heading">{restaurant.logo ? <img src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} /> : <span className="brand-mark"><Icon name="leaf" size={19} /></span>}<h2>{restaurant.name}</h2></div>
          {restaurant.about && <p>{restaurant.about}</p>}
        </section>
        {(contactPhone || restaurant.address || socialProfiles.length > 0) && <section className="public-footer-contact">
          <h3>{copy.contact}</h3>
          {contactPhone && <a href={`tel:${contactPhone}`}><Icon name="phone" size={16} /><span>{restaurant.whatsappNumber}</span></a>}
          {restaurant.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.address)}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} /><span>{restaurant.address}</span></a>}
          {socialProfiles.length > 0 && <div className="public-social-links" aria-label={copy.social}>{socialProfiles.map((profile) => <a key={profile.platform} href={profile.url} target="_blank" rel="noreferrer" aria-label={profile.label} title={profile.label}><Icon name={profile.platform} size={17} /></a>)}</div>}
        </section>}
        {restaurant.openingHours && restaurant.openingHours.length > 0 && <section className="public-footer-hours">
          <h3><Icon name="clock" size={16} /> {copy.hours}</h3>
          <ul>{restaurant.openingHours.map((hours) => <li key={hours.day}><span>{formatWeekday(hours.day, language)}</span><b>{hours.isClosed ? copy.closed : `${hours.open} – ${hours.close}`}</b></li>)}</ul>
        </section>}
      </div>
      <div className="public-footer-bottom">© {CURRENT_YEAR} {restaurant.name}</div>
    </footer>
    {addedMessage && <div className="cart-added-toast" role="status" aria-live="polite"><Icon name="check" size={16} />{addedMessage}</div>}
    {selectedItem && <Modal title={selectedItem.name} subtitle="" className="public-item-dialog" showHeading={false} ariaLabel={selectedItem.name} onClose={() => setSelectedItem(null)}>
      <div className="public-item-modal">
        <div className="item-sheet-grabber" />
        <div className="public-item-modal-photo"><MenuThumb item={selectedItem} large /><button type="button" className="public-item-modal-close" onClick={() => setSelectedItem(null)} aria-label={copy.closeDetails}><Icon name="close" size={18} /></button></div>
        <div className="public-item-modal-content">
          <div className="public-item-modal-heading">
            <div><span className="eyebrow">{categories.find((category) => category._id === selectedItem.categoryId)?.name || copy.menuItem}</span><h2>{selectedItem.name}</h2></div>
            <span className="public-item-modal-price-display"><b>{selectedItem.variants?.length && !selectedVariantId ? 'From ' : ''}{formatPrice(getConfiguredItemPrice(selectedItem, selectedVariantId, selectedAddonIds), restaurant.currency)}</b></span>
          </div>
          <p>{selectedItem.description || copy.madeFresh}</p>
          {!!selectedItem.variants?.length && <fieldset className="public-item-options">
            <legend>Choose a variant <span className="optional">Required</span></legend>
            {selectedItem.variants.map((variant) => <label className="public-item-option" key={variant._id}>
              <input type="radio" name={`variant-${selectedItem._id}`} value={variant._id} checked={selectedVariantId === variant._id} onChange={() => setSelectedVariantId(variant._id)} />
              <span>{variant.name}</span><b>{formatPrice(variant.price, restaurant.currency)}</b>
            </label>)}
          </fieldset>}
          {!!selectedItem.addons?.length && <fieldset className="public-item-options">
            <legend>Add-ons <span className="optional">Optional · choose any</span></legend>
            {selectedItem.addons.map((addon) => <label className="public-item-option" key={addon._id}>
              <input type="checkbox" checked={selectedAddonIds.includes(addon._id)} onChange={(event) => setSelectedAddonIds((current) => event.target.checked ? [...current, addon._id] : current.filter((id) => id !== addon._id))} />
              <span>{addon.name}</span><b>+{formatPrice(addon.price, restaurant.currency)}</b>
            </label>)}
          </fieldset>}
          <div className="public-item-modal-quantity-row">
            <span>{copy.quantity}</span>
            <div className="public-item-modal-quantity" aria-label={copy.quantity}>
              <button type="button" disabled={selectedQuantity <= 1} onClick={() => setSelectedQuantity((quantity) => quantity - 1)} aria-label={`${copy.decrease} ${selectedItem.name}`}><Icon name="minus" size={18} /></button>
              <span aria-live="polite">{selectedQuantity}</span>
              <button type="button" disabled={selectedQuantity >= 99} onClick={() => setSelectedQuantity((quantity) => Math.min(99, quantity + 1))} aria-label={copy.increase}><Icon name="plus" size={18} /></button>
            </div>
          </div>
          <button key={cartAnimationKey} className={`button public-item-add ${addedItemId === getCartLineKey(selectedItem._id, selectedVariantId, selectedAddonIds) ? 'item-added' : ''}`} disabled={!selectedItem.isAvailable || (!!selectedItem.variants?.length && !selectedVariantId) || selectedQuantity > 99 - cartQuantity(selectedItem._id) + (cart[getCartLineKey(selectedItem._id, selectedVariantId, selectedAddonIds)]?.quantity || 0)} onClick={() => { updateCartItem(selectedItem, selectedVariantId, selectedAddonIds, selectedQuantity, 'set'); setSelectedItem(null) }}>
            {selectedItem.isAvailable ? `${copy.addToCart} - ${formatPrice(getConfiguredItemPrice(selectedItem, selectedVariantId, selectedAddonIds) * selectedQuantity, restaurant.currency)}` : copy.unavailableButton}
          </button>
        </div>
      </div>
    </Modal>}
    {totalCount > 0 && <button key={cartAnimationKey} className={`cart-float ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><span><Icon name="bag" size={19} /> {copy.order} <i>{totalCount}</i></span><b>{formatPrice(total, restaurant.currency)}</b><Icon name="arrow" size={17} /></button>}
    {cartOpen && (
      <div className="drawer-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setCartOpen(false) }}>
        <aside className="cart-drawer">
          <div className="drawer-heading">
            <div><span className="eyebrow">{copy.goodChoice}</span><h2>{copy.order}</h2></div>
            <button className="icon-button" onClick={() => setCartOpen(false)} aria-label={copy.closeOrder}><Icon name="close" /></button>
          </div>
          {cartItems.length === 0 ? (
            <div className="cart-empty"><Icon name="bag" size={30} /><p>{copy.orderBlank}</p></div>
          ) : (
            <>
              <div className="cart-lines">
                {cartLines.map((line) => {
                  const item = data.items.find((entry) => entry._id === line.itemId)
                  if (!item) return null
                  const lineKey = getCartLineKey(line.itemId, line.variantId, line.addonIds)
                  const optionNames = [item.variants?.find((option) => option._id === line.variantId)?.name, ...line.addonIds.map((id) => item.addons?.find((option) => option._id === id)?.name)].filter(Boolean)
                  return <div className="cart-line" key={lineKey}>
                    <MenuThumb item={item} />
                    <div className="cart-line-info">
                      <b>{item.name}</b>
                      {optionNames.length > 0 && <small>{optionNames.join(' · ')}</small>}
                      <span>{formatPrice(getConfiguredItemPrice(item, line.variantId, line.addonIds) * line.quantity, restaurant.currency)}</span>
                      <div className="quantity-controls">
                        <button type="button" onClick={() => setQuantity(lineKey, line.quantity - 1)} aria-label={`${line.quantity === 1 ? copy.removeOne : copy.decrease} ${item.name}`}><Icon name={line.quantity === 1 ? 'trash' : 'minus'} size={13} /></button>
                        <span>{line.quantity}</span>
                        <button type="button" disabled={cartQuantity(item._id) >= 99} onClick={() => setQuantity(lineKey, line.quantity + 1)} aria-label={copy.increase}><Icon name="plus" size={13} /></button>
                      </div>
                    </div>
                  </div>
                })}
              </div>
              <form className="cart-checkout-form" onSubmit={(event) => void placeOrder(event)}>
                <div className="order-method-field">
                  <span>{copy.orderMethod}</span>
                  <div className="order-method-options" role="group" aria-label={copy.orderMethod}>
                    {enabledOrderMethods.map(({ value, label }) => <button type="button" key={value} className={activeOrderMethod === value ? 'active' : ''} aria-pressed={activeOrderMethod === value} onClick={() => { setSelectedOrderMethod(value); setCheckoutError(''); setWhatsappUrl('') }}>{label}</button>)}
                  </div>
                </div>
                {activeOrderMethod === 'delivery' && <label className="note-field delivery-address-field">{copy.deliveryAddress}
                  <input required minLength={3} autoComplete="street-address" maxLength={300} value={deliveryAddress} onChange={(event) => { setDeliveryAddress(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.deliveryAddress} />
                </label>}
                {restaurant.hasActiveCoupons && <div className="coupon-entry">
                  <label className="note-field coupon-code-field">{copy.couponCode}
                    <div className="coupon-code-row">
                      <input value={couponCode} maxLength={32} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); invalidateCoupon() }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void applyCoupon() } }} placeholder={copy.couponPlaceholder} />
                      <button type="button" className="button button-outline coupon-apply-button" disabled={couponBusy || !couponCode.trim()} onClick={() => void applyCoupon()}>{couponBusy ? copy.applyingCoupon : copy.applyCoupon}</button>
                    </div>
                  </label>
                  {couponError && <div className="form-error" role="alert">{couponError}</div>}
                  {appliedCoupon && <div className="coupon-applied" role="status"><span>{copy.couponApplied}: <b>{appliedCoupon.couponCode}</b></span><button type="button" aria-label={copy.removeCoupon} title={copy.removeCoupon} onClick={removeCoupon}><Icon name="close" size={15} /></button></div>}
                </div>}
                {appliedCoupon || activeOrderMethod === 'delivery' ? <div className="order-price-summary">
                  <div><span>{copy.subtotal}</span><b>{formatPrice(subtotal, restaurant.currency)}</b></div>
                  {appliedCoupon && <div className="coupon-saving"><span>{copy.couponDiscount} ({appliedCoupon.couponCode})</span><b>−{formatPrice(appliedCoupon.discount, restaurant.currency)}</b></div>}
                  {activeOrderMethod === 'delivery' && <div><span>{copy.deliveryCharge}</span><b>{formatPrice(deliveryFee, restaurant.currency)}</b></div>}
                  <div className="cart-total"><span>{copy.total}</span><b>{formatPrice(total, restaurant.currency)}</b></div>
                </div> : <div className="cart-total"><span>{copy.total}</span><b>{formatPrice(total, restaurant.currency)}</b></div>}
                <label className="note-field">{copy.name}<input required autoComplete="name" maxLength={80} value={customerName} onChange={(event) => { setCustomerName(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.namePlaceholder} /></label>
                <label className="note-field">{copy.phone}<input required type="tel" autoComplete="tel" maxLength={24} value={customerPhone} onChange={(event) => { setCustomerPhone(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder="+974 5555 5555" /></label>
                <label className="note-field">{copy.kitchenNote} <span className="optional">{copy.optional}</span><textarea rows={2} maxLength={300} value={note} onChange={(event) => { setNote(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.notePlaceholder} /></label>
                <p className="whatsapp-note">{copy.whatsappNote}</p>
                {checkoutError && <div className="form-error" role="alert">{checkoutError}</div>}
                {whatsappUrl && <a className="whatsapp-fallback" href={whatsappUrl} target="_blank" rel="noreferrer">{copy.openWhatsapp}</a>}
                <button type="submit" className="button button-dark button-wide" disabled={checkoutBusy || !restaurant.whatsappNumber}>
                  {checkoutBusy ? copy.preparing : restaurant.whatsappNumber ? copy.continueWhatsapp : copy.noWhatsapp} <Icon name="phone" size={16} />
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    )}
  </main>
}

function slugFromName(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export default App
