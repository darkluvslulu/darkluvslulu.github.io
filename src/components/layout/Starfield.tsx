import { useEffect, useRef } from 'react'

/**
 * Site-wide OLED-black starfield, fixed behind every page. Matches the stars in
 * the homepage hero (size, density, lavender/violet/white tints).
 *
 * Drawn once on a 2D canvas after the browser is idle, and again only when the
 * viewport size changes: no animation loop, so it costs nothing while scrolling.
 * The canvas is in the prerendered HTML at opacity 0 and fades in (no layout shift).
 */
const TINTS = ['192,132,252', '155,124,232', '228,220,250'] as const // #c084fc, #9b7ce8, soft lavender-white
const CELL = 22 // CSS px; about half the cells hold a star, like the hero shader

function draw(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  // Seeded random, so the field is identical on every page and every resize.
  let seed = 1337
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  for (let y = 0; y < h; y += CELL) {
    for (let x = 0; x < w; x += CELL) {
      const px = x + rand() * CELL, py = y + rand() * CELL, has = rand(), size = rand(), tint = rand()
      if (has < 0.5) continue
      const alpha = (0.25 + 0.75 * size * size) * 0.85
      ctx.fillStyle = `rgba(${TINTS[Math.floor(tint * 3)]},${alpha.toFixed(3)})`
      ctx.beginPath()
      ctx.arc(px, py, 0.5 + 0.7 * size, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let width = 0
    const render = () => {
      // Mobile browsers fire resize when the address bar shows/hides; only redraw on real width changes or growth.
      if (window.innerWidth === width && canvas.height >= window.innerHeight) return
      width = window.innerWidth
      draw(canvas)
      canvas.style.opacity = '1'
    }
    const start = () => render()
    const hasIdle = typeof window.requestIdleCallback === 'function'
    const idleId = hasIdle ? window.requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 150)
    let t = 0
    const onResize = () => {
      clearTimeout(t)
      t = window.setTimeout(render, 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      if (hasIdle) window.cancelIdleCallback(idleId as number)
      else clearTimeout(idleId)
      clearTimeout(t)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-lvh w-full opacity-0 transition-opacity duration-[600ms] ease-out"
    />
  )
}
