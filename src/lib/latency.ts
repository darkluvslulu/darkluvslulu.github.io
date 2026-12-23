import { useEffect, useState } from 'react'

/** The same scale everywhere a connection is shown. Words as well as colours, so neither is needed alone. */
export const LEVELS = [
  { below: 50, name: 'Excellent', bars: 4, colour: 'text-[#5fd39a]' },
  { below: 100, name: 'Good', bars: 3, colour: 'text-[#a6d879]' },
  { below: 180, name: 'Fair', bars: 2, colour: 'text-[#e9c46a]' },
  { below: 300, name: 'Poor', bars: 1, colour: 'text-[#f2995c]' },
  { below: Infinity, name: 'Unstable', bars: 1, colour: 'text-[#f27d88]' },
] as const
export const levelOf = (ms: number) => LEVELS.find((l) => ms < l.below) ?? LEVELS[4]

/** undefined: not measured yet. null: no answer. */
export type Latency = number | null | undefined

/** One real round trip to the server this page came from, in ms. */
async function askSite(): Promise<number | null> {
  try {
    const started = performance.now()
    const answer = await fetch(`${import.meta.env.BASE_URL}favicon-32.png?ping=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) })
    return answer.ok ? Math.max(1, Math.round(performance.now() - started)) : null
  } catch {
    return null
  }
}

/** Measured again every `every` ms while the page is on screen. */
export function useSiteLatency(every = 10_000): Latency {
  const [ms, setMs] = useState<Latency>()
  useEffect(() => {
    let live = true
    let timer: ReturnType<typeof setTimeout>
    const check = async () => {
      if (document.visibilityState === 'visible') {
        const next = await askSite()
        if (!live) return
        setMs(next)
      }
      timer = setTimeout(() => void check(), every)
    }
    // The first request may have to open the connection, so it would read too high.
    void askSite().then(() => { if (live) return check() })
    const lost = () => setMs(null)
    window.addEventListener('offline', lost)
    return () => { live = false; clearTimeout(timer); window.removeEventListener('offline', lost) }
  }, [every])
  return ms
}
