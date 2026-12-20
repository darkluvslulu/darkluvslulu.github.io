import { useRef } from 'react'
import { m } from 'framer-motion'
import { isFirstPaint } from '../../lib/firstPaint'
import { fadeUp, stagger } from '../../lib/motion'
import { HeroGravityBackground } from './HeroGravityBackground'
import { HeroPrompt } from './HeroPrompt'

/**
 * Centred hero: eyebrow, headline, subtitle and the ROZE prompt bar, which sits
 * at the focal point of the gravity background. Everything here is prerendered;
 * the background starts only once the browser is idle.
 */
export function Hero() {
  const bar = useRef<HTMLFormElement>(null)
  return (
    <section className="relative overflow-hidden bg-black">
      <HeroGravityBackground anchorRef={bar} />
      <m.div
        // Fixed top padding (not vertical centring) so an opening answer card
        // grows downwards and never moves the bar it is attached to.
        className="container-page relative flex min-h-[92svh] flex-col items-center pt-36 pb-24 text-center md:pt-44"
        variants={stagger}
        initial={isFirstPaint() ? false : 'hidden'}
        animate="show"
      >
        <m.p variants={fadeUp} className="eyebrow">ROZE Group</m.p>
        <m.h1 variants={fadeUp} className="mt-6 max-w-4xl text-display font-medium">
          A different way forward.
        </m.h1>
        <m.p variants={fadeUp} className="mt-6 max-w-xl text-lead text-fg-muted">
          Independent ventures across technology, security, entertainment and digital innovation.
        </m.p>
        <m.div variants={fadeUp} className="mt-12 w-full md:mt-16">
          <HeroPrompt barRef={bar} />
        </m.div>
      </m.div>
    </section>
  )
}
