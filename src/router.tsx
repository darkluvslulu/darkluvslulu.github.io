import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/layout/RootLayout'
import HomePage from './pages/HomePage'
import ErrorPage from './pages/ErrorPage'
import NotFoundPage from './pages/NotFoundPage'

// Secondary routes are code-split; the homepage ships in the main bundle.
const load = (f: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(f)
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <C />
    </Suspense>
  )
}

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      errorElement: <ErrorPage />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'about', element: load(() => import('./pages/AboutPage')) },
        { path: 'ventures', element: load(() => import('./pages/VenturesPage')) },
        { path: 'ventures/:slug', element: load(() => import('./pages/VenturePage')) },
        { path: 'contact', element: load(() => import('./pages/ContactPage')) },
        { path: 'privacy', element: load(() => import('./pages/PrivacyPage')) },
        { path: 'terms', element: load(() => import('./pages/TermsPage')) },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)
