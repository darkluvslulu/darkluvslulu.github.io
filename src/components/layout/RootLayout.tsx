import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { MotionConfig, motion } from 'framer-motion'
import { Header } from '../navigation/Header'
import { Footer } from '../navigation/Footer'
import { Snowfall } from './Snowfall'
import { useInspectDeterrent } from '../../hooks/useInspectDeterrent'
import { ease } from '../../lib/motion'

export function RootLayout() {
  const { pathname } = useLocation()
  useInspectDeterrent()
  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-pill focus:bg-fg focus:px-4 focus:py-2 focus:text-sm focus:text-bg"
      >
        Skip to content
      </a>
      <Header />
      <Snowfall />
      <motion.main
        id="main"
        tabIndex={-1}
        key={pathname}
        className="min-h-svh outline-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, ease }}
      >
        <Outlet />
      </motion.main>
      <Footer />
      <ScrollRestoration />
    </MotionConfig>
  )
}
