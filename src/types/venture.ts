export type VentureStatus = 'In development' | 'Early research' | 'Concept' | 'Vetted membership'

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

export interface VentureImage {
  /** Path under public/, without leading slash (the base path is prepended at runtime). */
  src: string
  alt: string
  caption?: string
  width: number
  height: number
}

/** Where a venture's work really is, taken from its repository. */
export interface VentureProgress {
  /** The day the repository was last read, e.g. '28 December 2026'. */
  checked: string
  /** Finished and in the main version. */
  built: string[]
  /** Written, but still waiting in open pull requests. */
  inReview?: string[]
  /** Not finished yet. */
  next: string[]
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
  /** Real product screenshots, sourced from the venture's own published material. */
  images?: VentureImage[]
  progress?: VentureProgress
  /** Technical facts shown on the profile, e.g. platform or licence. */
  facts?: { label: string; value: string }[]
  /** Overrides for the 'Areas of focus' section heading and intro. */
  focusTitle?: string
  /** Text shown when `links` is empty. */
  linksEmpty?: string
  /** Shows a button to the Apply page. */
  takesApplications?: boolean
  focusIntro?: string
  /** Set false for ventures where product screenshots do not apply (e.g. a community). */
  showImagery?: boolean
  related: string[]
  theme: VentureTheme
}
