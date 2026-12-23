import { useEffect, useRef, useState } from 'react'
import { Meter } from '../components/ui/Meter'
import { LEVELS, useSiteLatency, type Latency } from '../lib/latency'
import { useConnection } from './connection'

/** The connection that matters most right now; pressing it shows and explains all of them. */
export function ConnectionMeter({ voice = false, place }: { voice?: boolean; place: string }) {
  const [open, setOpen] = useState(false)
  const c = useConnection()
  const box = useRef<HTMLDivElement>(null)
  // Phones don't move the focus when something else is tapped, so losing it isn't enough.
  useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', press)
    return () => document.removeEventListener('pointerdown', press)
  }, [open])
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      <button type="button" aria-expanded={open} aria-label={`${voice ? 'Voice' : 'Live'} connection`} onClick={() => setOpen(!open)} className="flex min-h-11 items-center rounded-lg px-2 text-xs hover:bg-surface md:min-h-8">
        <Meter ms={voice ? c.voice : c.live} />
      </button>
      {open && <Details place={place} />}
    </div>
  )
}

function Details({ place }: { place: string }) {
  const c = useConnection()
  const site = useSiteLatency(5000)
  return (
    <div role="group" aria-label="Connection details" tabIndex={-1} ref={(el) => el?.focus()} className={`pop-in absolute z-30 w-[min(20rem,86vw)] rounded-card border border-edge bg-bg-2 p-4 text-left text-sm shadow-card focus:outline-none ${place}`}>
      <dl className="space-y-4">
        <Row name="Voice" ms={c.voice} off={c.inCall ? undefined : 'Not in a call'}>Round trip on the connection that carries your call. This is the one that decides how you sound.</Row>
        <Row name="Live updates" ms={c.live}>How fast messages, typing and online dots travel, checked every 15 seconds.</Row>
        <Row name="Website" ms={site}>How long this website takes to answer a small request.</Row>
      </dl>
      <p className="mt-4 border-t border-edge pt-3 text-xs text-fg-muted">{LEVELS.map((l, i) => `${l.name} ${l.below === Infinity ? 'above 300' : i ? `${LEVELS[i - 1]?.below}–${l.below}` : `under ${l.below}`}`).join(', ')} ms.</p>
    </div>
  )
}

function Row({ name, ms, off, children }: { name: string; ms: Latency; off?: string | undefined; children: string }) {
  return (
    <div>
      <dt className="flex items-center justify-between gap-3 font-medium">{name}<span className="text-xs font-normal">{off ? <span className="text-fg-muted">{off}</span> : <Meter ms={ms} words />}</span></dt>
      <dd className="mt-1 text-xs leading-relaxed text-fg-muted">{children}</dd>
    </div>
  )
}
