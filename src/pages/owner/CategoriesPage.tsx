import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import type { Category, Subcategory } from '../../dashboard/types'
import { EmptyState, Icon } from '../../dashboard/ui'

export function CategoriesPage({ token, categories, subcategories, refresh, flash }: { token: string; categories: Category[]; subcategories: Subcategory[]; refresh: () => Promise<void>; flash: (message: string) => void }) {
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
