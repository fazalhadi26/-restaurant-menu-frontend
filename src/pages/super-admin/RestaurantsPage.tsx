import type { ManagedRestaurant } from '../../dashboard/types'
import { EmptyState, Icon } from '../../dashboard/ui'
import { RestaurantTable } from './AdminTables'

export function RestaurantsPage({ restaurants, filteredRestaurants, search, setSearch, onAdd, onEdit, onToggle, onDelete }: { restaurants: ManagedRestaurant[]; filteredRestaurants: ManagedRestaurant[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (restaurant: ManagedRestaurant) => void; onToggle: (restaurant: ManagedRestaurant) => void; onDelete: (restaurant: ManagedRestaurant) => void }) {
  return <div className="page-wrap">
    <div className="page-heading heading-with-action"><div><span className="eyebrow">EVERY TABLE, ONE PLACE</span><h1>Restaurants</h1><p>Add, update, pause, or remove a restaurant and its owner account.</p></div><button className="button button-dark" onClick={onAdd}><Icon name="plus" /> Add a restaurant</button></div>
    <section className="panel restaurants-panel">
      <div className="restaurants-toolbar"><div><b>{restaurants.length} {restaurants.length === 1 ? 'restaurant' : 'restaurants'}</b><span> across your platform</span></div><label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search restaurants or owners…" /></label></div>
      <RestaurantTable restaurants={filteredRestaurants} onEdit={onEdit} onToggle={onToggle} onDelete={onDelete} />
      {filteredRestaurants.length === 0 && <EmptyState title={restaurants.length ? 'No matches just yet' : 'No restaurants yet'} body={restaurants.length ? 'Try another name, email, or menu URL.' : 'Add a restaurant and its owner account to get started.'} action={restaurants.length ? undefined : 'Add a restaurant'} onClick={restaurants.length ? undefined : onAdd} />}
    </section>
  </div>
}
