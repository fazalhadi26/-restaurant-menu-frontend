import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import type { Category, MenuItem, Restaurant, Subcategory } from '../../dashboard/types'
import { EmptyState, Icon, MenuThumb, Modal } from '../../dashboard/ui'
import { formatPrice } from '../../dashboard/format'

export function MenuPage({ token, restaurant, categories, subcategories, items, refresh, flash }: { token: string; restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[]; refresh: () => Promise<void>; flash: (message: string) => void }) {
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
