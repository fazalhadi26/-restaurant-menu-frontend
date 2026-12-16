import { useEffect, useState, type FormEvent } from 'react'
import { api, apiGet } from '../../api'
import type { Coupon, Restaurant } from '../../dashboard/types'
import { Icon } from '../../dashboard/ui'
import { formatPrice } from '../../dashboard/format'

type CouponForm = {
  code: string
  discountType: 'fixed' | 'percentage'
  discountAmount: string
  minOrderValue: string
  expiryDate: string
  isActive: boolean
}

const emptyCouponForm = (): CouponForm => ({
  code: '',
  discountType: 'fixed',
  discountAmount: '',
  minOrderValue: '0',
  expiryDate: '',
  isActive: true,
})

export function CouponsSection({ token, restaurant, flash }: { token: string; restaurant: Restaurant; flash: (message: string) => void }) {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [form, setForm] = useState<CouponForm>(emptyCouponForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingCouponId, setEditingCouponId] = useState('')
  const [busyCouponId, setBusyCouponId] = useState('')
  const [error, setError] = useState('')

  const loadCoupons = async () => {
    const result = await apiGet<{ coupons: Coupon[] }>('/coupons', token)
    setCoupons(result.coupons)
  }

  useEffect(() => {
    let active = true
    apiGet<{ coupons: Coupon[] }>('/coupons', token)
      .then(({ coupons: savedCoupons }) => { if (active) setCoupons(savedCoupons) })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load coupons.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const isEditing = Boolean(editingCouponId)
    setSaving(true)
    setError('')
    try {
      await api(editingCouponId ? `/coupons/${editingCouponId}` : '/coupons', {
        method: isEditing ? 'PATCH' : 'POST',
        token,
        body: {
          ...form,
          code: form.code.trim().toUpperCase(),
          discountAmount: Number(form.discountAmount),
          minOrderValue: Number(form.minOrderValue),
        },
      })
      await loadCoupons()
      setEditingCouponId('')
      setForm(emptyCouponForm())
      flash(isEditing ? 'Coupon updated.' : 'Coupon created.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not ${isEditing ? 'update' : 'create'} this coupon.`)
    } finally {
      setSaving(false)
    }
  }

  const toggleCoupon = async (coupon: Coupon) => {
    setBusyCouponId(coupon._id)
    setError('')
    try {
      const isActive = !coupon.isActive
      await api(`/coupons/${coupon._id}`, { method: 'PATCH', token, body: { isActive } })
      await loadCoupons()
      if (editingCouponId === coupon._id) setForm((current) => ({ ...current, isActive }))
      flash(coupon.isActive ? 'Coupon deactivated.' : 'Coupon activated.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update this coupon.')
    } finally {
      setBusyCouponId('')
    }
  }

  const deleteCoupon = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon ${coupon.code}?`)) return
    setBusyCouponId(coupon._id)
    setError('')
    try {
      await api(`/coupons/${coupon._id}`, { method: 'DELETE', token })
      await loadCoupons()
      if (editingCouponId === coupon._id) {
        setEditingCouponId('')
        setForm(emptyCouponForm())
      }
      flash('Coupon deleted.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete this coupon.')
    } finally {
      setBusyCouponId('')
    }
  }

  const editCoupon = (coupon: Coupon) => {
    setEditingCouponId(coupon._id)
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      discountAmount: String(coupon.discountAmount),
      minOrderValue: String(coupon.minOrderValue),
      expiryDate: coupon.expiryDate,
      isActive: coupon.isActive,
    })
    setError('')
  }

  const cancelEdit = () => {
    setEditingCouponId('')
    setForm(emptyCouponForm())
    setError('')
  }

  return <section className="panel settings-card coupon-management">
    <div className="settings-title"><span className="settings-icon peach"><Icon name={editingCouponId ? 'edit' : 'external'} /></span><div><h3>{editingCouponId ? 'Update coupon' : 'Create a coupon'}</h3><p>Offer a fixed discount or percentage off an order in your public menu.</p></div></div>
    <form className="coupon-form" onSubmit={(event) => void submit(event)}>
      <div className="coupon-fields">
        <label>Coupon code<input required minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,31}" value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} placeholder="e.g. SAVE20" /></label>
        <label>Discount type<select value={form.discountType} onChange={(event) => setForm((current) => ({ ...current, discountType: event.target.value === 'percentage' ? 'percentage' : 'fixed' }))}><option value="fixed">Fixed amount</option><option value="percentage">Percentage</option></select></label>
        <label>Discount amount<input required type="number" min="0.01" max={form.discountType === 'percentage' ? 100 : undefined} step="0.01" value={form.discountAmount} onChange={(event) => setForm((current) => ({ ...current, discountAmount: event.target.value }))} placeholder={form.discountType === 'percentage' ? 'e.g. 10' : 'e.g. 20.00'} /></label>
        <label>Minimum order value ({restaurant.currency})<input required type="number" min="0" step="0.01" value={form.minOrderValue} onChange={(event) => setForm((current) => ({ ...current, minOrderValue: event.target.value }))} /></label>
        <label>Expiry date<input required type="date" value={form.expiryDate} onChange={(event) => setForm((current) => ({ ...current, expiryDate: event.target.value }))} /></label>
        <label className="coupon-active-toggle"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><span><b>Active</b><small>Customers can use this coupon.</small></span></label>
      </div>
      <p className="coupon-form-note">Minimum order is checked before discount. Fixed discounts cannot reduce the order below zero. Coupons stay valid through the selected expiry date.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="coupon-form-actions">
        <button type="submit" className="button button-dark" disabled={saving}>{saving ? (editingCouponId ? 'Updating…' : 'Creating…') : editingCouponId ? 'Update coupon' : 'Create coupon'} <Icon name={editingCouponId ? 'check' : 'plus'} size={16} /></button>
        {editingCouponId && <button type="button" className="button button-quiet" disabled={saving} onClick={cancelEdit}>Cancel edit</button>}
      </div>
    </form>

    <div className="coupon-list">
      <div className="coupon-list-heading"><h4>Your coupons</h4>{!loading && <span>{coupons.length}</span>}</div>
      {loading ? <p className="coupon-list-empty">Loading coupons…</p> : coupons.length === 0 ? <p className="coupon-list-empty">No coupons yet. Create one for your customers.</p> : coupons.map((coupon) => <article className={`coupon-card ${coupon.isActive ? '' : 'coupon-card-inactive'}`} key={coupon._id}>
        <div className="coupon-card-main">
          <div><b className="coupon-card-code">{coupon.code}</b><span>{coupon.discountType === 'percentage' ? `${coupon.discountAmount}% off` : `${formatPrice(coupon.discountAmount, restaurant.currency)} off`}</span></div>
          <small>Min. order {formatPrice(coupon.minOrderValue, restaurant.currency)} · Expires {coupon.expiryDate}</small>
        </div>
        <label className="coupon-card-active"><input type="checkbox" checked={coupon.isActive} disabled={busyCouponId === coupon._id} onChange={() => void toggleCoupon(coupon)} /><span>Active</span></label>
        <div className="coupon-card-actions">
          <button type="button" className="coupon-action-button coupon-edit-button" aria-label={`Edit ${coupon.code}`} title={`Edit ${coupon.code}`} disabled={busyCouponId === coupon._id} onClick={() => editCoupon(coupon)}><Icon name="edit" size={15} /></button>
          <button type="button" className="coupon-action-button coupon-delete-button" aria-label={`Delete ${coupon.code}`} title={`Delete ${coupon.code}`} disabled={busyCouponId === coupon._id} onClick={() => void deleteCoupon(coupon)}><Icon name="trash" size={16} /></button>
        </div>
      </article>)}
    </div>
  </section>
}
