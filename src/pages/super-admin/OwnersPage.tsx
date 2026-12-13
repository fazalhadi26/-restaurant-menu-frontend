import type { ManagedRestaurant } from '../../dashboard/types'
import { EmptyState, Icon } from '../../dashboard/ui'
import { OwnerTable } from './AdminTables'

export function OwnersPage({ restaurants, filteredOwners, search, setSearch, onAdd, onEdit, onDelete }: { restaurants: ManagedRestaurant[]; filteredOwners: ManagedRestaurant[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  const ownerCount = restaurants.filter((restaurant) => restaurant.owner).length
  return <div className="page-wrap">
    <div className="page-heading heading-with-action"><div><span className="eyebrow">THE PEOPLE BEHIND THE MENUS</span><h1>Restaurant owners</h1><p>Manage owner accounts alongside their restaurant access.</p></div><button className="button button-dark" onClick={onAdd}><Icon name="plus" /> Add an owner</button></div>
    <section className="panel restaurants-panel">
      <div className="restaurants-toolbar"><div><b>{ownerCount} {ownerCount === 1 ? 'owner' : 'owners'}</b><span> with restaurant accounts</span></div><label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search owners or restaurants…" /></label></div>
      <OwnerTable owners={filteredOwners} onEdit={onEdit} onDelete={onDelete} />
      {filteredOwners.length === 0 && <EmptyState title={ownerCount ? 'No owners match' : 'No owners yet'} body={ownerCount ? 'Try another owner name, email, or restaurant.' : 'Add an owner together with their restaurant to get started.'} action={ownerCount ? undefined : 'Add an owner'} onClick={ownerCount ? undefined : onAdd} />}
    </section>
  </div>
}
