import { useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { LazyMotion, MotionConfig, m } from 'framer-motion'
import { Header } from '../navigation/Header'
import { Footer } from '../navigation/Footer'
import { useInspectDeterrent } from '../../hooks/useInspectDeterrent'
import { ease } from '../../lib/motion'
import { isFirstPaint, markPainted } from '../../lib/firstPaint'

// Animation features load as their own chunk, off the critical path.
const loadMotionFeatures = () => import('../../lib/motionFeatures').then((mod) => mod.default)

// The router calls the first page of every full page load "default", so give each address its own place.
const scrollKey = ({ key, pathname }: { key: string; pathname: string }) => (key === 'default' ? pathname : key)
// A fresh visit starts at the top. Only Back, Forward and Refresh return to where someone was.
if (typeof window !== 'undefined' && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate') {
  try {
    const store = 'react-router-scroll-positions'
    const places = JSON.parse(sessionStorage.getItem(store) ?? '{}') as Record<string, number>
    sessionStorage.setItem(store, JSON.stringify({ ...places, [window.location.pathname]: 0 }))
  } catch { /* storage is off, so there is nothing to forget */ }
}

export function RootLayout() {
  const { pathname } = useLocation()
  useInspectDeterrent()
  // Not after the first commit: a page's own code can arrive later than that, and its text would blink.
  const [landedOn] = useState(pathname)
  if (pathname !== landedOn) markPainted()
  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-pill focus:bg-fg focus:px-4 focus:py-2 focus:text-sm focus:text-bg"
        >
          Skip to content
        </a>
        <Header />
        <m.main
          id="main"
          tabIndex={-1}
          key={pathname}
          className="min-h-svh outline-none"
          initial={isFirstPaint() ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease }}
        >
          <Outlet />
        </m.main>
        <Footer />
        <ScrollRestoration getKey={scrollKey} />
      </MotionConfig>
    </LazyMotion>
  )
}
