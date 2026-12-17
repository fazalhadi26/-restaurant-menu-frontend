import { assetUrl } from '../../api'
import type { Category, DashboardStats, MenuItem, Restaurant, View } from '../../dashboard/types'
import { EmptyState, Icon, MenuThumb, StatCard } from '../../dashboard/ui'
import { formatPrice, getMenuItemPrice } from '../../dashboard/format'
import { CURRENT_YEAR } from '../../dashboard/types'

export function OverviewPage({ restaurant, publicUrl, stats, items, categories, onNavigate }: { restaurant: Restaurant; publicUrl: string; stats: DashboardStats; items: MenuItem[]; categories: Pick<Category, '_id' | 'name'>[]; onNavigate: (view: View) => void }) {
  return (
    <div className="page-wrap">
      <div className="page-heading heading-with-action overview-page-heading">
        <div><span className="eyebrow">YOUR LITTLE CORNER OF THE INTERNET</span><h1>Good morning, {restaurant.name.split(' ')[0]} <span className="wave">✳</span></h1><p>Here’s how your menu is looking today.</p></div>
        <button className="button button-dark overview-add-button" onClick={() => onNavigate('menu')}><Icon name="plus" /> Add a menu item</button>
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
        {items.length === 0 ? <EmptyState title="Your menu is waiting" body="Add your first dish and make your digital menu feel like home." action="Add a menu item" onClick={() => onNavigate('menu')} /> : <div className="recent-items">{items.slice(0, 4).map((item) => <div className="recent-item" key={item._id}><MenuThumb item={item} /><span className="recent-copy"><b>{item.name}</b><small>{categories.find((category) => category._id === item.categoryId)?.name || 'Uncategorized'}</small></span><b className="price">{formatPrice(getMenuItemPrice(item), restaurant.currency)}</b><span className={`availability ${item.isAvailable ? 'available' : 'unavailable'}`}>{item.isAvailable ? 'Available' : 'Sold out'}</span></div>)}</div>}
      </section>
      <div className="dashboard-footer"><div className="dashboard-footer-brand">{restaurant.logo && <img className="dashboard-footer-logo" src={assetUrl(restaurant.logo)} alt="" />}<span>Made with care.</span></div><span>© {CURRENT_YEAR} {restaurant.name}</span></div>
    </div>
  )
}
