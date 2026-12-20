import { motion } from 'framer-motion'
import { ButtonLink } from '../ui/Button'
import { ease, fadeUp, stagger } from '../../lib/motion'

/** The ROZE R mark, large and faint, as a quiet backdrop to the headline.
 * Shown from 1024px up, sized so it never runs under the headline. */
function Mark() {
  return (
    <motion.img
      src={`${import.meta.env.BASE_URL}brand/roze-mark-large.webp`}
      alt=""
      aria-hidden="true"
      width={821}
      height={900}
      decoding="async"
      className="pointer-events-none absolute top-1/2 right-[-4rem] hidden h-[30rem] w-auto -translate-y-[45%] select-none lg:block xl:right-[2%] xl:h-[38rem]"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 0.16, y: 0 }}
      transition={{ duration: 1.4, ease, delay: 0.3 }}
    />
  )
}

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <Mark />
      <motion.div
        className="container-page relative flex min-h-[88svh] flex-col justify-end pt-36 pb-20 md:min-h-[92svh] md:pb-28"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <motion.p variants={fadeUp} className="eyebrow">ROZE Group</motion.p>
        <motion.h1 variants={fadeUp} className="mt-6 max-w-5xl text-display font-medium">
          A different{' '}
          <br />
          way forward.
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-8 max-w-xl text-lead text-fg-muted">
          An independent group building products and experiences across technology, security, entertainment and digital innovation.
        </motion.p>
        <motion.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to="/ventures" arrow>Explore our ventures</ButtonLink>
          <ButtonLink to="/about" variant="secondary">About ROZE</ButtonLink>
        </motion.div>
      </motion.div>
    </section>
  )
}
