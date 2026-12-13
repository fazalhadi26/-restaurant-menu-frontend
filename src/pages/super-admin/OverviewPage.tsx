import type { AdminStats, ManagedRestaurant, User } from '../../dashboard/types'
import { EmptyState, Icon, StatCard } from '../../dashboard/ui'
import { RestaurantTable } from './AdminTables'

export function OverviewPage({ user, stats, restaurants, onAdd, onNavigate, onEdit, onToggle, onDelete }: { user: User; stats: AdminStats; restaurants: ManagedRestaurant[]; onAdd: () => void; onNavigate: () => void; onEdit: (restaurant: ManagedRestaurant) => void; onToggle: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  return <div className="page-wrap">
    <div className="page-heading heading-with-action"><div><span className="eyebrow">PLATFORM CONTROL</span><h1>Good morning, {user.name.split(' ')[0]}</h1><p>A clear view of the restaurants growing with thyme.</p></div><button className="button button-dark" onClick={onAdd}><Icon name="plus" /> Add a restaurant</button></div>
    <div className="stats-grid admin-stats">
      <StatCard label="Restaurants" value={stats.restaurants} detail="All restaurant accounts" icon="store" tint="sage" />
      <StatCard label="Active menus" value={stats.active} detail="Visible to customers" icon="qr" tint="peach" />
      <StatCard label="Paused" value={stats.paused} detail="Not currently public" icon="clock" tint="lavender" />
      <StatCard label="Menu items" value={stats.menuItems} detail={`Across ${stats.owners} owner accounts`} icon="menu" tint="sage" />
    </div>
    <section className="panel admin-overview-panel">
      <div className="section-title"><div><span className="eyebrow">THE RESTAURANT COMMUNITY</span><h3>Recently added</h3></div><button className="text-link" onClick={onNavigate}>Manage all <Icon name="arrow" size={15} /></button></div>
      <RestaurantTable restaurants={restaurants.slice(0, 5)} onEdit={onEdit} onToggle={onToggle} onDelete={onDelete} />
      {restaurants.length === 0 && <EmptyState title="A fresh start" body="Create the first restaurant account to get your platform going." action="Add a restaurant" onClick={onAdd} />}
    </section>
  </div>
}
