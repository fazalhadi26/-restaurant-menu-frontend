import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { api, apiGet, assetUrl } from '../../api'
import { CURRENT_YEAR, MENU_LANGUAGES, PUBLIC_MENU_THEMES } from '../../dashboard/types'
import type { Category, MenuItem, MenuLanguage, OrderMethod, PublicMenuTheme, Restaurant, RestaurantTable, Subcategory, Weekday } from '../../dashboard/types'
import { getPublicMenuCopy } from '../../dashboard/publicMenuCopy'
import { getTableLabel } from '../../dashboard/format'
import { Icon, ItemPrice, MenuThumb, Modal } from '../../dashboard/ui'
import { formatPrice, getMenuItemPrice } from '../../dashboard/format'
import gardenTheme from './themes/GardenTheme.module.css'
import bistroTheme from './themes/BistroTheme.module.css'
import studioTheme from './themes/StudioTheme.module.css'
import marketTheme from './themes/MarketTheme.module.css'
import luxeTheme from './themes/LuxeTheme.module.css'
import retroTheme from './themes/RetroTheme.module.css'
type AppliedCoupon = { couponCode: string; subtotal: number; discount: number; total: number }
type CartLine = { itemId: string; variantId: string; addonIds: string[]; quantity: number }
function getCartLineKey(itemId: string, variantId: string, addonIds: string[]) {
  return `${itemId}:${variantId}:${[...addonIds].sort().join(',')}`
}
function getConfiguredItemPrice(item: MenuItem, variantId: string, addonIds: string[]) {
  const variant = item.variants?.find((option) => option._id === variantId)
  const basePrice = variant?.price ?? (item.variants?.length
    ? Math.min(...item.variants.map((option) => option.price))
    : getMenuItemPrice(item))
  const addonsPrice = addonIds.reduce((total, addonId) => total + (item.addons?.find((option) => option._id === addonId)?.price || 0), 0)
  return basePrice + addonsPrice
}
const WEEKDAY_INDEX: Record<Weekday, number> = {
  monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5, sunday: 6,
}

