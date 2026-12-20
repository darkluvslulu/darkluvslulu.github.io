import type { Venture } from '../types/venture.ts'

/**
 * Venture content. Keep every claim factual: no release dates, availability,
 * features or links that have not been verified. `focus` lists areas of work,
 * not shipped capabilities. Add `links` only once an official URL is public.
 */
export const ventures: Venture[] = [
  {
    slug: 'tempo',
    name: 'TEMPO',
    category: 'Productivity',
    summary: 'Calendar and productivity software designed around how time actually feels.',
    positioning: 'A calmer relationship with your time.',
    description: [
      'TEMPO is a calendar and productivity application in development. Its aim is to make planning feel lighter — fewer decisions, clearer days and an interface that stays out of the way.',
      'The design direction is Apple-inspired: soft frosted surfaces, a lavender palette and careful attention to motion and typography.',
    ],
    focus: ['Calendar and scheduling', 'Personal planning', 'Considered, native-feeling interface', 'Frosted lavender visual language'],
    status: 'In development',
    statusNote: 'Not yet publicly available. Details will be shared as the product matures.',
    links: [],
    related: ['matter', 'sora'],
    theme: { bg: '#1a1726', surface: '#262138', fg: '#f3efff', muted: '#b4aacb', accent: '#c9b6f2', motif: 'frost' },
  },
  {
    slug: 'matter',
    name: 'MATTER',
    category: 'Security technology',
    summary: 'Security technology and antivirus-related research and development.',
    positioning: 'Threat-informed engineering, done responsibly.',
    description: [
      'MATTER is ROZE’s security technology venture, focused on research and development in antivirus and endpoint security.',
      'Its work emphasises responsible engineering: measured claims, honest capability reporting and development informed by how real threats behave.',
    ],
    focus: ['Security research', 'Antivirus and detection R&D', 'Responsible, evidence-led engineering', 'Shared design language with LUAV'],
    status: 'In development',
    statusNote: 'Research and development is ongoing. No product is publicly available yet.',
    links: [],
    related: ['luav', 'tempo'],
    theme: { bg: '#0c0c0e', surface: '#17171b', fg: '#ececf0', muted: '#9a9aa4', accent: '#c8a9f4', motif: 'grid' },
  },
  {
    slug: 'luav',
    name: 'LUAV',
    category: 'Endpoint protection',
    summary: 'Antivirus and endpoint protection for Windows, in active development.',
    positioning: 'Lightweight by design. Relentless by nature.',
    description: [
      'LUAV is an antivirus and endpoint protection platform being built for Windows. It is designed around standard user-mode telemetry, explainable detection decisions and careful performance budgets.',
      'The interface follows a matte-black, premium security direction. LUAV is an engineering project in progress and does not yet claim to protect production systems.',
    ],
    focus: ['Windows endpoint protection', 'Static and behavioural analysis', 'Explainable, evidence-based detections', 'Low background resource usage as a design goal'],
    status: 'In development',
    statusNote: 'Under active development. Not released and not yet suitable as a primary security product.',
    links: [],
    related: ['matter', 'faultline'],
    theme: { bg: '#08080a', surface: '#141416', fg: '#f2f2f4', muted: '#8f8f97', accent: '#c8a9f4', motif: 'shield' },
  },
  {
    slug: 'sora',
    name: 'SORA',
    category: 'Gaming & community',
    summary: 'A gaming and community experience built around people playing together.',
    positioning: 'Somewhere to belong between games.',
    description: [
      'SORA is a gaming and community venture. It explores spaces where players can gather, organise and share experiences.',
      'Its identity draws on lavender, midnight navy and frosted glass — quiet, nocturnal and social.',
    ],
    focus: ['Gaming community', 'Shared player experiences', 'Lavender and midnight-navy identity'],
    status: 'In development',
    statusNote: 'In development. Scope and availability have not been announced.',
    links: [],
    related: ['faultline', 'tempo'],
    theme: { bg: '#0e1226', surface: '#18203a', fg: '#eef0ff', muted: '#a3a9cc', accent: '#b9a8f0', motif: 'orbit' },
  },
  {
    slug: 'faultline',
    name: 'FAULTLINE',
    category: 'Game development',
    summary: 'Game development and interactive entertainment with a grounded, cinematic tone.',
    positioning: 'Grounded worlds. Real weight.',
    description: [
      'FAULTLINE is ROZE’s game development venture, focused on interactive entertainment with a realistic, cinematic direction.',
      'The studio identity favours restraint: muted tones, physical texture and atmosphere over spectacle.',
    ],
    focus: ['Game development', 'Interactive entertainment', 'Grounded, cinematic art direction'],
    status: 'Early research',
    statusNote: 'Early stage. No titles have been announced.',
    links: [],
    related: ['sora', 'lumora'],
    theme: { bg: '#141210', surface: '#211d19', fg: '#ede6dc', muted: '#a59a8b', accent: '#c98a52', motif: 'strata' },
  },
  {
    slug: 'lumora',
    name: 'LUMORA',
    category: 'Film & entertainment',
    summary: 'A movie and entertainment platform with a premium, cinematic experience.',
    positioning: 'The feeling of the cinema, at home.',
    description: [
      'LUMORA is a movie and entertainment platform venture. Its direction is a premium, cinematic viewing experience with a focus on presentation.',
      'The identity is dark and luminous — light emerging from darkness, like a screen in a quiet room.',
    ],
    focus: ['Film and entertainment platform', 'Cinematic presentation', 'Premium viewing experience'],
    status: 'In development',
    statusNote: 'In development. Availability and content have not been announced.',
    links: [],
    related: ['faultline', 'sora'],
    theme: { bg: '#0b0a0d', surface: '#18151b', fg: '#f6efe6', muted: '#a99f97', accent: '#e8c48a', motif: 'aperture' },
  },
]

export const getVenture = (slug: string | undefined): Venture | undefined =>
  ventures.find((v) => v.slug === slug)
