import type { ManagedRestaurant } from '../../dashboard/types'
import { Icon } from '../../dashboard/ui'

export function RestaurantTable({ restaurants, onEdit, onToggle, onDelete }: { restaurants: ManagedRestaurant[]; onEdit: (restaurant: ManagedRestaurant) => void; onToggle: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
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

export function OwnerTable({ owners, onEdit, onDelete }: { owners: ManagedRestaurant[]; onEdit: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  if (!owners.length) return null
  return <div className="restaurant-table-wrap"><table className="restaurant-table owner-table"><thead><tr><th>OWNER</th><th>RESTAURANT</th><th>MENU STATUS</th><th>ACCOUNT</th><th aria-label="Actions" /></tr></thead><tbody>{owners.map((restaurant) => <tr key={restaurant.owner?._id || restaurant._id}>
    <td><div className="owner-profile"><span className="avatar">{restaurant.owner?.name.slice(0, 1).toUpperCase() || 'O'}</span><span><b>{restaurant.owner?.name || 'Owner unavailable'}</b><small>{restaurant.owner?.email || ''}</small></span></div></td>
    <td><span className="owner-cell">{restaurant.name}<small>{restaurant.slug}</small></span></td>
    <td><span className={`admin-status ${restaurant.status === 'active' ? 'active' : 'paused'}`}><i />{restaurant.status}</span></td>
    <td className="date-cell">{restaurant.createdAt?.slice(0, 10) || '—'}</td>
    <td><div className="table-actions"><button className="icon-button" title="Edit owner and restaurant" aria-label={`Edit ${restaurant.owner?.name || 'owner'}`} onClick={() => onEdit(restaurant)}><Icon name="edit" size={15} /></button><button className="icon-button danger-hover" title="Delete owner and restaurant" aria-label={`Delete owner and restaurant`} onClick={() => onDelete(restaurant)}><Icon name="trash" size={15} /></button></div></td>
  </tr>)}</tbody></table></div>
}
