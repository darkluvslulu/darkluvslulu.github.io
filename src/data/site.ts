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
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/ventures', label: 'Ventures' },
  { to: '/team', label: 'Staff' },
  { to: '/community', label: 'Community' },
  { to: '/calls', label: 'Calls' },
] as const

/** Shown on the community page and in the portal. */
export const guidelines = [
  { title: 'Respect people.', body: 'Disagree with ideas, not with the person. No harassment, hate or threats, in public or in direct messages.' },
  { title: 'Keep private things private.', body: 'What is said in a private channel or call stays there. Don’t record a call or share someone’s details without asking.' },
  { title: 'Be who you say you are.', body: 'Use a name people know you by, and never pose as another member or as staff.' },
  { title: 'Keep it safe.', body: 'No malware, scams, stolen files or illegal content. Security work belongs on systems you’re allowed to test.' },
  { title: 'Report, don’t retaliate.', body: 'If something is wrong, use Report on the message or profile. Admins see it; the person you report doesn’t.' },
] as const

export const principles = [
  { n: '01', title: 'Independent thinking.', body: 'We believe strong products start with clear ideas and independent thinking.' },
  { n: '02', title: 'Thoughtful engineering.', body: 'We value quality, reliability and responsible development.' },
  { n: '03', title: 'Long-term vision.', body: 'We build with the intention of creating things that remain useful.' },
  { n: '04', title: 'Responsible innovation.', body: 'Technology should be developed with care, accountability and consideration for its impact.' },
] as const
