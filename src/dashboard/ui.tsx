import { useEffect, type ReactNode } from 'react'
import { assetUrl } from '../api'
import { formatPrice, getMenuItemPrice } from './format'
import type { IconName, MenuItem } from './types'

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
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

export function Modal({ title, subtitle, onClose, children, className = '', showHeading = true, ariaLabel }: { title: string; subtitle: string; onClose: () => void; children: ReactNode; className?: string; showHeading?: boolean; ariaLabel?: string }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return <div className={`modal-backdrop ${className ? `${className}-backdrop` : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={showHeading ? 'modal-title' : undefined} aria-label={showHeading ? undefined : ariaLabel}>{showHeading && <div className="modal-heading"><div><span className="eyebrow">A LITTLE SOMETHING NEW</span><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>}{children}</section></div>
}

export function EmptyState({ title, body, action, onClick }: { title: string; body: string; action?: string; onClick?: () => void }) {
  return <div className="empty-state"><span className="empty-leaf"><Icon name="leaf" size={21} /></span><h3>{title}</h3><p>{body}</p>{action && onClick && <button className="button button-outline button-small" onClick={onClick}><Icon name="plus" size={15} />{action}</button>}</div>
}

export function MenuThumb({ item, large = false }: { item: MenuItem; large?: boolean }) {
  return item.image
    ? <img className={`menu-thumb ${large ? 'large' : ''}`} src={assetUrl(item.image)} alt="" />
    : <div className={`menu-thumb placeholder ${large ? 'large' : ''}`}><span className="placeholder-leaf">✳</span><span>{item.name.slice(0, 1).toUpperCase()}</span></div>
}

export function ItemPrice({ item, currency, className = '' }: { item: MenuItem; currency: string; className?: string }) {
  return <span className={`item-price ${className}`}>
    {item.discountedPrice != null && <del>{formatPrice(item.price, currency)}</del>}
    <b className={item.discountedPrice != null ? 'discounted' : ''}>{formatPrice(getMenuItemPrice(item), currency)}</b>
  </span>
}

export function StatCard({ label, value, detail, icon, tint }: { label: string; value: string | number; detail: string; icon: IconName; tint: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tint}`}><Icon name={icon} /></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div><div className={`stat-decoration ${tint}`} /></div>
}
