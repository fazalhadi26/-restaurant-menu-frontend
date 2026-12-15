import { useEffect, useState } from 'react'
import { apiBlob } from '../../api'
import type { Restaurant } from '../../dashboard/types'
import { Icon } from '../../dashboard/ui'

export function QrPage({ token, restaurant, publicUrl }: { token: string; restaurant: Restaurant; publicUrl: string }) {
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let objectUrl = ''
    apiBlob('/restaurant/qr', token).then((blob) => {
      objectUrl = URL.createObjectURL(blob)
      if (active) setImageUrl(objectUrl)
      else URL.revokeObjectURL(objectUrl)
    }).catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Could not make your QR code.'))
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [publicUrl, restaurant.slug, token])

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">THE SHORTEST ROUTE TO SOMETHING GOOD</span><h1>Your QR code</h1><p>Put it on the table. Let the menu do the rest.</p></div>
    <div className="qr-layout">
      <section className="panel qr-preview-card"><div className="qr-paper">{imageUrl ? <img src={imageUrl} alt={`QR code for ${restaurant.name} menu`} /> : error ? <div className="qr-error">{error}</div> : <span className="spinner" />}</div><div className="qr-caption"><span className="brand-mark"><Icon name="leaf" size={15} /></span><b>{restaurant.name}</b><small>SCAN TO EXPLORE OUR MENU</small></div></section>
      <section className="qr-details"><span className="eyebrow">READY WHEN YOU ARE</span><h2>One little code.<br />A whole menu.</h2><p>Your code opens the latest version of your menu. Update a price, add a seasonal special — the link stays the same.</p><div className="qr-url"><Icon name="external" size={16} /><span>{publicUrl}</span></div>{imageUrl && <a className="button button-dark" href={imageUrl} download={`${restaurant.slug}-menu-qr.png`}>Download your QR code <Icon name="arrow" size={16} /></a>}<div className="qr-tip"><span>✳</span><p><b>A little printing tip</b><br />For the happiest scans, print at least 3 cm wide and leave a little white space around the code.</p></div></section>
    </div>
  </div>
}
