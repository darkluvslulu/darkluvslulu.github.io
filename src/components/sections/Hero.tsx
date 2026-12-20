import { motion } from 'framer-motion'
import { ButtonLink } from '../ui/Button'
import { fadeUp, stagger } from '../../lib/motion'

/** Static architectural line work — a single quiet gesture, no looping animation. */
function Geometry() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 800"
      className="pointer-events-none absolute -right-48 top-10 hidden w-[52rem] max-w-none opacity-70 md:block lg:-right-24"
    >
      <defs>
        <linearGradient id="hero-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#BCA6C5" stopOpacity="0.55" />
          <stop offset="1" stopColor="#BCA6C5" stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${120 + i * 60} 720 V${360 - i * 24} A${220 - i * 8} ${220 - i * 8} 0 0 1 ${560} ${140 + i * 10}`} fill="none" stroke="url(#hero-line)" strokeWidth="1" />
      ))}
      <rect x="420" y="300" width="220" height="300" fill="none" stroke="#302C33" />
      <circle cx="560" cy="140" r="3.5" fill="#BCA6C5" />
    </svg>
  )
}

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <Geometry />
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
