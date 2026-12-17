import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../api'
import type { AdminDashboardOverview, AdminStats, AdminView, ManagedRestaurant, User } from '../../dashboard/types'
import { useDashboardRoute } from '../../dashboard/useDashboardRoute'
import { useDashboardData } from '../../dashboard/DashboardDataContext'
import { Icon, Modal } from '../../dashboard/ui'

const SUPER_ADMIN_DASHBOARD_VIEWS: readonly AdminView[] = ['overview', 'restaurants', 'owners']
const OverviewPage = lazy(() => import('./OverviewPage').then(({ OverviewPage: page }) => ({ default: page })))
const OwnersPage = lazy(() => import('./OwnersPage').then(({ OwnersPage: page }) => ({ default: page })))
const RestaurantsPage = lazy(() => import('./RestaurantsPage').then(({ RestaurantsPage: page }) => ({ default: page })))

export function SuperAdminDashboardPage({ token, user, onSignOut }: { token: string; user: User; onSignOut: () => void }) {
  const { get, invalidate } = useDashboardData()
  const [view, navigate] = useDashboardRoute('/super-admin', SUPER_ADMIN_DASHBOARD_VIEWS, 'overview')
  const [restaurants, setRestaurants] = useState<ManagedRestaurant[]>([])
  const [stats, setStats] = useState<AdminStats>({ restaurants: 0, active: 0, paused: 0, owners: 0, menuItems: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ManagedRestaurant | null | false>(false)
  const loadSequence = useRef(0)

  const load = useCallback(async (force = false) => {
    const requestId = ++loadSequence.current
    if (force) invalidate('/admin/dashboard', '/admin/restaurants')
    setLoading(true)
    try {
      if (view === 'overview') {
        const result = await get<AdminDashboardOverview>('/admin/dashboard', force)
        if (loadSequence.current !== requestId) return
        setStats({
          restaurants: result.restaurants,
          active: result.active,
          paused: result.paused,
          owners: result.owners,
          menuItems: result.menuItems,
        })
        setRestaurants(result.recentRestaurants)
      } else {
        const result = await get<{ restaurants: ManagedRestaurant[] }>('/admin/restaurants', force)
        if (loadSequence.current !== requestId) return
        setRestaurants(result.restaurants)
        setStats((current) => ({ ...current, restaurants: result.restaurants.length }))
      }
      setError('')
    } catch (requestError) {
      if (loadSequence.current !== requestId) return
      setError(requestError instanceof Error ? requestError.message : 'Could not load the admin workspace.')
      if (requestError instanceof Error && (requestError.message.includes('session has expired') || requestError.message.includes('Sign in') || requestError.message.includes('Account not found'))) onSignOut()
    } finally {
      if (loadSequence.current === requestId) setLoading(false)
    }
  }, [get, invalidate, onSignOut, view])

  useEffect(() => {
    void load()
    return () => { loadSequence.current += 1 }
  }, [load])

  const refresh = useCallback(() => load(true), [load])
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
          {nav.map((item) => <button key={item.id} className={`side-link ${view === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'restaurants' && <span className="nav-count">{stats.restaurants}</span>}</button>)}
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
          {loading ? <div className="admin-loading"><span className="spinner" /> Loading platform data…</div> : <Suspense fallback={<div className="admin-loading"><span className="spinner" /> Loading section…</div>}>
            {view === 'overview' ? <OverviewPage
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
          </Suspense>}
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
