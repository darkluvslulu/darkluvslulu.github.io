export type VentureStatus = 'In development' | 'Early research' | 'Concept'

export interface VentureTheme {
  /** Background of the venture's own surfaces — independent of ROZE's palette. */
  bg: string
  surface: string
  fg: string
  muted: string
  accent: string
  /** Visual motif used by VentureMark. */
  motif: 'frost' | 'grid' | 'shield' | 'orbit' | 'strata' | 'aperture'
}

export interface VentureLink {
  label: string
  href: string
}

export interface Venture {
  slug: string
  name: string
  category: string
  summary: string
  positioning: string
  description: string[]
  focus: string[]
  status: VentureStatus
  statusNote: string
  links: VentureLink[]
  related: string[]
  theme: VentureTheme
}
