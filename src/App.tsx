import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api, apiBlob, assetUrl } from './api'
import './App.css'

type User = { id: string; name: string; email: string; role: 'owner' | 'super_admin' }
type SocialLinks = { instagram: string; facebook: string; tiktok: string }
type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
type OpeningHour = { day: Weekday; isClosed: boolean; open: string; close: string }
type Restaurant = {
  _id: string
  name: string
  logo: string
  slug: string
  about?: string
  address: string
  whatsappNumber: string
  socialLinks?: SocialLinks
  openingHours?: OpeningHour[]
  currency: string
  status?: 'active' | 'paused'
  menuSettings: { showUnavailable: boolean }
}
type ManagedRestaurant = Restaurant & {
  owner: { _id: string; name: string; email: string } | null
  publicUrl: string
  createdAt: string
}
type AdminStats = { restaurants: number; active: number; paused: number; owners: number; menuItems: number }
type Category = { _id: string; name: string; isActive: boolean; sortOrder: number }
type Subcategory = { _id: string; categoryId: string; name: string; isActive: boolean }
type MenuItem = {
  _id: string
  name: string
  description: string
  price: number
  image: string
  isAvailable: boolean
  categoryId: string
  subcategoryId: string | null
}
type DashboardStats = { categories: number; subcategories: number; items: number; availableItems: number }
type View = 'overview' | 'menu' | 'categories' | 'restaurant' | 'qr'
type AdminView = 'overview' | 'restaurants' | 'owners'
type ApiRestaurantResponse = { restaurant: Restaurant; publicUrl: string }
type CategoriesResponse = { categories: Category[]; subcategories: Subcategory[] }
type ItemsResponse = { items: MenuItem[] }
type IconName = 'grid' | 'menu' | 'layers' | 'store' | 'users' | 'qr' | 'plus' | 'arrow' | 'search' | 'edit' | 'trash' | 'close' | 'check' | 'external' | 'camera' | 'leaf' | 'bag' | 'minus' | 'phone' | 'pin' | 'clock' | 'instagram' | 'facebook' | 'tiktok' | 'logout'
const WEEK_DAYS: { id: Weekday; label: string }[] = [
  { id: 'monday', label: 'Monday' },
  { id: 'tuesday', label: 'Tuesday' },
  { id: 'wednesday', label: 'Wednesday' },
  { id: 'thursday', label: 'Thursday' },
  { id: 'friday', label: 'Friday' },
  { id: 'saturday', label: 'Saturday' },
  { id: 'sunday', label: 'Sunday' },
]
const CURRENT_YEAR = new Date().getFullYear()
const OWNER_DASHBOARD_VIEWS: readonly View[] = ['overview', 'menu', 'categories', 'restaurant', 'qr']
const SUPER_ADMIN_DASHBOARD_VIEWS: readonly AdminView[] = ['overview', 'restaurants', 'owners']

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

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    store: <><path d="M3 10V21h18V10M2 10l2-7h16l2 7" /><path d="M2 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 4 0M9 21v-6h6v6" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v2M17 20h4M20 19v2" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20Z" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    external: <><path d="M14 3h7v7M10 14 21 3" /><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" /></>,
    camera: <><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /><circle cx="12" cy="13" r="3.5" /></>,
    leaf: <><path d="M20 4c-9 0-14 3.5-14 10a6 6 0 0 0 6 6c6.5 0 8-7 8-16Z" /><path d="M4 21c2-5 6-8 12-11" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    minus: <><path d="M5 12h14" /></>,
    phone: <><path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M11 18h2" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="18" cy="6" r="0.7" fill="currentColor" /></>,
    facebook: <><path d="M14 8h3V4h-3a5 5 0 0 0-5 5v3H6v4h3v5h4v-5h3l1-4h-4V9a1 1 0 0 1 1-1Z" /></>,
    tiktok: <><path d="M14 4v10.5a4.5 4.5 0 1 1-4-4.47" /><path d="M14 4c.5 3 2.5 4.5 5 4.8" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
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
    return <PublicMenu slug={decodeURIComponent(window.location.pathname.split('/')[2] || '')} />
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
        <header className="topbar">
          <div className="breadcrumb">{restaurant?.logo && <img className="dashboard-topbar-logo" src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} />}Workspace <span>/</span> <b>{nav.find((item) => item.id === view)?.label}</b></div>
          <div className="topbar-actions">
            <span className="live-pill"><i /> Menu is live</span>
            <a className="button button-outline button-small" href={publicUrl} target="_blank" rel="noreferrer">View your menu <Icon name="external" size={14} /></a>
          </div>
        </header>
        <div className="dashboard-content">
          {notice && <div className="toast"><Icon name="check" size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="close" size={14} /></button></div>}
          {error && <div className="banner-error" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
          {view === 'overview' && restaurant && <Overview restaurant={restaurant} publicUrl={publicUrl} stats={stats} items={items} categories={categories} onNavigate={navigate} />}
          {view === 'menu' && restaurant && <MenuManager token={token} restaurant={restaurant} categories={categories} subcategories={subcategories} items={items} refresh={load} flash={flash} />}
          {view === 'categories' && <CategoryManager token={token} categories={categories} subcategories={subcategories} refresh={load} flash={flash} />}
          {view === 'restaurant' && restaurant && <RestaurantSettings token={token} restaurant={restaurant} publicUrl={publicUrl} onSave={load} flash={flash} />}
          {view === 'qr' && restaurant && <QrPanel token={token} restaurant={restaurant} publicUrl={publicUrl} />}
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
          {loading ? <div className="admin-loading"><span className="spinner" /> Loading platform data…</div> : view === 'overview' ? (
            <div className="page-wrap">
              <div className="page-heading heading-with-action"><div><span className="eyebrow">PLATFORM CONTROL</span><h1>Good morning, {user.name.split(' ')[0]}</h1><p>A clear view of the restaurants growing with thyme.</p></div><button className="button button-dark" onClick={() => setEditing(null)}><Icon name="plus" /> Add a restaurant</button></div>
              <div className="stats-grid admin-stats">
                <StatCard label="Restaurants" value={stats.restaurants} detail="All restaurant accounts" icon="store" tint="sage" />
                <StatCard label="Active menus" value={stats.active} detail="Visible to customers" icon="qr" tint="peach" />
                <StatCard label="Paused" value={stats.paused} detail="Not currently public" icon="clock" tint="lavender" />
                <StatCard label="Menu items" value={stats.menuItems} detail={`Across ${stats.owners} owner accounts`} icon="menu" tint="sage" />
              </div>
              <section className="panel admin-overview-panel">
                <div className="section-title"><div><span className="eyebrow">THE RESTAURANT COMMUNITY</span><h3>Recently added</h3></div><button className="text-link" onClick={() => navigate('restaurants')}>Manage all <Icon name="arrow" size={15} /></button></div>
                <RestaurantTable restaurants={restaurants.slice(0, 5)} onEdit={setEditing} onToggle={(restaurant) => void toggleRestaurant(restaurant)} onDelete={(restaurant) => void removeRestaurant(restaurant)} />
                {restaurants.length === 0 && <EmptyState title="A fresh start" body="Create the first restaurant account to get your platform going." action="Add a restaurant" onClick={() => setEditing(null)} />}
              </section>
            </div>
          ) : view === 'restaurants' ? (
            <div className="page-wrap">
              <div className="page-heading heading-with-action"><div><span className="eyebrow">EVERY TABLE, ONE PLACE</span><h1>Restaurants</h1><p>Add, update, pause, or remove a restaurant and its owner account.</p></div><button className="button button-dark" onClick={() => setEditing(null)}><Icon name="plus" /> Add a restaurant</button></div>
              <section className="panel restaurants-panel">
                <div className="restaurants-toolbar"><div><b>{restaurants.length} {restaurants.length === 1 ? 'restaurant' : 'restaurants'}</b><span> across your platform</span></div><label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search restaurants or owners…" /></label></div>
                <RestaurantTable restaurants={filteredRestaurants} onEdit={setEditing} onToggle={(restaurant) => void toggleRestaurant(restaurant)} onDelete={(restaurant) => void removeRestaurant(restaurant)} />
                {filteredRestaurants.length === 0 && <EmptyState title={restaurants.length ? 'No matches just yet' : 'No restaurants yet'} body={restaurants.length ? 'Try another name, email, or menu URL.' : 'Add a restaurant and its owner account to get started.'} action={restaurants.length ? undefined : 'Add a restaurant'} onClick={() => setEditing(null)} />}
              </section>
            </div>
          ) : (
            <div className="page-wrap">
              <div className="page-heading heading-with-action"><div><span className="eyebrow">THE PEOPLE BEHIND THE MENUS</span><h1>Restaurant owners</h1><p>Manage owner accounts alongside their restaurant access.</p></div><button className="button button-dark" onClick={() => setEditing(null)}><Icon name="plus" /> Add an owner</button></div>
              <section className="panel restaurants-panel">
                <div className="restaurants-toolbar"><div><b>{restaurants.filter((restaurant) => restaurant.owner).length} {restaurants.filter((restaurant) => restaurant.owner).length === 1 ? 'owner' : 'owners'}</b><span> with restaurant accounts</span></div><label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search owners or restaurants…" /></label></div>
                <OwnerTable owners={filteredOwners} onEdit={setEditing} onDelete={(restaurant) => void removeRestaurant(restaurant)} />
                {filteredOwners.length === 0 && <EmptyState title={restaurants.length ? 'No owners match' : 'No owners yet'} body={restaurants.length ? 'Try another owner name, email, or restaurant.' : 'Add an owner together with their restaurant to get started.'} action={restaurants.length ? undefined : 'Add an owner'} onClick={() => setEditing(null)} />}
              </section>
            </div>
          )}
        </div>
      </section>
      {editing !== false && <AdminRestaurantModal token={token} restaurant={editing || undefined} intent={view === 'owners' ? 'owner' : 'restaurant'} onClose={() => setEditing(false)} onSaved={async (message) => { setEditing(false); await refresh(); flash(message) }} />}
    </main>
  )
}

