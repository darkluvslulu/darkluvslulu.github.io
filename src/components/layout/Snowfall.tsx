import { useEffect, useRef } from 'react'

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  alpha: number
}

/**
 * Gentle falling snow on a single canvas. Decorative only.
 * - Under prefers-reduced-motion it still shows, but fewer flakes fall at half speed with less sway.
 * - Flake count scales with viewport area and is capped.
 * - requestAnimationFrame pauses automatically in background tabs.
 */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const flakes: Flake[] = []
    let raf = 0
    let w = 0
    let h = 0
    let last = 0

    const make = (y?: number): Flake => ({
      x: Math.random() * w,
      y: y ?? Math.random() * h,
      r: 0.6 + Math.random() * 1.8,
      speed: (12 + Math.random() * 28) * (motion.matches ? 0.5 : 1), // px per second
      drift: (6 + Math.random() * 14) * (motion.matches ? 0.4 : 1),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.45,
    })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const target = Math.round(Math.min(140, (w * h) / 14000) * (motion.matches ? 0.6 : 1))
      while (flakes.length < target) flakes.push(make())
      flakes.length = target
    }

    const frame = (t: number) => {
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0
      last = t
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.y += f.speed * dt
        f.phase += dt * 0.6
        const x = f.x + Math.sin(f.phase) * f.drift
        if (f.y - f.r > h) Object.assign(f, make(-f.r * 2))
        ctx.globalAlpha = f.alpha
        ctx.beginPath()
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    const start = () => {
      cancelAnimationFrame(raf)
      flakes.length = 0
      resize()
      ctx.fillStyle = '#f0edf0'
      last = 0
      raf = requestAnimationFrame(frame)
    }

    ctx.fillStyle = '#f0edf0'
    resize()
    ctx.fillStyle = '#f0edf0'
    start()
    const onResize = () => {
      resize()
      ctx.fillStyle = '#f0edf0'
    }
    window.addEventListener('resize', onResize)
    motion.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      motion.removeEventListener('change', start)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 size-full" />
}