function formatWeekday(day: Weekday, language: MenuLanguage) {
  const date = new Date(Date.UTC(2024, 0, 1 + WEEKDAY_INDEX[day]))
  return new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(date)
}
export function PublicMenuPage({ slug }: { slug: string }) {
  const [data, setData] = useState<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] } | null>(null)
  const [error, setError] = useState('')
  const [selectedLanguage, setSelectedLanguage] = useState<MenuLanguage>('en')
  const [activeCategory, setActiveCategory] = useState('all')
  const [heroSlideIndex, setHeroSlideIndex] = useState(0)
  const [cart, setCart] = useState<Record<string, CartLine>>({})
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null)
  const [selectedQuantity, setSelectedQuantity] = useState(1)
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([])
  const [addedItemId, setAddedItemId] = useState('')
  const [addedMessage, setAddedMessage] = useState('')
  const [cartAnimationKey, setCartAnimationKey] = useState(0)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [note, setNote] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [selectedTableId, setSelectedTableId] = useState('')
  const [selectedOrderMethod, setSelectedOrderMethod] = useState<OrderMethod>('dineIn')
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [couponError, setCouponError] = useState('')
  const [couponBusy, setCouponBusy] = useState(false)
  const [whatsappUrl, setWhatsappUrl] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const audioContext = useRef<AudioContext | null>(null)
  const addedFeedbackTimer = useRef<number | null>(null)
  const couponRequestId = useRef(0)

  useEffect(() => {
    apiGet<{ restaurant: Restaurant; categories: Category[]; subcategories: Subcategory[]; items: MenuItem[] }>(`/public/${encodeURIComponent(slug)}`)
      .then(setData)
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'This menu is not available.'))
  }, [slug])

  const heroImages = data?.restaurant.heroImages || []
  const supportedLanguages = data?.restaurant.menuSettings?.supportedLanguages || ['en']
  const language = supportedLanguages.includes(selectedLanguage) ? selectedLanguage : 'en'
  const copy = getPublicMenuCopy(language)
  const isRtl = language === 'ar' || language === 'ur' || language === 'fa'

  useEffect(() => {
    if (heroImages.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setHeroSlideIndex((current) => (current + 1) % heroImages.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [heroImages.length])

  useEffect(() => () => {
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    if (audioContext.current && audioContext.current.state !== 'closed') void audioContext.current.close()
  }, [])

  const visibleItems = useMemo(() => (data?.items || []).filter((item) => activeCategory === 'all' || item.categoryId === activeCategory), [data?.items, activeCategory])
  const cartLines = Object.values(cart)
  const cartItems = [...new Set(cartLines.map((line) => line.itemId))]
    .map((itemId) => data?.items.find((item) => item._id === itemId))
    .filter((item): item is MenuItem => Boolean(item))
  const cartQuantity = (itemId: string) => cartLines.filter((line) => line.itemId === itemId).reduce((sum, line) => sum + line.quantity, 0)
  const totalCount = cartLines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cartLines.reduce((sum, line) => {
    const item = data?.items.find((entry) => entry._id === line.itemId)
    return sum + (item ? getConfiguredItemPrice(item, line.variantId, line.addonIds) * line.quantity : 0)
  }, 0)
  const invalidateCoupon = () => {
    couponRequestId.current += 1
    setCouponBusy(false)
    setAppliedCoupon(null)
    setCouponError('')
  }
  const setQuantity = (lineKey: string, quantity: number) => {
    const currentQuantity = cart[lineKey]?.quantity || 0
    setCheckoutError('')
    setWhatsappUrl('')
    invalidateCoupon()
    setCart((current) => {
      const next = { ...current }
      if (quantity <= 0) delete next[lineKey]
      else if (next[lineKey]) next[lineKey] = { ...next[lineKey], quantity }
      return next
    })
    if (quantity !== currentQuantity) playCartSound(quantity > currentQuantity ? 'add' : 'remove')
  }
  const getCartAudioContext = () => {
    if (typeof window.AudioContext === 'undefined') return
    let context = audioContext.current
    try {
      if (!context || context.state === 'closed') {
        context = new window.AudioContext()
        audioContext.current = context
      }
    } catch (soundError) {
      console.warn('Could not initialize the cart sound.', soundError)
      return
    }
    return context
  }
  const prepareCartAudio = () => {
    const context = getCartAudioContext()
    if (context && context.state !== 'running') {
      void context.resume().catch((soundError: unknown) => {
        console.warn('Could not prepare the cart sound.', soundError)
      })
    }
  }
  const playCartSound = (action: 'add' | 'remove') => {
    const context = getCartAudioContext()
    if (!context) return

    const playTone = () => {
      const start = context.currentTime + 0.01
      const frequencies = action === 'add' ? [660, 880] : [520, 390]
      frequencies.forEach((frequency, index) => {
        const noteStart = start + index * 0.085
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, noteStart)
        gain.gain.setValueAtTime(0.0001, noteStart)
        gain.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.13)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(noteStart)
        oscillator.stop(noteStart + 0.14)
      })
    }

    if (context.state === 'running') {
      playTone()
      return
    }

    const resumePromise = context.resume()
    playTone()
    void resumePromise.catch((soundError: unknown) => {
      console.warn('Could not play the cart sound.', soundError)
    })
  }
  const updateCartItem = (item: MenuItem, variantId: string, addonIds: string[], quantity: number, mode: 'add' | 'set' = 'add') => {
    const lineKey = getCartLineKey(item._id, variantId, addonIds)
    const currentQuantity = cart[lineKey]?.quantity || 0
    const otherQuantity = cartQuantity(item._id) - currentQuantity
    const availableQuantity = Math.max(0, 99 - otherQuantity)
    const nextQuantity = mode === 'set' ? Math.min(quantity, availableQuantity) : Math.min(currentQuantity + quantity, availableQuantity)
    if (nextQuantity === currentQuantity) return
    setCheckoutError('')
    setWhatsappUrl('')
    invalidateCoupon()
    setCart((current) => ({
      ...current,
      [lineKey]: { itemId: item._id, variantId, addonIds: [...addonIds].sort(), quantity: nextQuantity },
    }))
    setCartAnimationKey((current) => current + 1)
    setAddedItemId(lineKey)
    setAddedMessage(mode === 'set' && currentQuantity > 0
      ? `${item.name} ${copy.quantityUpdated} ${quantity}`
      : `${quantity} ${quantity === 1 ? copy.addPortion : copy.addPortions} ${item.name} ${copy.added}`)
    if (addedFeedbackTimer.current !== null) window.clearTimeout(addedFeedbackTimer.current)
    addedFeedbackTimer.current = window.setTimeout(() => {
      setAddedItemId('')
      setAddedMessage('')
      addedFeedbackTimer.current = null
    }, 1400)
    if (nextQuantity !== currentQuantity) playCartSound(nextQuantity > currentQuantity ? 'add' : 'remove')
  }
  const openItem = (item: MenuItem) => {
    const existing = cartLines.find((line) => line.itemId === item._id)
    setSelectedQuantity(existing?.quantity || 1)
    setSelectedVariantId(existing?.variantId || '')
    setSelectedAddonIds(existing?.addonIds || [])
    setSelectedItem(item)
  }
  const addItemFromCard = (item: MenuItem) => {
    if (item.variants?.length || item.addons?.length) {
      openItem(item)
      return
    }
    updateCartItem(item, '', [], 1)
  }

  if (error) return <div className="public-error"><span className="brand-mark"><Icon name="leaf" /></span><h1>{copy.notFound}</h1><p>{error}</p></div>
  if (!data) return <div className="public-loading" lang={language} dir={isRtl ? 'rtl' : 'ltr'}><span className="spinner" /> {copy.loading}</div>
  const { restaurant, categories } = data
  const tables: RestaurantTable[] = restaurant.tables || []
  const scannedTableId = new URLSearchParams(window.location.search).get('table') || ''
  const scannedTable = tables.find((table) => table._id === scannedTableId)
  const invalidScannedTable = Boolean(scannedTableId) && !scannedTable
  const requestedTheme = restaurant.menuSettings?.theme
  const theme = PUBLIC_MENU_THEMES.find((option) => option.id === requestedTheme)?.id ?? 'garden'
  const themeClasses: Record<PublicMenuTheme, string> = {
    garden: gardenTheme.root,
    bistro: bistroTheme.root,
    studio: studioTheme.root,
    market: marketTheme.root,
    luxe: luxeTheme.root,
    retro: retroTheme.root,
  }
  const colorMode = restaurant.menuSettings?.colorMode === 'dark' ? 'dark' : 'light'
  const orderSettings = restaurant.orderSettings ?? { dineIn: true, takeaway: false, delivery: false, deliveryCharge: 0 }
  const enabledOrderMethods = [
    { value: 'dineIn' as const, label: copy.dineIn, enabled: orderSettings.dineIn },
    { value: 'takeaway' as const, label: copy.takeaway, enabled: orderSettings.takeaway },
    { value: 'delivery' as const, label: copy.delivery, enabled: orderSettings.delivery },
  ].filter((method) => method.enabled)
  const activeOrderMethod = enabledOrderMethods.some(({ value }) => value === selectedOrderMethod)
    ? selectedOrderMethod
    : enabledOrderMethods[0]?.value || 'dineIn'
  const orderTableId = activeOrderMethod === 'dineIn' ? scannedTable?._id || selectedTableId : ''
  const deliveryFee = activeOrderMethod === 'delivery' ? Number(orderSettings.deliveryCharge) || 0 : 0
  const total = Math.max(0, subtotal - (appliedCoupon?.discount || 0)) + deliveryFee
  const socialProfiles = [
    { platform: 'instagram' as const, label: 'Instagram', url: restaurant.socialLinks?.instagram },
    { platform: 'facebook' as const, label: 'Facebook', url: restaurant.socialLinks?.facebook },
    { platform: 'tiktok' as const, label: 'TikTok', url: restaurant.socialLinks?.tiktok },
  ].filter((profile) => profile.url)
  const contactPhone = restaurant.whatsappNumber.replace(/[^\d+]/g, '')
  const applyCoupon = async () => {
    const code = couponCode.trim()
    if (!code) {
      setCouponError('Enter a coupon code.')
      return
    }
    const requestId = ++couponRequestId.current
    setCouponBusy(true)
    setCouponError('')
    try {
      const result = await api<AppliedCoupon>(`/public/${encodeURIComponent(slug)}/coupon`, {
        method: 'POST',
        body: {
          couponCode: code,
          items: cartLines.map(({ itemId, variantId, addonIds, quantity }) => ({ itemId, variantId: variantId || undefined, addonIds, quantity })),
        },
      })
      if (requestId === couponRequestId.current) {
        setCouponCode(result.couponCode)
        setAppliedCoupon(result)
      }
    } catch (requestError) {
      if (requestId === couponRequestId.current) setCouponError(requestError instanceof Error ? requestError.message : 'Could not apply this coupon.')
    } finally {
      if (requestId === couponRequestId.current) setCouponBusy(false)
    }
  }
  const removeCoupon = () => {
    invalidateCoupon()
    setCouponCode('')
  }
  const placeOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')
    setWhatsappUrl('')
    if (activeOrderMethod === 'dineIn' && invalidScannedTable) {
      setCheckoutError('This table QR code is no longer active. Please use the main menu QR code or ask staff for a current code.')
      return
    }
    if (activeOrderMethod === 'dineIn' && tables.length > 0 && !orderTableId) {
      setCheckoutError('Choose a table before placing a dine-in order.')
      return
    }
    const popup = window.open('about:blank', '_blank')
    if (popup) popup.opener = null
    setCheckoutBusy(true)
    try {
      const result = await api<{ whatsappUrl: string }>(`/public/${encodeURIComponent(slug)}/order-message`, {
        method: 'POST',
        body: {
          customerName,
          customerPhone,
          note,
          orderMethod: activeOrderMethod,
          deliveryAddress,
          tableId: orderTableId || undefined,
          couponCode: appliedCoupon?.couponCode || '',
          items: cartLines.map(({ itemId, variantId, addonIds, quantity }) => ({ itemId, variantId: variantId || undefined, addonIds, quantity })),
        },
      })
      setWhatsappUrl(result.whatsappUrl)
      if (popup) popup.location.href = result.whatsappUrl
      else setCheckoutError('Your browser blocked the new tab. Use the link below to continue.')
    } catch (requestError) {
      popup?.close()
      setCheckoutError(requestError instanceof Error ? requestError.message : 'Could not prepare your WhatsApp order.')
    } finally {
      setCheckoutBusy(false)
    }
  }

  return <main className={`public-menu ${themeClasses[theme]}`} data-color-mode={colorMode} lang={language} dir={isRtl ? 'rtl' : 'ltr'} onPointerDownCapture={prepareCartAudio} onKeyDownCapture={(event) => {
    if (event.key === 'Enter' || event.key === ' ') prepareCartAudio()
  }}>
    <header className="public-header"><a className="public-brand" href="#">{restaurant.logo ? <img className="public-header-logo" src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} /> : <span className="public-brand-name">{restaurant.name}</span>}</a><span className="public-header-note">{copy.headerNote}</span><div className="public-header-actions">{supportedLanguages.length > 1 && <div className="public-language-select"><select aria-label={copy.language} value={language} onChange={(event) => { const selected = MENU_LANGUAGES.find(({ code }) => code === event.currentTarget.value); if (selected) setSelectedLanguage(selected.code) }}>{MENU_LANGUAGES.filter(({ code }) => supportedLanguages.includes(code)).map(({ code, name }) => <option key={code} value={code}>{name}</option>)}</select></div>}<button key={cartAnimationKey} className={`public-cart-button ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><Icon name="bag" size={17} /> {copy.order} <span>{totalCount}</span></button></div></header>
    {restaurant.announcement && <div className="public-announcement" role="status"><div className="public-announcement-track"><span dir="auto">{restaurant.announcement}</span><span aria-hidden="true" dir="auto">{restaurant.announcement}</span></div></div>}
    {scannedTable && <div className="public-table-banner" role="status">Dine-In · {getTableLabel(scannedTable)}</div>}
    {invalidScannedTable && <div className="public-table-banner invalid" role="alert">This table QR code is no longer active. Please ask staff for a current code.</div>}
    {heroImages.length > 0 && <section className="public-hero-carousel" role="region" aria-label={`${restaurant.name} featured photos`} aria-roledescription="carousel">
      {heroImages.map((image, index) => <div className={`public-hero-slide ${index === heroSlideIndex ? 'active' : ''}`} key={image} aria-hidden={index !== heroSlideIndex}>
        <img src={assetUrl(image)} alt={`${restaurant.name} featured photo ${index + 1}`} />
      </div>)}
      {heroImages.length > 1 && <>
        <button type="button" className="public-hero-arrow previous" aria-label={copy.previousPhoto} onClick={() => setHeroSlideIndex((current) => (current - 1 + heroImages.length) % heroImages.length)}>‹</button>
        <button type="button" className="public-hero-arrow next" aria-label={copy.nextPhoto} onClick={() => setHeroSlideIndex((current) => (current + 1) % heroImages.length)}>›</button>
        <div className="public-hero-dots" role="group" aria-label={copy.choosePhoto}>
          {heroImages.map((image, index) => <button type="button" key={image} className={index === heroSlideIndex ? 'active' : ''} aria-label={`${copy.showPhoto} ${index + 1}`} aria-pressed={index === heroSlideIndex} onClick={() => setHeroSlideIndex(index)} />)}
        </div>
      </>}
    </section>}
    <div className="public-menu-content">
      <div className="public-category-tabs"><button className={activeCategory === 'all' ? 'active' : ''} onClick={() => setActiveCategory('all')}>{copy.everything}</button>{categories.map((category) => <button key={category._id} className={activeCategory === category._id ? 'active' : ''} onClick={() => setActiveCategory(category._id)}>{category.name}</button>)}</div>
      {visibleItems.length === 0 ? <div className="public-empty"><Icon name="leaf" size={25} /><h3>{copy.emptyTitle}</h3><p>{copy.emptyText}</p></div> : <div className="public-items-grid">{visibleItems.map((item) => {
        return <article className={`public-item ${!item.isAvailable ? 'public-unavailable' : ''} ${item.discountedPrice != null ? 'public-item-discounted' : ''}`} key={item._id}>
          <button type="button" className="public-item-open" aria-label={`${item.name}${item.isAvailable ? '' : `, ${copy.unavailable}`}`} onClick={() => openItem(item)} />
          <div className="public-item-photo">
            <MenuThumb item={item} large />
            <button type="button" className="public-item-cart" aria-label={`${copy.addOne} ${item.name}`} title={`${copy.addOne} ${item.name}`} disabled={!item.isAvailable || cartQuantity(item._id) >= 99} onClick={(event) => { event.stopPropagation(); addItemFromCard(item) }}>
              <Icon name="plus" size={20} />
            </button>
          </div>
          <div className="public-item-copy">
            <h3>{item.name}</h3>
            {item.variants?.length ? <span className="public-item-price-display"><b>From {formatPrice(Math.min(...item.variants.map((variant) => variant.price)), restaurant.currency)}</b></span> : <ItemPrice item={item} currency={restaurant.currency} className="public-item-price-display" />}
            {item.description && <p className="public-item-description">{item.description}</p>}
          </div>
          {cartQuantity(item._id) > 0 && <div className="item-quantity"><span>{copy.inOrder}</span><div className="quantity-controls"><button type="button" onClick={() => { const line = cartLines.find((entry) => entry.itemId === item._id); if (line) setQuantity(getCartLineKey(line.itemId, line.variantId, line.addonIds), line.quantity - 1) }} aria-label={`${copy.removeOne} ${item.name}`}><Icon name="minus" size={14} /></button><b>{cartQuantity(item._id)}</b><button type="button" disabled={cartQuantity(item._id) >= 99} onClick={() => { const line = cartLines.find((entry) => entry.itemId === item._id); if (line) updateCartItem(item, line.variantId, line.addonIds, 1) }} aria-label={`${copy.addOne} ${item.name}`}><Icon name="plus" size={14} /></button></div></div>}
        </article>
      })}</div>}
    </div>
    <footer className="public-footer">
      <div className="public-footer-main">
        <section className="public-footer-about">
          <div className="public-footer-heading">{restaurant.logo ? <img src={assetUrl(restaurant.logo)} alt={`${restaurant.name} logo`} /> : <span className="brand-mark"><Icon name="leaf" size={19} /></span>}<h2>{restaurant.name}</h2></div>
          {restaurant.about && <p>{restaurant.about}</p>}
        </section>
        {(contactPhone || restaurant.address || socialProfiles.length > 0) && <section className="public-footer-contact">
          <h3>{copy.contact}</h3>
          {contactPhone && <a href={`tel:${contactPhone}`}><Icon name="phone" size={16} /><span>{restaurant.whatsappNumber}</span></a>}
          {restaurant.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.address)}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} /><span>{restaurant.address}</span></a>}
          {socialProfiles.length > 0 && <div className="public-social-links" aria-label={copy.social}>{socialProfiles.map((profile) => <a key={profile.platform} href={profile.url} target="_blank" rel="noreferrer" aria-label={profile.label} title={profile.label}><Icon name={profile.platform} size={17} /></a>)}</div>}
        </section>}
        {restaurant.openingHours && restaurant.openingHours.length > 0 && <section className="public-footer-hours">
          <h3><Icon name="clock" size={16} /> {copy.hours}</h3>
          <ul>{restaurant.openingHours.map((hours) => <li key={hours.day}><span>{formatWeekday(hours.day, language)}</span><b>{hours.isClosed ? copy.closed : `${hours.open} – ${hours.close}`}</b></li>)}</ul>
        </section>}
      </div>
      <div className="public-footer-bottom">© {CURRENT_YEAR} {restaurant.name}</div>
    </footer>
    {addedMessage && <div className="cart-added-toast" role="status" aria-live="polite"><Icon name="check" size={16} />{addedMessage}</div>}
    {selectedItem && <Modal title={selectedItem.name} subtitle="" className="public-item-dialog" showHeading={false} ariaLabel={selectedItem.name} onClose={() => setSelectedItem(null)}>
      <div className="public-item-modal">
        <div className="item-sheet-grabber" />
        <div className="public-item-modal-photo"><MenuThumb item={selectedItem} large /><button type="button" className="public-item-modal-close" onClick={() => setSelectedItem(null)} aria-label={copy.closeDetails}><Icon name="close" size={18} /></button></div>
        <div className="public-item-modal-content">
          <div className="public-item-modal-heading">
            <div><span className="eyebrow">{categories.find((category) => category._id === selectedItem.categoryId)?.name || copy.menuItem}</span><h2>{selectedItem.name}</h2></div>
            <span className="public-item-modal-price-display"><b>{selectedItem.variants?.length && !selectedVariantId ? 'From ' : ''}{formatPrice(getConfiguredItemPrice(selectedItem, selectedVariantId, selectedAddonIds), restaurant.currency)}</b></span>
          </div>
          <p>{selectedItem.description || copy.madeFresh}</p>
          {!!selectedItem.variants?.length && <fieldset className="public-item-options">
            <legend>Choose a variant <span className="optional">Required</span></legend>
            {selectedItem.variants.map((variant) => <label className="public-item-option" key={variant._id}>
              <input type="radio" name={`variant-${selectedItem._id}`} value={variant._id} checked={selectedVariantId === variant._id} onChange={() => setSelectedVariantId(variant._id)} />
              <span>{variant.name}</span><b>{formatPrice(variant.price, restaurant.currency)}</b>
            </label>)}
          </fieldset>}
          {!!selectedItem.addons?.length && <fieldset className="public-item-options">
            <legend>Add-ons <span className="optional">Optional · choose any</span></legend>
            {selectedItem.addons.map((addon) => <label className="public-item-option" key={addon._id}>
              <input type="checkbox" checked={selectedAddonIds.includes(addon._id)} onChange={(event) => setSelectedAddonIds((current) => event.target.checked ? [...current, addon._id] : current.filter((id) => id !== addon._id))} />
              <span>{addon.name}</span><b>+{formatPrice(addon.price, restaurant.currency)}</b>
            </label>)}
          </fieldset>}
          <div className="public-item-modal-quantity-row">
            <span>{copy.quantity}</span>
            <div className="public-item-modal-quantity" aria-label={copy.quantity}>
              <button type="button" disabled={selectedQuantity <= 1} onClick={() => setSelectedQuantity((quantity) => quantity - 1)} aria-label={`${copy.decrease} ${selectedItem.name}`}><Icon name="minus" size={18} /></button>
              <span aria-live="polite">{selectedQuantity}</span>
              <button type="button" disabled={selectedQuantity >= 99} onClick={() => setSelectedQuantity((quantity) => Math.min(99, quantity + 1))} aria-label={copy.increase}><Icon name="plus" size={18} /></button>
            </div>
          </div>
          <button key={cartAnimationKey} className={`button public-item-add ${addedItemId === getCartLineKey(selectedItem._id, selectedVariantId, selectedAddonIds) ? 'item-added' : ''}`} disabled={!selectedItem.isAvailable || (!!selectedItem.variants?.length && !selectedVariantId) || selectedQuantity > 99 - cartQuantity(selectedItem._id) + (cart[getCartLineKey(selectedItem._id, selectedVariantId, selectedAddonIds)]?.quantity || 0)} onClick={() => { updateCartItem(selectedItem, selectedVariantId, selectedAddonIds, selectedQuantity, 'set'); setSelectedItem(null) }}>
            {selectedItem.isAvailable ? `${copy.addToCart} - ${formatPrice(getConfiguredItemPrice(selectedItem, selectedVariantId, selectedAddonIds) * selectedQuantity, restaurant.currency)}` : copy.unavailableButton}
          </button>
        </div>
      </div>
    </Modal>}
    {totalCount > 0 && <button key={cartAnimationKey} className={`cart-float ${cartAnimationKey ? 'cart-bump' : ''}`} onClick={() => setCartOpen(true)}><span><Icon name="bag" size={19} /> {copy.order} <i>{totalCount}</i></span><b>{formatPrice(total, restaurant.currency)}</b><Icon name="arrow" size={17} /></button>}
    {cartOpen && (
      <div className="drawer-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setCartOpen(false) }}>
        <aside className="cart-drawer">
          <div className="drawer-heading">
            <div><span className="eyebrow">{copy.goodChoice}</span><h2>{copy.order}</h2></div>
            <button className="icon-button" onClick={() => setCartOpen(false)} aria-label={copy.closeOrder}><Icon name="close" /></button>
          </div>
          {cartItems.length === 0 ? (
            <div className="cart-empty"><Icon name="bag" size={30} /><p>{copy.orderBlank}</p></div>
          ) : (
            <>
              <div className="cart-lines">
                {cartLines.map((line) => {
                  const item = data.items.find((entry) => entry._id === line.itemId)
                  if (!item) return null
                  const lineKey = getCartLineKey(line.itemId, line.variantId, line.addonIds)
                  const optionNames = [item.variants?.find((option) => option._id === line.variantId)?.name, ...line.addonIds.map((id) => item.addons?.find((option) => option._id === id)?.name)].filter(Boolean)
                  return <div className="cart-line" key={lineKey}>
                    <MenuThumb item={item} />
                    <div className="cart-line-info">
                      <b>{item.name}</b>
                      {optionNames.length > 0 && <small>{optionNames.join(' · ')}</small>}
                      <span>{formatPrice(getConfiguredItemPrice(item, line.variantId, line.addonIds) * line.quantity, restaurant.currency)}</span>
                      <div className="quantity-controls">
                        <button type="button" onClick={() => setQuantity(lineKey, line.quantity - 1)} aria-label={`${line.quantity === 1 ? copy.removeOne : copy.decrease} ${item.name}`}><Icon name={line.quantity === 1 ? 'trash' : 'minus'} size={13} /></button>
                        <span>{line.quantity}</span>
                        <button type="button" disabled={cartQuantity(item._id) >= 99} onClick={() => setQuantity(lineKey, line.quantity + 1)} aria-label={copy.increase}><Icon name="plus" size={13} /></button>
                      </div>
                    </div>
                  </div>
                })}
              </div>
              <form className="cart-checkout-form" onSubmit={(event) => void placeOrder(event)}>
                <div className="order-method-field">
                  <span>{copy.orderMethod}</span>
                  <div className="order-method-options" role="group" aria-label={copy.orderMethod}>
                    {enabledOrderMethods.map(({ value, label }) => <button type="button" key={value} className={activeOrderMethod === value ? 'active' : ''} aria-pressed={activeOrderMethod === value} onClick={() => { setSelectedOrderMethod(value); setCheckoutError(''); setWhatsappUrl('') }}>{label}</button>)}
                  </div>
                </div>
                {activeOrderMethod === 'dineIn' && tables.length > 0 && !scannedTableId && <label className="note-field table-select-field">Table
                  <select required value={selectedTableId} onChange={(event) => { setSelectedTableId(event.target.value); setCheckoutError(''); setWhatsappUrl('') }}>
                    <option value="">Choose your table</option>
                    {tables.slice().sort((a, b) => getTableLabel(a).localeCompare(getTableLabel(b), undefined, { numeric: true, sensitivity: 'base' })).map((table) => <option key={table._id} value={table._id}>{getTableLabel(table)}</option>)}
                  </select>
                </label>}
                {activeOrderMethod === 'delivery' && <label className="note-field delivery-address-field">{copy.deliveryAddress}
                  <input required minLength={3} autoComplete="street-address" maxLength={300} value={deliveryAddress} onChange={(event) => { setDeliveryAddress(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.deliveryAddress} />
                </label>}
                {restaurant.hasActiveCoupons && <div className="coupon-entry">
                  <label className="note-field coupon-code-field">{copy.couponCode}
                    <div className="coupon-code-row">
                      <input value={couponCode} maxLength={32} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); invalidateCoupon() }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void applyCoupon() } }} placeholder={copy.couponPlaceholder} />
                      <button type="button" className="button button-outline coupon-apply-button" disabled={couponBusy || !couponCode.trim()} onClick={() => void applyCoupon()}>{couponBusy ? copy.applyingCoupon : copy.applyCoupon}</button>
                    </div>
                  </label>
                  {couponError && <div className="form-error" role="alert">{couponError}</div>}
                  {appliedCoupon && <div className="coupon-applied" role="status"><span>{copy.couponApplied}: <b>{appliedCoupon.couponCode}</b></span><button type="button" aria-label={copy.removeCoupon} title={copy.removeCoupon} onClick={removeCoupon}><Icon name="close" size={15} /></button></div>}
                </div>}
                {appliedCoupon || activeOrderMethod === 'delivery' ? <div className="order-price-summary">
                  <div><span>{copy.subtotal}</span><b>{formatPrice(subtotal, restaurant.currency)}</b></div>
                  {appliedCoupon && <div className="coupon-saving"><span>{copy.couponDiscount} ({appliedCoupon.couponCode})</span><b>−{formatPrice(appliedCoupon.discount, restaurant.currency)}</b></div>}
                  {activeOrderMethod === 'delivery' && <div><span>{copy.deliveryCharge}</span><b>{formatPrice(deliveryFee, restaurant.currency)}</b></div>}
                  <div className="cart-total"><span>{copy.total}</span><b>{formatPrice(total, restaurant.currency)}</b></div>
                </div> : <div className="cart-total"><span>{copy.total}</span><b>{formatPrice(total, restaurant.currency)}</b></div>}
                <label className="note-field">{copy.name}<input required autoComplete="name" maxLength={80} value={customerName} onChange={(event) => { setCustomerName(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.namePlaceholder} /></label>
                <label className="note-field">{copy.phone}<input required type="tel" autoComplete="tel" maxLength={24} value={customerPhone} onChange={(event) => { setCustomerPhone(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder="+974 5555 5555" /></label>
                <label className="note-field">{copy.kitchenNote} <span className="optional">{copy.optional}</span><textarea rows={2} maxLength={300} value={note} onChange={(event) => { setNote(event.target.value); setCheckoutError(''); setWhatsappUrl('') }} placeholder={copy.notePlaceholder} /></label>
                <p className="whatsapp-note">{copy.whatsappNote}</p>
                {checkoutError && <div className="form-error" role="alert">{checkoutError}</div>}
                {whatsappUrl && <a className="whatsapp-fallback" href={whatsappUrl} target="_blank" rel="noreferrer">{copy.openWhatsapp}</a>}
                <button type="submit" className="button button-dark button-wide" disabled={checkoutBusy || !restaurant.whatsappNumber}>
                  {checkoutBusy ? copy.preparing : restaurant.whatsappNumber ? copy.continueWhatsapp : copy.noWhatsapp} <Icon name="phone" size={16} />
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    )}
  </main>
}

