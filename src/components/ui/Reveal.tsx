import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { m, useInView, type MotionStyle, type Variants } from 'framer-motion'
import { fadeUp } from '../../lib/motion'
import { isFirstPaint } from '../../lib/firstPaint'

interface Props {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'li' | 'article'
  delay?: number
  style?: MotionStyle
}

// Same as fadeUp, but hiding is instant (used only while the element is off screen).
const deferredFadeUp: Variants = { ...fadeUp, hidden: { ...(fadeUp.hidden as object), transition: { duration: 0 } } }

/**
 * Gentle one-time entrance as the element scrolls into view. Disabled by MotionConfig under reduced motion.
 *
 * On the prerendered first page everything is visible in the static HTML (frame 1
 * shows the real content). After hydration, elements still below the fold are
 * hidden instantly — off screen, so nothing visibly changes — and then reveal on
 * scroll exactly as they do after client-side navigation.
 */
export function Reveal({ children, className, as = 'div', delay = 0, style }: Props) {
  const M = m[as]
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const [firstPaint] = useState(isFirstPaint)
  const [deferred, setDeferred] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (firstPaint && el && el.getBoundingClientRect().top > window.innerHeight * 0.9) setDeferred(true)
  }, [firstPaint])

  const animate = firstPaint && !deferred ? 'show' : inView ? 'show' : 'hidden'

  return (
    <M
      ref={ref as never}
      className={className}
      style={style ?? {}}
      variants={deferred ? deferredFadeUp : fadeUp}
      initial={firstPaint ? false : 'hidden'}
      animate={animate}
      transition={{ delay }}
    >
      {children}
    </M>
  )
}
