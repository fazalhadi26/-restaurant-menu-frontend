import { useEffect, useState, type FormEvent } from 'react'
import { Button, Dialog, Field, IconButton, Input, NativeSelect, Portal, Textarea } from '@chakra-ui/react'
import { api } from '../../api'
import type { Category, MenuItem, MenuItemOption, Restaurant, Subcategory } from '../../dashboard/types'
import { EmptyState, Icon, ItemPrice, MenuThumb } from '../../dashboard/ui'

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
      <div className="page-heading heading-with-action menu-page-heading">
        <div><span className="eyebrow">THE GOOD STUFF</span><h1>Your menu</h1><p>A little something for everyone.</p></div>
        <button className="button button-dark menu-add-button" onClick={() => setEditing(null)}><Icon name="plus" /> Add a menu item</button>
      </div>
      <section className="menu-toolbar">
        <div className="filter-tabs"><button className={categoryFilter === 'all' ? 'selected' : ''} onClick={() => setCategoryFilter('all')}>All items <span>{items.length}</span></button>{categories.map((category) => <button key={category._id} className={categoryFilter === category._id ? 'selected' : ''} onClick={() => setCategoryFilter(category._id)}>{category.name}</button>)}</div>
        <label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a dish…" /></label>
      </section>
      {filteredItems.length === 0 ? <section className="panel"><EmptyState title={items.length ? 'No dishes found' : 'Let’s add your first dish'} body={items.length ? 'Try another search or category.' : 'A favorite is waiting to be added to your menu.'} action={items.length ? undefined : 'Add a menu item'} onClick={() => setEditing(null)} /></section> : (
        <div className="menu-grid">{filteredItems.map((item) => (
          <article className={`menu-card ${!item.isAvailable ? 'item-sold-out' : ''}`} key={item._id}>
            <div className="menu-card-photo">
              <MenuThumb item={item} large />
              <span className={`availability ${item.isAvailable ? 'available' : 'unavailable'}`}>{item.isAvailable ? 'Available' : 'Sold out'}</span>
              <div className="menu-card-actions">
                <button title="Edit item" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}><Icon name="edit" size={16} /></button>
                <button title="Delete item" aria-label={`Delete ${item.name}`} onClick={() => void deleteItem(item)}><Icon name="trash" size={16} /></button>
              </div>
            </div>
            <div className="menu-card-body">
              <div className="menu-card-meta">{categories.find((category) => category._id === item.categoryId)?.name || 'Uncategorized'}{item.subcategoryId && ` · ${subcategories.find((subcategory) => subcategory._id === item.subcategoryId)?.name || ''}`}</div>
              <div className="menu-card-title"><h3>{item.name}</h3><ItemPrice item={item} currency={restaurant.currency} /></div>
              <p>{item.description || 'A little deliciousness, made fresh.'}</p>
              <button className={`availability-toggle ${item.isAvailable ? 'on' : ''}`} aria-pressed={item.isAvailable} onClick={() => void toggleAvailability(item)}><span />{item.isAvailable ? 'Available' : 'Sold out'}</button>
            </div>
          </article>
        ))}</div>
      )}
      {editing !== false && <ItemModal token={token} categories={categories} subcategories={subcategories} item={editing || undefined} onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await refresh(); flash(editing ? 'Menu item updated.' : 'New dish added to your menu.') }} />}
    </div>
  )
}

