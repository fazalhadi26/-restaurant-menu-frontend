import { useState, type FormEvent } from 'react'
import { api, assetUrl } from '../../api'
import type { OpeningHour, Restaurant, SocialLinks, Weekday } from '../../dashboard/types'
import { WEEK_DAYS } from '../../dashboard/types'
import { Icon } from '../../dashboard/ui'

export function RestaurantPage({ token, restaurant, publicUrl, onSave, flash }: { token: string; restaurant: Restaurant; publicUrl: string; onSave: () => Promise<void>; flash: (message: string) => void }) {
  const [form, setForm] = useState({
    name: restaurant.name,
    slug: restaurant.slug,
    about: restaurant.about || '',
    address: restaurant.address,
    whatsappNumber: restaurant.whatsappNumber,
    currency: restaurant.currency,
    showUnavailable: restaurant.menuSettings?.showUnavailable || false,
    socialLinks: {
      instagram: restaurant.socialLinks?.instagram || '',
      facebook: restaurant.socialLinks?.facebook || '',
      tiktok: restaurant.socialLinks?.tiktok || '',
    },
  })
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(() => WEEK_DAYS.map(({ id }) => (
    restaurant.openingHours?.find((hours) => hours.day === id) || { day: id, isClosed: true, open: '09:00', close: '17:00' }
  )))
  const [hoursEnabled, setHoursEnabled] = useState(Boolean(restaurant.openingHours?.length))
  const [logo, setLogo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value }))
  }
  const updateSocialLink = (platform: keyof SocialLinks) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [platform]: event.target.value } }))
  }
  const updateOpeningHour = (day: Weekday, update: Partial<OpeningHour>) => {
    setOpeningHours((current) => current.map((hours) => hours.day === day ? { ...hours, ...update } : hours))
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/restaurant', {
        method: 'PUT',
        token,
        body: { ...form, openingHours: hoursEnabled ? openingHours : [] },
      })
      if (logo) {
        const body = new FormData()
        body.set('image', logo)
        await api('/restaurant/logo', { method: 'POST', token, body })
      }
      await onSave()
      flash('Restaurant profile saved.')
      setLogo(null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your profile.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">THE PLACE BEHIND THE MENU</span><h1>Your restaurant</h1><p>Give guests a warm welcome before they even arrive.</p></div>
    <form className="settings-layout" onSubmit={(event) => void submit(event)}>
      <div className="settings-main">
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon"><Icon name="store" /></span><div><h3>The essentials</h3><p>Your name, your place, your way.</p></div></div>
          <div className="settings-fields"><label>Restaurant name<input required maxLength={100} value={form.name} onChange={update('name')} /></label><label>About your restaurant<textarea rows={3} maxLength={600} value={form.about} onChange={update('about')} placeholder="Tell guests what makes your restaurant special." /></label><label>Address / location<textarea rows={2} maxLength={300} value={form.address} onChange={update('address')} placeholder="Street, neighborhood, city" /></label><div className="form-row"><label>WhatsApp / contact number<input value={form.whatsappNumber} onChange={update('whatsappNumber')} placeholder="+974 5555 5555" /></label><label>Currency<select value={form.currency} onChange={update('currency')}><option>QAR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option><option>SAR</option><option>KWD</option></select></label></div></div>
        </section>
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon peach"><Icon name="external" /></span><div><h3>Social media</h3><p>Add the social profiles guests can find you on.</p></div></div>
          <div className="settings-fields"><label>Instagram<input type="url" maxLength={300} value={form.socialLinks.instagram} onChange={updateSocialLink('instagram')} placeholder="https://instagram.com/yourrestaurant" /></label><label>Facebook<input type="url" maxLength={300} value={form.socialLinks.facebook} onChange={updateSocialLink('facebook')} placeholder="https://facebook.com/yourrestaurant" /></label><label>TikTok<input type="url" maxLength={300} value={form.socialLinks.tiktok} onChange={updateSocialLink('tiktok')} placeholder="https://tiktok.com/@yourrestaurant" /></label></div>
        </section>
        <section className="panel settings-card opening-hours-card"><div className="settings-title"><span className="settings-icon"><Icon name="clock" /></span><div><h3>Opening hours</h3><p>Set the hours and closed days shown in your public menu.</p></div></div>
          <label className="hours-enabled-toggle"><span><b>Show opening hours in the menu footer</b><small>Choose the schedule for each day of the week.</small></span><input type="checkbox" checked={hoursEnabled} onChange={(event) => setHoursEnabled(event.target.checked)} /></label>
          {hoursEnabled && <div className="opening-hours-list">{openingHours.map((hours) => <div className="opening-hours-row" key={hours.day}><b className="opening-hours-day">{WEEK_DAYS.find(({ id }) => id === hours.day)?.label}</b><label className="opening-time-field"><span>Opens</span><input type="time" value={hours.open} disabled={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { open: event.target.value })} /></label><label className="opening-time-field"><span>Closes</span><input type="time" value={hours.close} disabled={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { close: event.target.value })} /></label><label className="opening-closed-toggle"><input type="checkbox" checked={hours.isClosed} onChange={(event) => updateOpeningHour(hours.day, { isClosed: event.target.checked })} /> Closed</label></div>)}</div>}
        </section>
        <section className="panel settings-card"><div className="settings-title"><span className="settings-icon peach"><Icon name="external" /></span><div><h3>Your public menu link</h3><p>This is the address your QR code opens.</p></div></div>
          <label>Menu URL<input required value={form.slug} onChange={update('slug')} /></label><p className="field-note">Changing this link means your QR code needs to be reprinted.</p><div className="slug-preview"><span>{publicUrl.split('/menu/')[0]}/menu/</span><b>{form.slug || 'your-menu'}</b></div>
        </section>
      </div>
      <aside className="settings-side">
        <section className="panel logo-card"><span className="eyebrow">A FAMILIAR FACE</span><h3>Your restaurant mark</h3><p>Add a logo to make the menu feel unmistakably yours.</p><div className="logo-preview">{restaurant.logo ? <img src={assetUrl(restaurant.logo)} alt="Restaurant logo" /> : <span>{restaurant.name.slice(0, 1).toUpperCase()}</span>}</div><label className="button button-outline button-wide upload-logo"><Icon name="camera" size={16} />{logo?.name || 'Upload logo'}<input type="file" accept="image/*" onChange={(event) => setLogo(event.target.files?.[0] || null)} /></label></section>
        <section className="panel setting-toggle"><div><b>Show unavailable dishes</b><p>Let guests know when a favorite is sold out.</p></div><label className="switch"><input type="checkbox" checked={form.showUnavailable} onChange={update('showUnavailable')} /><span /></label></section>
      </aside>
      <div className="settings-save">{error && <div className="form-error">{error}</div>}<button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'} <Icon name="check" size={16} /></button></div>
    </form>
  </div>
}
