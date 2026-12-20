import { motion, type MotionStyle } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUp } from '../../lib/motion'

interface Props {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'li' | 'article'
  delay?: number
  style?: MotionStyle
}

/** Gentle one-time entrance as the element scrolls into view. Disabled by MotionConfig under reduced motion. */
export function Reveal({ children, className, as = 'div', delay = 0, style }: Props) {
  const M = motion[as]
  return (
    <M
      className={className}
      style={style ?? {}}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ delay }}
    >
      {children}
    </M>
  )
}
