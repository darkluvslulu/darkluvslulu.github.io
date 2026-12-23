import { lazy, Suspense, type ComponentType } from 'react'
import type { RouteObject } from 'react-router'
import { RootLayout } from './components/layout/RootLayout'
import HomePage from './pages/HomePage'
import ErrorPage from './pages/ErrorPage'
import NotFoundPage from './pages/NotFoundPage'

// Secondary routes are code-split on the client. The server build (used only to
// prerender HTML at build time) imports them eagerly instead, so each page renders
// in one synchronous pass. Both sides wrap the page in the same <Suspense>, so the
// prerendered markup matches what the client hydrates; React keeps that HTML on
// screen until the page's chunk has loaded.
type PageModule = { default: ComponentType }
const ssrPages: Record<string, PageModule> = import.meta.env.SSR
  ? import.meta.glob<PageModule>('./pages/*Page.tsx', { eager: true })
  : {}

const load = (name: string, f: () => Promise<PageModule>) => {
  const ssr = ssrPages[`./pages/${name}.tsx`]
  const C = ssr ? ssr.default : lazy(f)
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <C />
    </Suspense>
  )
}

export const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'about', element: load('AboutPage', () => import('./pages/AboutPage')) },
      { path: 'ventures', element: load('VenturesPage', () => import('./pages/VenturesPage')) },
      { path: 'ventures/:slug', element: load('VenturePage', () => import('./pages/VenturePage')) },
      { path: 'team', element: load('TeamPage', () => import('./pages/TeamPage')) },
      { path: 'community', element: load('CommunityPage', () => import('./pages/CommunityPage')) },
      { path: 'calls', element: load('CallsPage', () => import('./pages/CallsPage')) },
      { path: 'contact', element: load('ContactPage', () => import('./pages/ContactPage')) },
      { path: 'privacy', element: load('PrivacyPage', () => import('./pages/PrivacyPage')) },
      { path: 'terms', element: load('TermsPage', () => import('./pages/TermsPage')) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // Outside RootLayout: the staff portal is a full-height app without the site chrome.
  { path: 'staff', element: load('StaffPage', () => import('./pages/StaffPage')), errorElement: <ErrorPage /> },
]
