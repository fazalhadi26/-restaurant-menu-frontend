import { PUBLIC_MENU_THEMES } from '../../dashboard/types'
import type { PublicMenuColorMode, PublicMenuTheme } from '../../dashboard/types'
import styles from './RestaurantThemePicker.module.css'

const previewClasses: Record<PublicMenuTheme, string> = {
  garden: styles.gardenPreview,
  bistro: styles.bistroPreview,
  studio: styles.studioPreview,
  market: styles.marketPreview,
  luxe: styles.luxePreview,
  retro: styles.retroPreview,
}

export function RestaurantThemePicker({ theme, colorMode, onThemeChange, onColorModeChange }: {
  theme: PublicMenuTheme
  colorMode: PublicMenuColorMode
  onThemeChange: (theme: PublicMenuTheme) => void
  onColorModeChange: (colorMode: PublicMenuColorMode) => void
}) {
  return <section className="panel settings-card">
    <div className="settings-title"><span className="settings-icon peach">✦</span><div><h3>Public menu design</h3><p>Choose a visual style for your guest-facing menu.</p></div></div>
    <div className={styles.modeControl} role="group" aria-label="Public menu color mode">
      <span>Appearance</span>
      {(['light', 'dark'] as const).map((mode) => <button key={mode} type="button" className={styles.modeButton} aria-pressed={colorMode === mode} onClick={() => onColorModeChange(mode)}>{mode === 'light' ? '☼ Light' : '☾ Dark'}</button>)}
    </div>
    <div className={styles.themeGrid} role="group" aria-label="Public menu theme">
      {PUBLIC_MENU_THEMES.map((option) => <button key={option.id} type="button" className={styles.themeOption} aria-pressed={theme === option.id} onClick={() => onThemeChange(option.id)}>
        <span className={`${styles.preview} ${previewClasses[option.id]}`}>
          <span className={styles.previewHeader}><i /><i /><i /></span>
          <span className={styles.previewHero}><i /><i /></span>
          <span className={styles.previewCards}><i /><i /><i /></span>
        </span>
        <span className={styles.themeCopy}><b>{option.name}</b><small>{option.description}</small></span>
        <span className={styles.selectedMark} aria-hidden="true">{theme === option.id ? 'Selected' : 'Preview'}</span>
      </button>)}
    </div>
    <p className="field-note">Your choice updates the public menu only. Save changes to publish it.</p>
  </section>
}
