// Pure data (no Vite APIs): imported by the app and by scripts/postbuild.mjs.
import { ventures } from './ventures.ts'

export interface RouteMeta {
  path: string
  title: string
  description: string
}

const brand = 'ROZE Group'

/** Text shown in the browser tab on every page. Per-page titles below are still used for social previews. */
export const tabTitle = 'ROZE'

export const routeMeta: RouteMeta[] = [
  {
    path: '/',
    title: `${brand} — A different way forward.`,
    description:
      'An independent group building products and experiences across technology, security, entertainment and digital innovation.',
  },
  {
    path: '/about',
    title: `About — ${brand}`,
    description: 'Why ROZE exists, how its independent venture model works and the principles behind what it builds.',
  },
  {
    path: '/ventures',
    title: `Ventures — ${brand}`,
    description: 'TEMPO, MATTER, LUAV, SORA, FAULTLINE and LUMORA — the independent ventures of ROZE Group.',
  },
  ...ventures.map((v) => ({
    path: `/ventures/${v.slug}`,
    title: `${v.name} — ${v.category} — ${brand}`,
    description: `${v.summary} ${v.status}.`,
  })),
  { path: '/news', title: `News — ${brand}`, description: 'Updates from ROZE Group and its ventures.' },
  { path: '/community', title: `Community — ${brand}`, description: 'SORA, the ROZE Group community. Membership isn’t given. It’s earned.' },
  { path: '/apply', title: `Apply to SORA — ${brand}`, description: 'Apply to join SORA, the private community of ROZE Group. Answer a few questions and the team votes.' },
  {
    path: '/contact',
    title: `Contact — ${brand}`,
    description: 'Business enquiries, opportunities and questions for ROZE Group.',
  },
  { path: '/privacy', title: `Privacy — ${brand}`, description: 'How the ROZE Group website handles information.' },
  { path: '/terms', title: `Terms of use — ${brand}`, description: 'Terms governing use of the ROZE Group website.' },
]

/** Prerendered but not public: noindex, and left out of the sitemap. */
export const staffMeta: RouteMeta = { path: '/staff', title: `Sign in — ${brand}`, description: 'Member sign-in.' }

export const notFoundMeta = { title: `Page not found — ${brand}`, description: 'The page you were looking for does not exist.' }

export const metaFor = (path: string) => routeMeta.find((r) => r.path === path)
