import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { LazyMotion, MotionConfig, m } from 'framer-motion'
import { Header } from '../navigation/Header'
import { Footer } from '../navigation/Footer'
import { Snowfall } from './Snowfall'
import { Starfield } from './Starfield'
import { useInspectDeterrent } from '../../hooks/useInspectDeterrent'
import { ease } from '../../lib/motion'
import { isFirstPaint, markPainted } from '../../lib/firstPaint'

// Animation features load as their own chunk, off the critical path.
const loadMotionFeatures = () => import('../../lib/motionFeatures').then((mod) => mod.default)

export function RootLayout() {
  const { pathname } = useLocation()
  useInspectDeterrent()
  useEffect(markPainted, [])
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
        <Starfield />
        <Snowfall />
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
        <ScrollRestoration />
      </MotionConfig>
    </LazyMotion>
  )
}
