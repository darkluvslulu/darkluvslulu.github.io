import { useEffect, useRef, useState } from 'react'
import { Rose } from './roseEngine'

/** Puts a living rose in a box, and lets it rest while nobody can see it. */
export function useRose() {
  const box = useRef<HTMLDivElement>(null)
  const rose = useRef<Rose>(undefined)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    let made: Rose
    try {
      made = new Rose(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    } catch {
      const later = setTimeout(() => setFailed(true))
      return () => clearTimeout(later)
    }
    rose.current = made
    made.canvas.className = 'absolute inset-0 size-full'
    el.prepend(made.canvas)
    made.canvas.addEventListener('webglcontextlost', () => { made.pause(); if (rose.current === made) setFailed(true) })
    let near = true
    const run = () => { if (near && document.visibilityState === 'visible') made.play(); else made.pause() }
    const size = new ResizeObserver(() => { if (el.clientWidth) made.resize(el.clientWidth, el.clientHeight) })
    const seen = new IntersectionObserver(([entry]) => { near = entry?.isIntersecting ?? false; run() })
    size.observe(el)
    seen.observe(el)
    document.addEventListener('visibilitychange', run)
    return () => { rose.current = undefined; size.disconnect(); seen.disconnect(); document.removeEventListener('visibilitychange', run); made.destroy() }
  }, [])
  return { box, rose, failed }
}
