import { createContext, useContext, useSyncExternalStore, type CSSProperties } from 'react'
import { personHue, type Profile } from './client'

/** A member's own colour, or one worked out from their id. */
export const hueOf = (p: Pick<Profile, 'id' | 'hue'>) => p.hue ?? personHue(p.id)

/** Must match the list in supabase/setup.sql. */
export const BANNERS = { glow: 'Glow', aurora: 'Aurora', dusk: 'Dusk', petals: 'Petals' } as const
export type Banner = keyof typeof BANNERS

export function bannerStyle(hue: number, banner: Banner): CSSProperties {
  const c = (shift: number, s: number, l: number, a = 1) => `hsl(${(hue + shift + 360) % 360} ${s}% ${l}% / ${a})`
  const art: Record<Banner, string> = {
    glow: `radial-gradient(120% 160% at 20% 0%, ${c(0, 48, 48)}, ${c(15, 40, 16)} 70%)`,
    aurora: `radial-gradient(60% 120% at 15% 100%, ${c(-50, 55, 48, 0.9)}, transparent), radial-gradient(60% 130% at 60% 0%, ${c(0, 55, 52, 0.9)}, transparent), radial-gradient(60% 120% at 100% 90%, ${c(50, 50, 42, 0.9)}, transparent), ${c(0, 40, 14)}`,
    dusk: `linear-gradient(180deg, ${c(-30, 38, 14)}, ${c(0, 40, 34)} 65%, ${c(35, 58, 58)})`,
    petals: `${[[8, 30, 5], [22, 75, 8], [38, 25, 6], [52, 65, 10], [68, 28, 7], [82, 70, 9], [94, 25, 5]].map(([x, y, size]) => `radial-gradient(ellipse ${size}% ${(size ?? 0) * 2.2}% at ${x}% ${y}%, ${c((x ?? 0) % 3 * 12, 55, 68, 0.55)} 60%, transparent 62%)`).join(', ')}, linear-gradient(120deg, ${c(0, 38, 22)}, ${c(20, 36, 32)})`,
  }
  return { background: art[banner] }
}

/** Opens someone's profile card from anywhere in the workspace. */
export const ProfileCardContext = createContext<(id: string) => void>(() => undefined)
export const useProfileCard = () => useContext(ProfileCardContext)

// ---------- Themes, per device ----------

/** Colours are in global.css under [data-theme]. */
export const THEMES = {
  obsidian: { name: 'Obsidian', swatch: ['#101014', '#201e24', '#bca6c5'] },
  sora: { name: 'SORA', swatch: ['#0d0f1f', '#1c2040', '#c8a9f4'] },
  black: { name: 'Pure black', swatch: ['#000000', '#17151a', '#bca6c5'] },
  rose: { name: 'Deep rose', swatch: ['#170c12', '#2b1823', '#e5a3bd'] },
} as const
export type Theme = keyof typeof THEMES

const KEY = 'roze-theme'
const listeners = new Set<() => void>()
let theme: Theme = 'obsidian'
try {
  const saved = localStorage.getItem(KEY)
  if (saved && saved in THEMES) theme = saved as Theme
} catch { /* the default is fine */ }

/** Null puts the public site's own colours back. */
export function paintTheme(next: Theme | null, page: Document = document) {
  if (next) page.documentElement.dataset.theme = next
  else delete page.documentElement.dataset.theme
  page.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[next ?? 'obsidian'].swatch[0])
}
export const currentTheme = () => theme
export function saveTheme(next: Theme) {
  theme = next
  try { localStorage.setItem(KEY, next) } catch { /* kept until the page closes */ }
  paintTheme(next)
  for (const tell of listeners) tell()
}
export const useTheme = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, currentTheme)

/** A soft wash of the channel's colour, from the left. */
export const channelTint = (hue: number | null | undefined, strength = 0.16): CSSProperties | undefined =>
  hue == null ? undefined : { backgroundImage: `linear-gradient(90deg, hsl(${hue} 55% 55% / ${strength}), transparent 75%)` }
