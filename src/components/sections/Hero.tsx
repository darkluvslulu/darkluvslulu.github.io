import { useRef } from 'react'
import { m } from 'framer-motion'
import { isFirstPaint } from '../../lib/firstPaint'
import { ButtonLink } from '../ui/Button'
import { HeroGravityBackground } from './HeroGravityBackground'
import { ease, fadeUp, stagger } from '../../lib/motion'

export function Hero() {
  const headline = useRef<HTMLHeadingElement>(null)
  return (
    <section className="relative overflow-hidden">
      <HeroGravityBackground anchorRef={headline} />
      {/* The rose shares the row with the words from 1024px up, and never runs under them. */}
      <m.img
        src={`${import.meta.env.BASE_URL}brand/rose.webp`}
        alt=""
        aria-hidden="true"
        width={316}
        height={488}
        // Lazy so React does not emit an unconditional preload; postbuild adds a
        // desktop-only preload, so on desktop it is still fetched up front.
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute right-[6%] bottom-0 hidden h-[78svh] max-h-[46rem] w-auto select-none lg:block xl:right-[10%]"
        initial={isFirstPaint() ? false : { opacity: 0 }}
        animate={{ opacity: 0.2 }}
        transition={{ duration: 1, ease }}
      />
      <m.div
        className="container-page relative flex min-h-[92svh] flex-col justify-end pt-32 pb-16 md:pb-24"
        variants={stagger}
        initial={isFirstPaint() ? false : 'hidden'}
        animate="show"
      >
        <m.h1 ref={headline} variants={fadeUp} className="max-w-4xl text-display">
          A different{' '}
          <br />
          way forward.
        </m.h1>
        <m.p variants={fadeUp} className="mt-7 max-w-lg text-lead text-fg-muted">
          An independent group building products and experiences across technology, security, entertainment and digital innovation.
        </m.p>
        <m.div variants={fadeUp} className="mt-9 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to="/ventures" arrow>Explore our ventures</ButtonLink>
          <ButtonLink to="/about" variant="secondary">About ROZE</ButtonLink>
        </m.div>
      </m.div>
    </section>
  )
}
