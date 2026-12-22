const trimSlash = (s: string) => s.replace(/\/+$/, '')

export const site = {
  name: 'ROZE Group',
  tagline: 'A different way forward.',
  description:
    'ROZE Group is an independent group building products and experiences across technology, security, entertainment and digital innovation.',
  /** Absolute public URL including base path, e.g. https://darkluvslulu.github.io. Empty when not configured. */
  url: trimSlash((import.meta.env.VITE_SITE_URL as string | undefined) ?? ''),
  youtube: 'https://www.youtube.com/@ROZEGROUP',
  contactEndpoint: (import.meta.env.VITE_CONTACT_ENDPOINT as string | undefined) ?? '',
  contactEmail: (import.meta.env.VITE_CONTACT_EMAIL as string | undefined) ?? '',
} as const

export const nav = [
  { to: '/about', label: 'About' },
  { to: '/ventures', label: 'Ventures' },
  { to: '/contact', label: 'Contact' },
] as const

export const principles = [
  { n: '01', title: 'Independent thinking.', body: 'We believe strong products start with clear ideas and independent thinking.' },
  { n: '02', title: 'Thoughtful engineering.', body: 'We value quality, reliability and responsible development.' },
  { n: '03', title: 'Long-term vision.', body: 'We build with the intention of creating things that remain useful.' },
  { n: '04', title: 'Responsible innovation.', body: 'Technology should be developed with care, accountability and consideration for its impact.' },
] as const