function ItemModal({ token, categories, subcategories, item, onClose, onSaved }: { token: string; categories: Category[]; subcategories: Subcategory[]; item?: MenuItem; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(item?.name || '')
  const [description, setDescription] = useState(item?.description || '')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [discountedPrice, setDiscountedPrice] = useState(item?.discountedPrice != null ? String(item.discountedPrice) : '')
  const [categoryId, setCategoryId] = useState(item?.categoryId || categories[0]?._id || '')
  const [subcategoryId, setSubcategoryId] = useState(item?.subcategoryId || '')
  const [variants, setVariants] = useState<Array<Partial<MenuItemOption> & Pick<MenuItemOption, 'name' | 'price'>>>(item?.variants || [])
  const [addons, setAddons] = useState<Array<Partial<MenuItemOption> & Pick<MenuItemOption, 'name' | 'price'>>>(item?.addons || [])
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const options = subcategories.filter((subcategory) => subcategory.categoryId === categoryId && subcategory.isActive)

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
  }, [imagePreview])

  const selectImage = (file: File | null) => {
    setImage(file)
    setImagePreview(file ? URL.createObjectURL(file) : '')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (discountedPrice !== '' && (!Number.isFinite(Number(discountedPrice)) || Number(discountedPrice) < 0 || Number(discountedPrice) >= Number(price))) {
      setError('Discounted price must be lower than the regular price.')
      return
    }
    setBusy(true)
    setError('')
    const body = new FormData()
    body.set('name', name)
    body.set('description', description)
    body.set('price', price)
    body.set('discountedPrice', discountedPrice)
    body.set('categoryId', categoryId)
    body.set('subcategoryId', subcategoryId)
    body.set('variants', JSON.stringify(variants))
    body.set('addons', JSON.stringify(addons))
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

  return (
    <Dialog.Root open onOpenChange={({ open }) => { if (!open) onClose() }} size="lg" placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop className="menu-item-dialog-backdrop" />
        <Dialog.Positioner className="menu-item-dialog-positioner">
          <Dialog.Content className="menu-item-dialog">
            <Dialog.Header className="menu-item-dialog-header">
              <span className="menu-item-dialog-mark"><Icon name="leaf" size={20} /></span>
              <div className="menu-item-dialog-heading">
                <span className="eyebrow">{item ? 'KEEP YOUR MENU FRESH' : 'A NEW FAVORITE'}</span>
                <Dialog.Title>{item ? 'Edit menu item' : 'Add a menu item'}</Dialog.Title>
                <Dialog.Description>{item ? 'Make changes to this dish and how it appears on your menu.' : 'Add the details and a photo to make this dish shine.'}</Dialog.Description>
              </div>
              <Dialog.CloseTrigger asChild>
                <IconButton className="menu-item-dialog-close" aria-label="Close dialog" variant="ghost" size="sm">
                  <Icon name="close" size={18} />
                </IconButton>
              </Dialog.CloseTrigger>
            </Dialog.Header>
            {categories.length === 0 ? (
              <div className="menu-item-dialog-empty">
                <p>Create a category before adding your first menu item.</p>
                <Button className="menu-item-secondary" variant="outline" onClick={onClose}>Got it</Button>
              </div>
            ) : (
              <form className="menu-item-form" onSubmit={(event) => void submit(event)}>
                <div className="menu-item-form-fields">
                  <Field.Root className="menu-item-field" required>
                    <Field.Label>Dish name <Field.RequiredIndicator /></Field.Label>
                    <Input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sunday roast chicken" />
                  </Field.Root>

                  <Field.Root className="menu-item-field">
                    <Field.Label>Description <span className="optional">Optional</span></Field.Label>
                    <Textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the flavors, ingredients, or what makes it special…" />
                    <Field.HelperText>{description.length}/500 characters</Field.HelperText>
                  </Field.Root>

                  <div className="menu-item-form-row menu-item-price-row">
                    <Field.Root className="menu-item-field" required>
                      <Field.Label>Regular price</Field.Label>
                      <Input required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" />
                    </Field.Root>
                    <Field.Root className="menu-item-field">
                      <Field.Label>Discounted price <span className="optional">Optional</span></Field.Label>
                      <Input type="number" min="0" max={price || undefined} step="0.01" value={discountedPrice} onChange={(event) => setDiscountedPrice(event.target.value)} placeholder="e.g. 100.00" />
                      <Field.HelperText>Must be less than the regular price.</Field.HelperText>
                    </Field.Root>
                  </div>
                  <Field.Root className="menu-item-field" required>
                    <Field.Label>Category</Field.Label>
                    <NativeSelect.Root>
                      <NativeSelect.Field aria-required="true" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setSubcategoryId('') }}>
                        {categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Field.Root>

                  {options.length > 0 && (
                    <Field.Root className="menu-item-field">
                      <Field.Label>Subcategory <span className="optional">Optional</span></Field.Label>
                      <NativeSelect.Root>
                        <NativeSelect.Field value={subcategoryId} onChange={(event) => setSubcategoryId(event.target.value)}>
                          <option value="">No subcategory</option>
                          {options.map((subcategory) => <option key={subcategory._id} value={subcategory._id}>{subcategory.name}</option>)}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field.Root>
                  )}

                  <OptionEditor
                    title="Variants"
                    description="Guests must choose one variant. Each option has its own full price."
                    options={variants}
                    onChange={setVariants}
                    namePlaceholder="e.g. Large"
                  />

                  <OptionEditor
                    title="Add-ons"
                    description="Guests can select multiple extras; each price is added to the item."
                    options={addons}
                    onChange={setAddons}
                    namePlaceholder="e.g. Extra cheese"
                  />

                  <label className="menu-item-photo-field">
                    <span className="menu-item-photo-preview">
                      {imagePreview ? <img src={imagePreview} alt="Selected dish" /> : item ? <MenuThumb item={item} large /> : <span className="menu-item-photo-placeholder"><Icon name="camera" size={20} /></span>}
                    </span>
                    <span className="menu-item-photo-copy">
                      <b>Dish photo</b>
                      <small>Show guests what makes this dish special.</small>
                      <small className="menu-item-photo-hint">{image?.name || 'JPG, PNG or WebP · up to 5 MB'}</small>
                    </span>
                    <span className="menu-item-photo-action"><Icon name="camera" size={16} />{imagePreview || item?.image ? 'Change photo' : 'Upload photo'}</span>
                    <Input className="menu-item-file-input" aria-label="Upload dish photo" type="file" accept="image/*" onChange={(event) => selectImage(event.target.files?.[0] || null)} />
                  </label>
                </div>

                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="menu-item-dialog-footer">
                  <Button type="button" className="menu-item-secondary" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
                  <Button type="submit" className="menu-item-primary" colorPalette="green" disabled={busy}>
                    <Icon name={item ? 'check' : 'plus'} size={16} />
                    {busy ? 'Saving…' : item ? 'Save changes' : 'Add to menu'}
                  </Button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}

function OptionEditor({ title, description, options, onChange, namePlaceholder }: {
  title: string
  description: string
  options: Array<Partial<MenuItemOption> & Pick<MenuItemOption, 'name' | 'price'>>
  onChange: (options: Array<Partial<MenuItemOption> & Pick<MenuItemOption, 'name' | 'price'>>) => void
  namePlaceholder: string
}) {
  return (
    <section className="menu-option-editor">
      <div className="menu-option-editor-heading">
        <div><b>{title}</b><small>{description}</small></div>
        <Button type="button" className="menu-item-secondary" variant="outline" disabled={options.length >= 20} onClick={() => onChange([...options, { name: '', price: 0 }])}>Add {title === 'Variants' ? 'variant' : 'add-on'}</Button>
      </div>
      {options.map((option, index) => (
        <div className="menu-option-row" key={`${title}-${index}`}>
          <Input aria-label={`${title} ${index + 1} name`} required maxLength={60} value={option.name} onChange={(event) => onChange(options.map((entry, entryIndex) => entryIndex === index ? { ...entry, name: event.target.value } : entry))} placeholder={namePlaceholder} />
          <Input aria-label={`${title} ${index + 1} price`} required type="number" min="0" step="0.01" value={option.price} onChange={(event) => onChange(options.map((entry, entryIndex) => entryIndex === index ? { ...entry, price: Number(event.target.value) } : entry))} placeholder="0.00" />
          <Button type="button" className="menu-option-remove" variant="ghost" aria-label={`Remove ${title === 'Variants' ? 'variant' : 'add-on'} ${option.name || index + 1}`} onClick={() => onChange(options.filter((_, entryIndex) => entryIndex !== index))}>Remove</Button>
        </div>
      ))}
    </section>
  )
}
