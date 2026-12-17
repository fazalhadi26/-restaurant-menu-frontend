import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, assetUrl } from '../../api'
import type { OpeningHour, OrderMethod, Restaurant, SocialLinks, Weekday } from '../../dashboard/types'
import { MENU_LANGUAGES, WEEK_DAYS } from '../../dashboard/types'
import { Icon } from '../../dashboard/ui'
import { CouponsSection } from './CouponsSection'
import { RestaurantThemePicker } from './RestaurantThemePicker'

export function RestaurantPage({ token, restaurant, publicUrl, onSave, flash }: { token: string; restaurant: Restaurant; publicUrl: string; onSave: () => Promise<void>; flash: (message: string) => void }) {
  const [form, setForm] = useState({
    name: restaurant.name,
    slug: restaurant.slug,
    about: restaurant.about || '',
    address: restaurant.address,
    whatsappNumber: restaurant.whatsappNumber,
    currency: restaurant.currency,
    orderSettings: {
      dineIn: restaurant.orderSettings?.dineIn ?? true,
      takeaway: restaurant.orderSettings?.takeaway ?? false,
      delivery: restaurant.orderSettings?.delivery ?? false,
      deliveryCharge: String(restaurant.orderSettings?.deliveryCharge ?? 0),
    },
    showUnavailable: restaurant.menuSettings?.showUnavailable || false,
    supportedLanguages: restaurant.menuSettings?.supportedLanguages || ['en'],
    theme: restaurant.menuSettings?.theme || 'garden',
    colorMode: restaurant.menuSettings?.colorMode || 'light',
    announcement: restaurant.announcement || '',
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
  const [heroImages, setHeroImages] = useState<{ file: File; previewUrl: string }[]>([])
  const [removingHeroImage, setRemovingHeroImage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const heroPreviewUrls = useRef(new Set<string>())
  const savedHeroImages = restaurant.heroImages || []
  const remainingHeroSlots = Math.max(0, 5 - savedHeroImages.length - heroImages.length)

  useEffect(() => () => {
    heroPreviewUrls.current.forEach((previewUrl) => URL.revokeObjectURL(previewUrl))
    heroPreviewUrls.current.clear()
  }, [])

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value }))
  }
  const updateSocialLink = (platform: keyof SocialLinks) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [platform]: event.target.value } }))
  }
  const updateOrderMethod = (method: OrderMethod, enabled: boolean) => {
    const orderSettings = { ...form.orderSettings, [method]: enabled }
    if (!orderSettings.dineIn && !orderSettings.takeaway && !orderSettings.delivery) {
      setError('Enable at least one order method.')
      return
    }
    setError('')
    setForm((current) => ({ ...current, orderSettings }))
  }
  const updateOpeningHour = (day: Weekday, update: Partial<OpeningHour>) => {
    setOpeningHours((current) => current.map((hours) => hours.day === day ? { ...hours, ...update } : hours))
  }
  const selectHeroImages = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    const validFiles = selectedFiles.filter((file) => allowedTypes.includes(file.type) && file.size <= 5 * 1024 * 1024)
    if (validFiles.length !== selectedFiles.length) setError('Hero images must be JPG, PNG, WebP, or GIF files up to 5 MB each.')
    else setError('')
    if (validFiles.length > remainingHeroSlots) setError(`You can add up to ${remainingHeroSlots} more hero image${remainingHeroSlots === 1 ? '' : 's'}.`)
    const filesToAdd = validFiles.slice(0, remainingHeroSlots)
    const previews = filesToAdd.map((file) => {
      const previewUrl = URL.createObjectURL(file)
      heroPreviewUrls.current.add(previewUrl)
      return { file, previewUrl }
    })
    if (previews.length) setHeroImages((current) => [...current, ...previews])
  }
  const removePendingHeroImage = (index: number) => {
    const pendingImage = heroImages[index]
    if (pendingImage) {
      URL.revokeObjectURL(pendingImage.previewUrl)
      heroPreviewUrls.current.delete(pendingImage.previewUrl)
      setHeroImages((current) => current.filter((_, currentIndex) => currentIndex !== index))
    }
  }
  const removeHeroImage = async (image: string) => {
    setRemovingHeroImage(image)
    setError('')
    try {
      await api('/restaurant/hero-images', { method: 'DELETE', token, body: { image } })
      await onSave()
      flash('Hero image removed.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not remove this hero image.')
    } finally {
      setRemovingHeroImage('')
    }
  }
  const removeLogo = async () => {
    setError('')
    try {
      await api('/restaurant/logo', { method: 'DELETE', token })
      setLogo(null)
      await onSave()
      flash('Restaurant logo removed.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not remove the restaurant logo.')
    }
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
      if (heroImages.length) {
        const body = new FormData()
        heroImages.forEach(({ file }) => body.append('images', file))
        await api('/restaurant/hero-images', { method: 'POST', token, body })
      }
      await onSave()
      flash('Restaurant profile saved.')
      heroImages.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl))
      heroPreviewUrls.current.clear()
      setHeroImages([])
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
        <RestaurantThemePicker
          theme={form.theme}
          colorMode={form.colorMode}
          onThemeChange={(theme) => setForm((current) => ({ ...current, theme }))}
          onColorModeChange={(colorMode) => setForm((current) => ({ ...current, colorMode }))}
        />
        <section className="panel settings-card">
          <div className="settings-title"><span className="settings-icon"><Icon name="bag" /></span><div><h3>Order methods</h3><p>Choose how customers can place an order from your public menu.</p></div></div>
          <div className="order-method-settings">
            {([
              ['dineIn', 'Dine-In'],
              ['takeaway', 'Takeaway'],
              ['delivery', 'Delivery'],
            ] as const).map(([method, label]) => <label key={method}>
              <input type="checkbox" checked={form.orderSettings[method]} onChange={(event) => updateOrderMethod(method, event.target.checked)} />
              <span>{label}</span>
            </label>)}
          </div>
          {form.orderSettings.delivery && <label>Delivery charge<input required type="number" min="0" step="0.01" value={form.orderSettings.deliveryCharge} onChange={(event) => setForm((current) => ({ ...current, orderSettings: { ...current.orderSettings, deliveryCharge: event.target.value } }))} /></label>}
          <p className="field-note">Dine-In is enabled by default for existing restaurants. Customers will only see the methods you enable.</p>
        </section>
        <section className="panel settings-card">
          <div className="settings-title"><span className="settings-icon"><Icon name="external" /></span><div><h3>Public menu languages</h3><p>English is always the default. Choose which languages guests can switch to.</p></div></div>
          <div className="language-options">
            {MENU_LANGUAGES.map(({ code, name }) => <label key={code}><input type="checkbox" checked={code === 'en' || form.supportedLanguages.includes(code)} disabled={code === 'en'} onChange={(event) => setForm((current) => ({ ...current, supportedLanguages: event.target.checked ? [...current.supportedLanguages, code] : current.supportedLanguages.filter((language) => language !== code) }))} /> {name}{code === 'en' && <small>Default</small>}</label>)}
          </div>
          <p className="field-note">Switching languages translates menu buttons and labels only. Your restaurant and dish content stays as entered.</p>
        </section>
        <section className="panel settings-card">
          <div className="settings-title"><span className="settings-icon peach"><Icon name="external" /></span><div><h3>Public announcement</h3><p>Share a short update that scrolls across the top of your public menu.</p></div></div>
          <label>Announcement<textarea rows={2} maxLength={240} value={form.announcement} onChange={update('announcement')} placeholder="For example: Try our new seasonal menu!" /></label>
          <p className="field-note">Leave empty to hide it. Up to 240 characters.</p>
        </section>
        <section className="panel settings-card hero-images-settings">
          <div className="settings-title"><span className="settings-icon peach"><Icon name="camera" /></span><div><h3>Public hero images</h3><p>Choose up to five photos to feature in a slider on your public menu.</p></div></div>
          <div className="hero-image-gallery">
            {savedHeroImages.map((image, index) => <div className="hero-image-tile" key={image}>
              <img src={assetUrl(image)} alt={`Public menu hero ${index + 1}`} />
              <span>Image {index + 1}</span>
              <button type="button" className="hero-image-remove" aria-label={`Remove hero image ${index + 1}`} disabled={Boolean(removingHeroImage)} onClick={() => void removeHeroImage(image)}><Icon name="trash" size={14} /></button>
            </div>)}
            {heroImages.map((image, index) => <div className="hero-image-tile hero-image-pending" key={image.previewUrl}>
              <img src={image.previewUrl} alt={`New hero image ${index + 1}`} />
              <span>Pending</span>
              <button type="button" className="hero-image-remove" aria-label={`Remove selected hero image ${index + 1}`} onClick={() => removePendingHeroImage(index)}><Icon name="close" size={14} /></button>
            </div>)}
            {remainingHeroSlots > 0 && <label className="hero-image-add">
              <Icon name="plus" size={21} />
              <b>Add photos</b>
              <small>{remainingHeroSlots} slot{remainingHeroSlots === 1 ? '' : 's'} left</small>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={busy || Boolean(removingHeroImage)} onChange={selectHeroImages} />
            </label>}
          </div>
          <p className="hero-image-note">{savedHeroImages.length + heroImages.length} of 5 images · JPG, PNG, WebP or GIF · up to 5 MB each</p>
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
        <section className="panel logo-card"><span className="eyebrow">A FAMILIAR FACE</span><h3>Your restaurant mark</h3><p>Add a logo to make the menu feel unmistakably yours.</p><div className="logo-preview">{restaurant.logo ? <img src={assetUrl(restaurant.logo)} alt="Restaurant logo" /> : <span>{restaurant.name.slice(0, 1).toUpperCase()}</span>}</div><label className="button button-outline button-wide upload-logo"><Icon name="camera" size={16} />{logo?.name || 'Upload logo'}<input type="file" accept="image/*" onChange={(event) => setLogo(event.target.files?.[0] || null)} /></label>{restaurant.logo && <button className="button button-outline button-wide" type="button" disabled={busy} onClick={() => void removeLogo()}>Remove logo</button>}</section>
        <section className="panel setting-toggle"><div><b>Show unavailable dishes</b><p>Let guests know when a favorite is sold out.</p></div><label className="switch"><input type="checkbox" checked={form.showUnavailable} onChange={update('showUnavailable')} /><span /></label></section>
      </aside>
      <div className="settings-save">{error && <div className="form-error">{error}</div>}<button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'} <Icon name="check" size={16} /></button></div>
    </form>
    <CouponsSection token={token} restaurant={restaurant} flash={flash} />
  </div>
}
