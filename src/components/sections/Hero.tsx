import { useRef } from 'react'
import { m } from 'framer-motion'
import { isFirstPaint } from '../../lib/firstPaint'
import { ButtonLink } from '../ui/Button'
import { HeroGravityBackground } from './HeroGravityBackground'
import { ease, fadeUp, stagger } from '../../lib/motion'

/** A single rose, large and faint, as a quiet backdrop to the headline.
 * Shown from 1024px up, sized so it never runs under the headline. */
function Mark() {
  return (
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
      className="pointer-events-none absolute top-1/2 right-[4%] hidden h-[30rem] w-auto -translate-y-[45%] select-none lg:block xl:right-[8%] xl:h-[38rem]"
      initial={isFirstPaint() ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 0.12, y: 0 }}
      transition={{ duration: 1.4, ease, delay: 0.3 }}
    />
  )
}

export function Hero() {
  const headline = useRef<HTMLHeadingElement>(null)
  return (
    <section className="relative overflow-hidden">
      <HeroGravityBackground anchorRef={headline} />
      <Mark />
      <m.div
        className="container-page relative flex min-h-[88svh] flex-col justify-end pt-36 pb-20 md:min-h-[92svh] md:pb-28"
        variants={stagger}
        initial={isFirstPaint() ? false : 'hidden'}
        animate="show"
      >
        <m.p variants={fadeUp} className="eyebrow">ROZE Group</m.p>
        <m.h1 ref={headline} variants={fadeUp} className="mt-6 max-w-5xl text-display font-medium">
          A different{' '}
          <br />
          way forward.
        </m.h1>
        <m.p variants={fadeUp} className="mt-8 max-w-xl text-lead text-fg-muted">
          An independent group building products and experiences across technology, security, entertainment and digital innovation.
        </m.p>
        <m.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to="/ventures" arrow>Explore our ventures</ButtonLink>
          <ButtonLink to="/about" variant="secondary">About ROZE</ButtonLink>
        </m.div>
      </m.div>
    </section>
  )
}