function RestaurantTable({ restaurants, onEdit, onToggle, onDelete }: { restaurants: ManagedRestaurant[]; onEdit: (restaurant: ManagedRestaurant) => void; onToggle: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  if (!restaurants.length) return null
  return <div className="restaurant-table-wrap"><table className="restaurant-table"><thead><tr><th>RESTAURANT</th><th>OWNER</th><th>MENU URL</th><th>STATUS</th><th>ADDED</th><th aria-label="Actions" /></tr></thead><tbody>{restaurants.map((restaurant) => <tr key={restaurant._id}>
    <td><div className="managed-restaurant"><span className="restaurant-monogram">{restaurant.name.slice(0, 1).toUpperCase()}</span><span><b>{restaurant.name}</b><small>{restaurant.address || 'No address added'}</small></span></div></td>
    <td><span className="owner-cell">{restaurant.owner?.name || 'Owner unavailable'}<small>{restaurant.owner?.email || ''}</small></span></td>
    <td><a className="menu-url-link" href={restaurant.publicUrl} target="_blank" rel="noreferrer">{restaurant.slug}<Icon name="external" size={12} /></a></td>
    <td><span className={`admin-status ${restaurant.status === 'active' ? 'active' : 'paused'}`}><i />{restaurant.status}</span></td>
    <td className="date-cell">{restaurant.createdAt?.slice(0, 10) || '—'}</td>
    <td><div className="table-actions"><button className="icon-button" title="Edit restaurant and owner" aria-label={`Edit ${restaurant.name}`} onClick={() => onEdit(restaurant)}><Icon name="edit" size={15} /></button><button className="icon-button" title={restaurant.status === 'active' ? 'Pause restaurant' : 'Activate restaurant'} aria-label={`${restaurant.status === 'active' ? 'Pause' : 'Activate'} ${restaurant.name}`} onClick={() => onToggle(restaurant)}><Icon name={restaurant.status === 'active' ? 'clock' : 'check'} size={15} /></button><button className="icon-button danger-hover" title="Delete restaurant and owner" aria-label={`Delete ${restaurant.name}`} onClick={() => onDelete(restaurant)}><Icon name="trash" size={15} /></button></div></td>
  </tr>)}</tbody></table></div>
}

function OwnerTable({ owners, onEdit, onDelete }: { owners: ManagedRestaurant[]; onEdit: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  if (!owners.length) return null
  return <div className="restaurant-table-wrap"><table className="restaurant-table owner-table"><thead><tr><th>OWNER</th><th>RESTAURANT</th><th>MENU STATUS</th><th>ACCOUNT</th><th aria-label="Actions" /></tr></thead><tbody>{owners.map((restaurant) => <tr key={restaurant.owner?._id || restaurant._id}>
    <td><div className="owner-profile"><span className="avatar">{restaurant.owner?.name.slice(0, 1).toUpperCase() || 'O'}</span><span><b>{restaurant.owner?.name || 'Owner unavailable'}</b><small>{restaurant.owner?.email || ''}</small></span></div></td>
    <td><span className="owner-cell">{restaurant.name}<small>{restaurant.slug}</small></span></td>
    <td><span className={`admin-status ${restaurant.status === 'active' ? 'active' : 'paused'}`}><i />{restaurant.status}</span></td>
    <td className="date-cell">{restaurant.createdAt?.slice(0, 10) || '—'}</td>
    <td><div className="table-actions"><button className="icon-button" title="Edit owner and restaurant" aria-label={`Edit ${restaurant.owner?.name || 'owner'}`} onClick={() => onEdit(restaurant)}><Icon name="edit" size={15} /></button><button className="icon-button danger-hover" title="Delete owner and restaurant" aria-label={`Delete ${restaurant.owner?.name || 'owner'}`} onClick={() => onDelete(restaurant)}><Icon name="trash" size={15} /></button></div></td>
  </tr>)}</tbody></table></div>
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

function Overview({ restaurant, publicUrl, stats, items, categories, onNavigate }: { restaurant: Restaurant; publicUrl: string; stats: DashboardStats; items: MenuItem[]; categories: Category[]; onNavigate: (view: View) => void }) {
  return (
    <div className="page-wrap">
      <div className="page-heading heading-with-action">
        <div><span className="eyebrow">YOUR LITTLE CORNER OF THE INTERNET</span><h1>Good morning, {restaurant.name.split(' ')[0]} <span className="wave">✳</span></h1><p>Here’s how your menu is looking today.</p></div>
        <button className="button button-dark" onClick={() => onNavigate('menu')}><Icon name="plus" /> Add a menu item</button>
      </div>
      <div className="stats-grid">
        <StatCard label="Menu items" value={stats.items} detail={`${stats.availableItems} currently available`} icon="menu" tint="peach" />
        <StatCard label="Categories" value={stats.categories} detail={`${stats.subcategories} subcategories`} icon="layers" tint="sage" />
        <StatCard label="Available dishes" value={stats.availableItems} detail={`${stats.items - stats.availableItems} currently unavailable`} icon="check" tint="lavender" />
        <StatCard label="Public menu" value="Live" detail="Ready for your guests" icon="external" tint="sage" />
      </div>
      <div className="overview-grid">
        <section className="panel welcome-panel">
          <div className="welcome-copy"><span className="eyebrow">A MENU MADE FOR YOU</span><h2>Small details.<br />A big difference.</h2><p>Your menu is ready to share. Add a few dishes and let guests find their new favorite.</p><button className="text-link" onClick={() => onNavigate('menu')}>Build your menu <Icon name="arrow" size={15} /></button></div>
          <div className="welcome-art" aria-hidden="true"><div className="plate plate-one"><div className="plate-food">✿</div></div><div className="plate plate-two">˚<span>✿</span></div><div className="art-sprig">⌁</div></div>
        </section>
        <section className="panel menu-link-panel">
          <div className="panel-header"><div><span className="eyebrow">YOUR PUBLIC MENU</span><h3>One link, every guest</h3></div><span className="status-dot"><i /></span></div>
          <p>Keep this link handy — it’s where your QR code takes your guests.</p>
          <div className="copy-link"><span>{publicUrl.replace(/^https?:\/\//, '')}</span><button aria-label="Copy menu URL" onClick={() => void navigator.clipboard.writeText(publicUrl)}>Copy</button></div>
          <button className="button button-outline button-small" onClick={() => onNavigate('qr')}><Icon name="qr" size={15} /> Get your QR code</button>
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="section-title"><div><span className="eyebrow">FRESH FROM THE KITCHEN</span><h3>Your menu items</h3></div><button className="text-link" onClick={() => onNavigate('menu')}>See all <Icon name="arrow" size={15} /></button></div>
        {items.length === 0 ? <EmptyState title="Your menu is waiting" body="Add your first dish and make your digital menu feel like home." action="Add a menu item" onClick={() => onNavigate('menu')} /> : <div className="recent-items">{items.slice(0, 4).map((item) => <div className="recent-item" key={item._id}><MenuThumb item={item} /><span className="recent-copy"><b>{item.name}</b><small>{categories.find((category) => category._id === item.categoryId)?.name || 'Uncategorized'}</small></span><b className="price">{formatPrice(item.price, restaurant.currency)}</b><span className={`availability ${item.isAvailable ? 'available' : 'unavailable'}`}>{item.isAvailable ? 'Available' : 'Sold out'}</span></div>)}</div>}
      </section>
      <div className="dashboard-footer"><div className="dashboard-footer-brand">{restaurant.logo && <img className="dashboard-footer-logo" src={assetUrl(restaurant.logo)} alt="" />}<span>Made with care.</span></div><span>© {CURRENT_YEAR} {restaurant.name}</span></div>
    </div>
  )
}

function StatCard({ label, value, detail, icon, tint }: { label: string; value: string | number; detail: string; icon: IconName; tint: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tint}`}><Icon name={icon} /></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div><div className={`stat-decoration ${tint}`} /></div>
}

function MenuManager({ token, restaurant, categories, subcategories, items, refresh, flash }: { token: string; restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[]; refresh: () => Promise<void>; flash: (message: string) => void }) {
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<MenuItem | null | false>(false)
  const filteredItems = items.filter((item) => (categoryFilter === 'all' || item.categoryId === categoryFilter) && item.name.toLowerCase().includes(search.toLowerCase()))

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await api(`/items/${item._id}`, { method: 'PATCH', token, body: { isAvailable: !item.isAvailable } })
      await refresh()
      flash(`${item.name} marked ${item.isAvailable ? 'sold out' : 'available'}.`)
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Could not update item.')
    }
  }

  const deleteItem = async (item: MenuItem) => {
    if (!window.confirm(`Remove ${item.name} from your menu?`)) return
    try {
      await api(`/items/${item._id}`, { method: 'DELETE', token })
      await refresh()
      flash('Menu item removed.')
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Could not delete item.')
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-heading heading-with-action">
        <div><span className="eyebrow">THE GOOD STUFF</span><h1>Your menu</h1><p>A little something for everyone.</p></div>
        <button className="button button-dark" onClick={() => setEditing(null)}><Icon name="plus" /> Add a menu item</button>
      </div>
      <section className="menu-toolbar">
        <div className="filter-tabs"><button className={categoryFilter === 'all' ? 'selected' : ''} onClick={() => setCategoryFilter('all')}>All items <span>{items.length}</span></button>{categories.map((category) => <button key={category._id} className={categoryFilter === category._id ? 'selected' : ''} onClick={() => setCategoryFilter(category._id)}>{category.name}</button>)}</div>
        <label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a dish…" /></label>
      </section>
      {filteredItems.length === 0 ? <section className="panel"><EmptyState title={items.length ? 'No dishes found' : 'Let’s add your first dish'} body={items.length ? 'Try another search or category.' : 'A favorite is waiting to be added to your menu.'} action={items.length ? undefined : 'Add a menu item'} onClick={() => setEditing(null)} /></section> : (
        <div className="menu-grid">{filteredItems.map((item) => <article className={`menu-card ${!item.isAvailable ? 'item-sold-out' : ''}`} key={item._id}>
          <div className="menu-card-photo"><MenuThumb item={item} large /><span className={`availability ${item.isAvailable ? 'available' : 'unavailable'}`}>{item.isAvailable ? 'Available' : 'Sold out'}</span><div className="menu-card-actions"><button title="Edit item" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}><Icon name="edit" size={16} /></button><button title="Delete item" aria-label={`Delete ${item.name}`} onClick={() => void deleteItem(item)}><Icon name="trash" size={16} /></button></div></div>
          <div className="menu-card-body"><div className="menu-card-meta">{categories.find((category) => category._id === item.categoryId)?.name || 'Uncategorized'}{item.subcategoryId && ` · ${subcategories.find((subcategory) => subcategory._id === item.subcategoryId)?.name || ''}`}</div><div className="menu-card-title"><h3>{item.name}</h3><b>{formatPrice(item.price, restaurant.currency)}</b></div><p>{item.description || 'A little deliciousness, made fresh.'}</p><button className={`availability-toggle ${item.isAvailable ? 'on' : ''}`} onClick={() => void toggleAvailability(item)}><span />{item.isAvailable ? 'On the menu' : 'Temporarily unavailable'}</button></div>
        </article>)}</div>
      )}
      {editing !== false && <ItemModal token={token} categories={categories} subcategories={subcategories} item={editing || undefined} onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await refresh(); flash(editing ? 'Menu item updated.' : 'New dish added to your menu.') }} />}
    </div>
  )
}

function ItemModal({ token, categories, subcategories, item, onClose, onSaved }: { token: string; categories: Category[]; subcategories: Subcategory[]; item?: MenuItem; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(item?.name || '')
  const [description, setDescription] = useState(item?.description || '')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [categoryId, setCategoryId] = useState(item?.categoryId || categories[0]?._id || '')
  const [subcategoryId, setSubcategoryId] = useState(item?.subcategoryId || '')
  const [image, setImage] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const options = subcategories.filter((subcategory) => subcategory.categoryId === categoryId && subcategory.isActive)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = new FormData()
    body.set('name', name)
    body.set('description', description)
    body.set('price', price)
    body.set('categoryId', categoryId)
    body.set('subcategoryId', subcategoryId)
    if (image) body.set('image', image)
    try {
      await api(item ? `/items/${item._id}` : '/items', { method: item ? 'PATCH' : 'POST', token, body })
      await onSaved()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save this item.')
    } finally {
      setBusy(false)
    }
  }

  return <Modal title={item ? 'A little edit' : 'Add something delicious'} subtitle="Give this dish a place on your menu." onClose={onClose}>
    {categories.length === 0 ? <div className="modal-empty"><p>Create a category before adding your first menu item.</p><button className="button button-dark" onClick={onClose}>Got it</button></div> : <form className="edit-form" onSubmit={(event) => void submit(event)}>
      <label>Dish name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sunday roast chicken" /></label>
      <label>Description <span className="optional">optional</span><textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A few words that make it irresistible…" /></label>
      <div className="form-row"><label>Price<input required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></label><label>Category<select required value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setSubcategoryId('') }}>{categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label></div>
      {options.length > 0 && <label>Subcategory <span className="optional">optional</span><select value={subcategoryId} onChange={(event) => setSubcategoryId(event.target.value)}><option value="">No subcategory</option>{options.map((subcategory) => <option key={subcategory._id} value={subcategory._id}>{subcategory.name}</option>)}</select></label>}
      <label className="upload-field"><span>Dish photo <small>JPG, PNG or WebP · up to 5 MB</small></span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /><span className="upload-button"><Icon name="camera" size={16} />{image?.name || 'Choose a photo'}</span></label>
      {error && <div className="form-error">{error}</div>}
      <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add to menu'}</button></div>
    </form>}
  </Modal>
}

function CategoryManager({ token, categories, subcategories, refresh, flash }: { token: string; categories: Category[]; subcategories: Subcategory[]; refresh: () => Promise<void>; flash: (message: string) => void }) {
  const [name, setName] = useState('')
  const [subName, setSubName] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(categories[0]?._id || '')
  const [error, setError] = useState('')

  const createCategory = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await api('/categories', { method: 'POST', token, body: { name } })
      setName('')
      await refresh()
      flash('Category created.')
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not create category.') }
  }
  const createSubcategory = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await api(`/categories/${selectedCategory}/subcategories`, { method: 'POST', token, body: { name: subName } })
      setSubName('')
      await refresh()
      flash('Subcategory created.')
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not create subcategory.') }
  }
  const toggleCategory = async (category: Category) => {
    try {
      await api(`/categories/${category._id}`, { method: 'PATCH', token, body: { isActive: !category.isActive } })
      await refresh()
      flash(`${category.name} ${category.isActive ? 'hidden' : 'visible'} on your menu.`)
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not update category.') }
  }
  const removeCategory = async (category: Category) => {
    if (!window.confirm(`Delete “${category.name}” and all its menu items?`)) return
    try {
      await api(`/categories/${category._id}`, { method: 'DELETE', token })
      if (selectedCategory === category._id) setSelectedCategory(categories.find((entry) => entry._id !== category._id)?._id || '')
      await refresh()
      flash('Category and its items deleted.')
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not delete category.') }
  }
  const renameCategory = async (category: Category) => {
    const name = window.prompt('Category name', category.name)?.trim()
    if (!name || name === category.name) return
    try {
      await api(`/categories/${category._id}`, { method: 'PATCH', token, body: { name } })
      await refresh()
      flash('Category renamed.')
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not rename category.') }
  }
  const removeSubcategory = async (subcategory: Subcategory) => {
    try {
      await api(`/categories/subcategories/${subcategory._id}`, { method: 'DELETE', token })
      await refresh()
      flash('Subcategory removed.')
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not remove subcategory.') }
  }
  const toggleSubcategory = async (subcategory: Subcategory) => {
    try {
      await api(`/categories/subcategories/${subcategory._id}`, { method: 'PATCH', token, body: { isActive: !subcategory.isActive } })
      await refresh()
      flash('Subcategory updated.')
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not update subcategory.') }
  }
  const renameSubcategory = async (subcategory: Subcategory) => {
    const name = window.prompt('Subcategory name', subcategory.name)?.trim()
    if (!name || name === subcategory.name) return
    try {
      await api(`/categories/subcategories/${subcategory._id}`, { method: 'PATCH', token, body: { name } })
      await refresh()
      flash('Subcategory renamed.')
    } catch (requestError) { flash(requestError instanceof Error ? requestError.message : 'Could not rename subcategory.') }
  }

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">A PLACE FOR EVERY DISH</span><h1>Categories</h1><p>Group your menu into little chapters.</p></div>
    <div className="category-layout">
      <div className="panel category-list-panel"><div className="panel-header"><div><h3>Your categories</h3><p className="muted">{categories.length} {categories.length === 1 ? 'category' : 'categories'}</p></div></div>
        {categories.length === 0 ? <EmptyState title="A blank page" body="Start with a category — breakfast, something sweet, or your house favorites." /> : <div className="category-list">{categories.map((category, index) => {
          const children = subcategories.filter((subcategory) => subcategory.categoryId === category._id)
          return <div className="category-row-wrap" key={category._id}><div className="category-row"><span className={`category-number category-color-${index % 4}`}>{String(index + 1).padStart(2, '0')}</span><span className="category-name"><b>{category.name}</b><small>{children.length} subcategories</small></span><span className={`availability ${category.isActive ? 'available' : 'unavailable'}`}>{category.isActive ? 'Visible' : 'Hidden'}</span><button className="icon-button" title="Rename category" onClick={() => void renameCategory(category)}><Icon name="edit" size={15} /></button><button className="icon-button" title={category.isActive ? 'Hide category' : 'Show category'} onClick={() => void toggleCategory(category)}><Icon name={category.isActive ? 'check' : 'close'} size={16} /></button><button className="icon-button danger-hover" title="Delete category" onClick={() => void removeCategory(category)}><Icon name="trash" size={16} /></button></div>{children.length > 0 && <div className="subcategory-list">{children.map((subcategory) => <div key={subcategory._id}><span>↳ {subcategory.name}</span><span className={!subcategory.isActive ? 'subcategory-hidden' : ''}>{subcategory.isActive ? 'Visible' : 'Hidden'}</span><button className="icon-button" aria-label={`Rename ${subcategory.name}`} onClick={() => void renameSubcategory(subcategory)}><Icon name="edit" size={14} /></button><button className="icon-button" aria-label={`Toggle ${subcategory.name}`} onClick={() => void toggleSubcategory(subcategory)}><Icon name={subcategory.isActive ? 'check' : 'close'} size={14} /></button><button className="icon-button danger-hover" aria-label={`Delete ${subcategory.name}`} onClick={() => void removeSubcategory(subcategory)}><Icon name="trash" size={14} /></button></div>)}</div>}</div>
        })}</div>}
      </div>
      <div className="category-forms">
        <form className="panel small-form" onSubmit={(event) => void createCategory(event)}><span className="eyebrow">MAKE A NEW CHAPTER</span><h3>New category</h3><p>Think “small plates” or “the sweet things”.</p><label>Category name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. From the garden" /></label><button className="button button-dark button-wide"><Icon name="plus" size={16} /> Add category</button></form>
        <form className="panel small-form" onSubmit={(event) => void createSubcategory(event)}><span className="eyebrow">THE LITTLE DETAILS</span><h3>Add a subcategory</h3><p>Make it easier to find the perfect bite.</p><label>Under category<select required value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label><label>Subcategory name<input required maxLength={80} value={subName} onChange={(event) => setSubName(event.target.value)} placeholder="e.g. House-made pasta" /></label><button className="button button-outline button-wide" disabled={!categories.length}><Icon name="plus" size={16} /> Add subcategory</button></form>
        {error && <div className="form-error">{error}</div>}
      </div>
    </div>
  </div>
}

function RestaurantSettings({ token, restaurant, publicUrl, onSave, flash }: { token: string; restaurant: Restaurant; publicUrl: string; onSave: () => Promise<void>; flash: (message: string) => void }) {
  const [form, setForm] = useState({
    name: restaurant.name,
    slug: restaurant.slug,
    about: restaurant.about || '',
    address: restaurant.address,
    whatsappNumber: restaurant.whatsappNumber,
    currency: restaurant.currency,
    showUnavailable: restaurant.menuSettings?.showUnavailable || false,
    socialLinks: {
      instagram: restaurant.socialLinks?.instagram || '',
      facebook: restaurant.socialLinks?.facebook || '',
      tiktok: restaurant.socialLinks?.tiktok || '',
    },
  })
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(() => WEEK_DAYS.map(({ id }) => (
    restaurant.openingHours?.find((hours) => hours.day === id) || { day: id, isClosed: true, open: '09:00', close: '17:00' }
  )))
  const [hoursEnabled, setHoursEnabled] = useState(Boolean(restaurant.openingHours?.length))
  const [logo, setLogo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value }))
  }
  const updateSocialLink = (platform: keyof SocialLinks) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [platform]: event.target.value } }))
  }
  const updateOpeningHour = (day: Weekday, update: Partial<OpeningHour>) => {
    setOpeningHours((current) => current.map((hours) => hours.day === day ? { ...hours, ...update } : hours))
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/restaurant', {
        method: 'PUT',
        token,
        body: { ...form, openingHours: hoursEnabled ? openingHours : [] },
      })
      if (logo) {
        const body = new FormData()
        body.set('image', logo)
        await api('/restaurant/logo', { method: 'POST', token, body })
      }
      await onSave()
      flash('Restaurant profile saved.')
      setLogo(null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your profile.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">THE PLACE BEHIND THE MENU</span><h1>Your restaurant</h1><p>Give guests a warm welcome before they even arrive.</p></div>
    <form className="settings-layout" onSubmit={(event) => void submit(event)}>
      <div className="settings-main">
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon"><Icon name="store" /></span><div><h3>The essentials</h3><p>Your name, your place, your way.</p></div></div>
          <div className="settings-fields"><label>Restaurant name<input required maxLength={100} value={form.name} onChange={update('name')} /></label><label>About your restaurant<textarea rows={3} maxLength={600} value={form.about} onChange={update('about')} placeholder="Tell guests what makes your restaurant special." /></label><label>Address / location<textarea rows={2} maxLength={300} value={form.address} onChange={update('address')} placeholder="Street, neighborhood, city" /></label><div className="form-row"><label>WhatsApp / contact number<input value={form.whatsappNumber} onChange={update('whatsappNumber')} placeholder="+974 5555 5555" /></label><label>Currency<select value={form.currency} onChange={update('currency')}><option>QAR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option><option>SAR</option><option>KWD</option></select></label></div></div>
        </section>
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon peach"><Icon name="external" /></span><div><h3>Social media</h3><p>Add the social profiles guests can find you on.</p></div></div>
          <div className="settings-fields"><label>Instagram<input type="url" maxLength={300} value={form.socialLinks.instagram} onChange={updateSocialLink('instagram')} placeholder="https://instagram.com/yourrestaurant" /></label><label>Facebook<input type="url" maxLength={300} value={form.socialLinks.facebook} onChange={updateSocialLink('facebook')} placeholder="https://facebook.com/yourrestaurant" /></label><label>TikTok<input type="url" maxLength={300} value={form.socialLinks.tiktok} onChange={updateSocialLink('tiktok')} placeholder="https://tiktok.com/@yourrestaurant" /></label></div>
        </section>
        <section className="panel settings-card opening-hours-card"><div className="settings-title"><span className="settings-icon"><Icon name="clock" /></span><div><h3>Opening hours</h3><p>Set the hours and closed days shown in your public menu.</p></div></div>
          <label className="hours-enabled-toggle"><span><b>Show opening hours in the menu footer</b><small>Choose the schedule for each day of the week.</small></span><input type="checkbox" checked={hoursEnabled} onChange={(event) => setHoursEnabled(event.target.checked)} /></label>
          {hoursEnabled && <div className="opening-hours-list">{openingHours.map((hours) => <div className="opening-hours-row" key={hours.day}><b className="opening-hours-day">{WEEK_DAYS.find(({ id }) => id === hours.day)?.label}</b><label className="opening-time-field"><span>Opens</span><input type="time" value={hours.open} disabled={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { open: event.target.value })} /></label><label className="opening-time-field"><span>Closes</span><input type="time" value={hours.close} disabled={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { close: event.target.value })} /></label><label className="opening-closed-toggle"><input type="checkbox" checked={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { isClosed: event.target.checked })} /> Closed</label></div>)}</div>}
        </section>
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon peach"><Icon name="external" /></span><div><h3>Your public menu link</h3><p>This is the address your QR code opens.</p></div></div>
          <label>Menu URL<input required value={form.slug} onChange={update('slug')} /></label><p className="field-note">Changing this link means your QR code needs to be reprinted.</p><div className="slug-preview"><span>{publicUrl.split('/menu/')[0]}/menu/</span><b>{form.slug || 'your-menu'}</b></div>
        </section>
      </div>
      <aside className="settings-side">
        <section className="panel logo-card"><span className="eyebrow">A FAMILIAR FACE</span><h3>Your restaurant mark</h3><p>Add a logo to make the menu feel unmistakably yours.</p><div className="logo-preview">{restaurant.logo ? <img src={assetUrl(restaurant.logo)} alt="Restaurant logo" /> : <span>{restaurant.name.slice(0, 1).toUpperCase()}</span>}</div><label className="button button-outline button-wide upload-logo"><Icon name="camera" size={16} />{logo?.name || 'Upload logo'}<input type="file" accept="image/*" onChange={(event) => setLogo(event.target.files?.[0] || null)} /></label></section>
        <section className="panel setting-toggle"><div><b>Show unavailable dishes</b><p>Let guests know when a favorite is sold out.</p></div><label className="switch"><input type="checkbox" checked={form.showUnavailable} onChange={update('showUnavailable')} /><span /></label></section>
      </aside>
      <div className="settings-save">{error && <div className="form-error">{error}</div>}<button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'} <Icon name="check" size={16} /></button></div>
    </form>
  </div>
}

function QrPanel({ token, restaurant, publicUrl }: { token: string; restaurant: Restaurant; publicUrl: string }) {
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let objectUrl = ''
    apiBlob('/restaurant/qr', token).then((blob) => {
      objectUrl = URL.createObjectURL(blob)
      if (active) setImageUrl(objectUrl)
      else URL.revokeObjectURL(objectUrl)
    }).catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Could not make your QR code.'))
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [token])
  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">THE SHORTEST ROUTE TO SOMETHING GOOD</span><h1>Your QR code</h1><p>Put it on the table. Let the menu do the rest.</p></div>
    <div className="qr-layout">
      <section className="panel qr-preview-card"><div className="qr-paper">{imageUrl ? <img src={imageUrl} alt={`QR code for ${restaurant.name} menu`} /> : error ? <div className="qr-error">{error}</div> : <span className="spinner" />}</div><div className="qr-caption"><span className="brand-mark"><Icon name="leaf" size={15} /></span><b>{restaurant.name}</b><small>SCAN TO EXPLORE OUR MENU</small></div></section>
      <section className="qr-details"><span className="eyebrow">READY WHEN YOU ARE</span><h2>One little code.<br />A whole menu.</h2><p>Your code opens the latest version of your menu. Update a price, add a seasonal special — the link stays the same.</p><div className="qr-url"><Icon name="external" size={16} /><span>{publicUrl}</span></div>{imageUrl && <a className="button button-dark" href={imageUrl} download={`${restaurant.slug}-menu-qr.png`}>Download your QR code <Icon name="arrow" size={16} /></a>}<div className="qr-tip"><span>✳</span><p><b>A little printing tip</b><br />For the happiest scans, print at least 3 cm wide and leave a little white space around the code.</p></div></section>
    </div>
  </div>
}

function PublicMenu({ slug }: { slug: string }) {
  const [data, setData] = useState<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] } | null>(null)
  const [error, setError] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null)
  const [selectedQuantity, setSelectedQuantity] = useState(1)
  const [addedItemId, setAddedItemId] = useState('')
  const [addedMessage, setAddedMessage] = useState('')
  const [cartAnimationKey, setCartAnimationKey] = useState(0)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [note, setNote] = useState('')
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [whatsappUrl, setWhatsappUrl] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const audioContext = useRef<AudioContext | null>(null)
  const addedFeedbackTimer = useRef<number | null>(null)

  useEffect(() => {
    api<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] }>(`/public/${encodeURIComponent(slug)}`)
      .then(setData)
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'This menu is not available.'))
  }, [slug])

  useEffect(() => () => {
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    if (audioContext.current && audioContext.current.state !== 'closed') void audioContext.current.close()
  }, [])

  const visibleItems = useMemo(() => (data?.items || []).filter((item) => activeCategory === 'all' || item.categoryId === activeCategory), [data?.items, activeCategory])
  const cartItems = (data?.items || []).filter((item) => cart[item._id] > 0)
  const totalCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const total = cartItems.reduce((sum, item) => sum + item.price * cart[item._id], 0)
  const setQuantity = (itemId: string, quantity: number) => {
    const currentQuantity = cart[itemId] || 0
    setCheckoutError('')
    setWhatsappUrl('')
    setCart((current) => {
      const next = { ...current }
      if (quantity <= 0) delete next[itemId]
      else next[itemId] = quantity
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
  const updateCartItem = (item: MenuItem, quantity: number, mode: 'add' | 'set' = 'add') => {
    const currentQuantity = cart[item._id] || 0
    const nextQuantity = mode === 'set' ? quantity : Math.min(currentQuantity + quantity, 99)
    setCheckoutError('')
    setWhatsappUrl('')
    setCart((current) => ({
      ...current,
      [item._id]: nextQuantity,
    }))
    setCartAnimationKey((current) => current + 1)
    setAddedItemId(item._id)
    setAddedMessage(mode === 'set' && currentQuantity > 0
      ? `${item.name} quantity updated to ${quantity}`
      : `${quantity} ${quantity === 1 ? 'portion' : 'portions'} of ${item.name} added to your order`)
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    addedFeedbackTimer.current = window.setTimeout(() => {
      setAddedItemId('')
      setAddedMessage('')
      addedFeedbackTimer.current = null
    }, 1400)
    if (nextQuantity !== currentQuantity) playCartSound(nextQuantity > currentQuantity ? 'add' : 'remove')
  }

  if (error) return <div className="public-error"><span className="brand-mark"><Icon name="leaf" /></span><h1>We couldn’t find this menu.</h1><p>{error}</p></div>
  if (!data) return <div className="public-loading"><span className="spinner" /> Setting the table…</div>
  const { restaurant, categories } = data
  const socialProfiles = [
    { platform: 'instagram' as const, label: 'Instagram', url: restaurant.socialLinks?.instagram },
    { platform: 'facebook' as const, label: 'Facebook', url: restaurant.socialLinks?.facebook },
    { platform: 'tiktok' as const, label: 'TikTok', url: restaurant.socialLinks?.tiktok },
  ].filter((profile) => profile.url)
  const contactPhone = restaurant.whatsappNumber.replace(/[^\d+]/g, '')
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
          items: cartItems.map((item) => ({ itemId: item._id, quantity: cart[item._id] })),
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

  return <main className="public-menu" onPointerDownCapture={prepareCartAudio} onKeyDownCapture={(event) => {
    if (event.key === 'Enter' || event.key === ' ') prepareCartAudio()
  }}>
    <header className="public-header"><a className="public-brand" href="#">{restaurant.logo ? <img className="public-header-logo" src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} /> : <span className="brand-mark"><Icon name="leaf" size={18} /></span>}<span className="public-brand-name">{restaurant.name}</span></a><span className="public-header-note">A menu made with care</span><button key={cartAnimationKey} className={`public-cart-button ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><Icon name="bag" size={17} /> Your order <span>{totalCount}</span></button></header>
    <section className="public-hero">
      <div className="public-hero-inner"><span className="eyebrow">A PLACE TO SLOW DOWN & SAVOR</span><h1>{restaurant.name}</h1><p>{restaurant.address || 'Good food, good company, and a little something for everyone.'}</p><div className="public-hero-details"><span><Icon name="clock" size={15} /> Made fresh, just for you</span>{restaurant.whatsappNumber && <span><Icon name="phone" size={14} /> Order with WhatsApp</span>}</div></div>
      <div className="public-hero-visual" aria-hidden="true"><div className="hero-dish"><div className="hero-dish-food">✿<span>✳</span>✿</div></div><div className="hero-herb">⌁</div><div className="hero-orbit" /></div>
    </section>
    <div className="public-menu-content">
      <div className="public-intro"><span className="eyebrow">SOMETHING FOR EVERY MOOD</span><h2>Take a look around.</h2><p>Everything is made with a little extra love.</p></div>
      <div className="public-category-tabs"><button className={activeCategory === 'all' ? 'active' : ''} onClick={() => setActiveCategory('all')}>Everything</button>{categories.map((category) => <button key={category._id} className={activeCategory === category._id ? 'active' : ''} onClick={() => setActiveCategory(category._id)}>{category.name}</button>)}</div>
      {visibleItems.length === 0 ? <div className="public-empty"><Icon name="leaf" size={25} /><h3>Something delicious is on its way.</h3><p>Check back soon for today's menu.</p></div> : <div className="public-items-grid">{visibleItems.map((item) => {
        return <article className={`public-item ${!item.isAvailable ? 'public-unavailable' : ''}`} key={item._id}>
          <button type="button" className="public-item-open" aria-label={`View ${item.name} details${item.isAvailable ? '' : ', currently unavailable'}`} onClick={() => { setSelectedQuantity(cart[item._id] || 1); setSelectedItem(item) }} />
          <div className="public-item-photo"><MenuThumb item={item} large /></div>
          <div className="public-item-copy"><h3>{item.name}</h3><b>{formatPrice(item.price, restaurant.currency)}</b></div>
          {cart[item._id] > 0 && <div className="item-quantity"><span>In your order</span><div className="quantity-controls"><button type="button" onClick={() => setQuantity(item._id, cart[item._id] - 1)} aria-label={`Remove one ${item.name}`}><Icon name="minus" size={14} /></button><b>{cart[item._id]}</b><button type="button" disabled={cart[item._id] >= 99} onClick={() => updateCartItem(item, 1)} aria-label={`Add one ${item.name}`}><Icon name="plus" size={14} /></button></div></div>}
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
          <h3>Contact & location</h3>
          {contactPhone && <a href={`tel:${contactPhone}`}><Icon name="phone" size={16} /><span>{restaurant.whatsappNumber}</span></a>}
          {restaurant.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.address)}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} /><span>{restaurant.address}</span></a>}
          {socialProfiles.length > 0 && <div className="public-social-links" aria-label="Social media">{socialProfiles.map((profile) => <a key={profile.platform} href={profile.url} target="_blank" rel="noreferrer" aria-label={profile.label} title={profile.label}><Icon name={profile.platform} size={17} /></a>)}</div>}
        </section>}
        {restaurant.openingHours && restaurant.openingHours.length > 0 && <section className="public-footer-hours">
          <h3><Icon name="clock" size={16} /> Opening hours</h3>
          <ul>{restaurant.openingHours.map((hours) => <li key={hours.day}><span>{WEEK_DAYS.find(({ id }) => id === hours.day)?.label || hours.day}</span><b>{hours.isClosed ? 'Closed' : `${hours.open} – ${hours.close}`}</b></li>)}</ul>
        </section>}
      </div>
      <div className="public-footer-bottom">© {CURRENT_YEAR} {restaurant.name}</div>
    </footer>
    {addedMessage && <div className="cart-added-toast" role="status" aria-live="polite"><Icon name="check" size={16} />{addedMessage}</div>}
    {selectedItem && <Modal title={selectedItem.name} subtitle="" className="public-item-dialog" showHeading={false} ariaLabel={selectedItem.name} onClose={() => setSelectedItem(null)}>
      <div className="public-item-modal">
        <div className="item-sheet-grabber" />
        <div className="public-item-modal-photo"><MenuThumb item={selectedItem} large /><button type="button" className="public-item-modal-close" onClick={() => setSelectedItem(null)} aria-label="Close item details"><Icon name="close" size={18} /></button></div>
        <div className="public-item-modal-content">
          <h2>{selectedItem.name}</h2>
          <p>{selectedItem.description || 'Made fresh with love.'}</p>
          <div className="public-item-modal-quantity" aria-label="Choose quantity">
            <button type="button" disabled={selectedQuantity <= 1} onClick={() => setSelectedQuantity((quantity) => Math.max(1, quantity - 1))} aria-label="Decrease quantity"><Icon name="minus" size={18} /></button>
            <span aria-live="polite">{selectedQuantity}</span>
            <button type="button" disabled={selectedQuantity >= 99} onClick={() => setSelectedQuantity((quantity) => Math.min(99, quantity + 1))} aria-label="Increase quantity"><Icon name="plus" size={18} /></button>
          </div>
          <button key={cartAnimationKey} className={`button public-item-add ${addedItemId === selectedItem._id ? 'item-added' : ''}`} disabled={!selectedItem.isAvailable} onClick={() => { updateCartItem(selectedItem, selectedQuantity, 'set'); setSelectedItem(null) }}>
            {selectedItem.isAvailable ? `${cart[selectedItem._id] ? 'Update Cart' : 'Add to Cart'} - ${formatPrice(selectedItem.price * selectedQuantity, restaurant.currency)}` : 'Currently unavailable'}
          </button>
        </div>
      </div>
    </Modal>}
    {totalCount > 0 && <button key={cartAnimationKey} className={`cart-float ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><span><Icon name="bag" size={19} /> Your order <i>{totalCount}</i></span><b>{formatPrice(total, restaurant.currency)}</b><Icon name="arrow" size={17} /></button>}
    {cartOpen && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setCartOpen(false) }}><aside className="cart-drawer"><div className="drawer-heading"><div><span className="eyebrow">A GOOD CHOICE</span><h2>Your order</h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close order"><Icon name="close" /></button></div>{cartItems.length === 0 ? <div className="cart-empty"><Icon name="bag" size={30} /><p>Your order is still a blank page.</p></div> : <><div className="cart-lines">{cartItems.map((item) => <div className="cart-line" key={item._id}><MenuThumb item={item} /><div className="cart-line-info"><b>{item.name}</b><span>{formatPrice(item.price * cart[item._id], restaurant.currency)}</span><div className="quantity-controls"><button type="button" onClick={() => setQuantity(item._id, cart[item._id] - 1)} aria-label="Decrease quantity"><Icon name="minus" size={13} /></button><span>{cart[item._id]}</span><button type="button" onClick={() => setQuantity(item._id, cart[item._id] + 1)} aria-label="Increase quantity"><Icon name="plus" size={13} /></button></div></div></div>)}</div><form className="cart-checkout-form" onSubmit={(event) => void placeOrder(event)}><label className="note-field">Your name<input required autoComplete="name" maxLength={80} value={customerName} onChange={(event) => { setCustomerName(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder="Name for the order" /></label><label className="note-field">Phone number<input required type="tel" autoComplete="tel" maxLength={24} value={customerPhone} onChange={(event) => { setCustomerPhone(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder="+974 5555 5555" /></label><label className="note-field">A note for the kitchen <span className="optional">optional</span><textarea rows={2} maxLength={300} value={note} onChange={(event) => { setNote(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder="Anything we should know?" /></label><div className="cart-total"><span>Total</span><b>{formatPrice(total, restaurant.currency)}</b></div><p className="whatsapp-note">Your details and order will be prepared in WhatsApp. You’ll send it there, and the restaurant will confirm with you.</p>{checkoutError && <div className="form-error" role="alert">{checkoutError}</div>}{whatsappUrl && <a className="whatsapp-fallback" href={whatsappUrl} target="_blank" rel="noreferrer">Open WhatsApp message</a>}<button type="submit" className="button button-dark button-wide" disabled={checkoutBusy || !restaurant.whatsappNumber}>{checkoutBusy ? 'Preparing your order…' : restaurant.whatsappNumber ? 'Continue to WhatsApp' : 'WhatsApp number not available'} <Icon name="phone" size={16} /></button></form></>}</aside></div>}
  </main>
}

function Modal({ title, subtitle, onClose, children, className = '', showHeading = true, ariaLabel }: { title: string; subtitle: string; onClose: () => void; children: ReactNode; className?: string; showHeading?: boolean; ariaLabel?: string }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return <div className={`modal-backdrop ${className ? `${className}-backdrop` : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={showHeading ? 'modal-title' : undefined} aria-label={showHeading ? undefined : ariaLabel}>{showHeading && <div className="modal-heading"><div><span className="eyebrow">A LITTLE SOMETHING NEW</span><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>}{children}</section></div>
}

function EmptyState({ title, body, action, onClick }: { title: string; body: string; action?: string; onClick?: () => void }) {
  return <div className="empty-state"><span className="empty-leaf"><Icon name="leaf" size={21} /></span><h3>{title}</h3><p>{body}</p>{action && onClick && <button className="button button-outline button-small" onClick={onClick}><Icon name="plus" size={15} />{action}</button>}</div>
}

function MenuThumb({ item, large = false }: { item: MenuItem; large?: boolean }) {
  return item.image
    ? <img className={`menu-thumb ${large ? 'large' : ''}`} src={assetUrl(item.image)} alt="" />
    : <div className={`menu-thumb placeholder ${large ? 'large' : ''}`}><span className="placeholder-leaf">✳</span><span>{item.name.slice(0, 1).toUpperCase()}</span></div>
}

function slugFromName(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
function formatAmount(value: number) {
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}
function formatPrice(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value) } catch { return `${currency} ${formatAmount(value)}` }
}

export default App
