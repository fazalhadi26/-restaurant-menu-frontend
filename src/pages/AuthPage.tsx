import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { User } from '../dashboard/types'
import { Icon } from '../dashboard/ui'
export function AuthPage({ onAuthenticated }: { onAuthenticated: (token: string, user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup')
  const [form, setForm] = useState({ name: '', email: '', password: '', restaurantName: '', slug: '', whatsappNumber: '', address: '', currency: 'QAR' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value, ...(key === 'restaurantName' && !current.slug ? { slug: slugFromName(value) } : {}) }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api<{ token: string; user: User }>('/auth/' + mode, {
        method: 'POST',
        body: mode === 'signup' ? form : { email: form.email, password: form.password },
      })
      onAuthenticated(result.token, result.user)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to continue.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-image">
        <div className="auth-brand"><span className="brand-mark"><Icon name="leaf" size={20} /></span> thyme<span>.</span></div>
        <div className="auth-story">
          <span className="eyebrow light">YOUR MENU, REIMAGINED</span>
          <h1>A little more<br /><em>you</em> in every bite.</h1>
          <p>One scan to a better table experience. Build a menu that feels like your restaurant.</p>
          <div className="auth-note"><span className="mini-qr">▦</span><span>Scan. Discover. Enjoy.<small>A simple menu, made personal.</small></span></div>
        </div>
        <div className="auth-image-footer">Made for the places people love.</div>
      </div>
      <div className="auth-panel">
        <div className="mobile-brand"><span className="brand-mark"><Icon name="leaf" size={19} /></span> thyme<span>.</span></div>
        <div className="auth-form-wrap">
          <span className="eyebrow">WELCOME TO THYME</span>
          <h2>{mode === 'signup' ? 'Start your story' : 'Welcome back'}</h2>
          <p className="auth-subtitle">{mode === 'signup' ? 'Set up your space. Your first menu is just around the corner.' : 'Sign in to pick up right where you left off.'}</p>
          <form onSubmit={submit} className="auth-form">
            {mode === 'signup' && (
              <>
                <label>Your name<input autoComplete="name" required minLength={2} value={form.name} onChange={update('name')} placeholder="e.g. Alex Morgan" /></label>
                <label>Restaurant name<input required minLength={2} value={form.restaurantName} onChange={update('restaurantName')} placeholder="e.g. Olive & Oak" /></label>
                <div className="form-row">
                  <label>Menu URL<input required value={form.slug} onChange={update('slug')} placeholder="olive-and-oak" /></label>
                  <label>Currency<select value={form.currency} onChange={update('currency')}><option>QAR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option><option>SAR</option></select></label>
                </div>
                <label>WhatsApp number <span className="optional">optional</span><input value={form.whatsappNumber} onChange={update('whatsappNumber')} placeholder="+974 5555 5555" /></label>
              </>
            )}
            <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={update('email')} placeholder="you@restaurant.com" /></label>
            <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 8 : undefined} value={form.password} onChange={update('password')} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-dark button-wide" type="submit" disabled={busy}>{busy ? 'One moment…' : mode === 'signup' ? 'Create your account' : 'Sign in'} <Icon name="arrow" size={16} /></button>
          </form>
          <p className="auth-switch">{mode === 'signup' ? 'Already have a space?' : 'New to thyme?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'signup' ? 'login' : 'signup') }}>{mode === 'signup' ? 'Sign in' : 'Create an account'}</button></p>
          <p className="auth-legal">By continuing, you agree to keep your customers’ experience delicious.</p>
        </div>
      </div>
    </main>
  )
}


function slugFromName(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

