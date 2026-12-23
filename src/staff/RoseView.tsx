import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { hueOf, useProfileCard } from './looks'
import type { Profile } from './client'
import { Rose } from './roseEngine'

/** The living rose: a petal for each member, lit while they're online, closed and thorned in a lockdown. */
export default function RoseView({ members, online, locked }: { members: Profile[]; online: ReadonlySet<string>; locked: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const rose = useRef<Rose>(undefined)
  const lastLook = useRef(0)
  const [failed, setFailed] = useState(false)
  const [over, setOver] = useState<{ id: string; x: number; y: number }>()
  const openCard = useProfileCard()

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
    made.halo.className = 'absolute inset-0 size-full opacity-80 mix-blend-screen blur-xl'
    el.prepend(made.halo, made.canvas)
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

  useEffect(() => {
    if (members.length === 0) return // still loading
    rose.current?.setPeople([...members].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => ({ id: m.id, hue: hueOf(m), here: online.has(m.id) })))
  }, [members, online])
  useEffect(() => rose.current?.setLocked(locked), [locked])

  // The rose keeps turning under a still mouse, so a name doesn't stay for long.
  useEffect(() => {
    if (!over) return
    const gone = setTimeout(() => setOver(undefined), 2500)
    return () => clearTimeout(gone)
  }, [over])

  const find = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left, y = e.clientY - r.top
    const id = rose.current?.whoIsAt(x / r.width, y / r.height)
    return id ? { id, x, y } : undefined
  }
  if (failed) return null
  const person = over && members.find((m) => m.id === over.id)
  return (
    // Everyone in it is also in the member list beside it, so it is only a picture to a screen reader.
    <div
      ref={box} role="img" aria-label={locked ? 'The rose, closed and red: the portal is locked down' : `The rose, with ${members.length} petals, ${members.filter((m) => online.has(m.id)).length} of them glowing`}
      onPointerMove={(e) => { if (e.pointerType === 'mouse' && e.timeStamp - lastLook.current > 60) { lastLook.current = e.timeStamp; setOver(find(e)) } }}
      onPointerLeave={() => setOver(undefined)}
      onClick={(e) => { const hit = find(e as unknown as PointerEvent<HTMLDivElement>); if (hit) openCard(hit.id) }}
      className={`relative size-full ${person ? 'cursor-pointer' : ''}`}
    >
      {over && person && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-edge bg-bg-2 px-3 py-1.5 text-sm whitespace-nowrap shadow-card" style={{ left: over.x, top: over.y - 14 }}>
          {person.display_name}<span className="ml-2 text-xs text-fg-muted">{online.has(person.id) ? 'Online' : 'Away'}</span>
        </div>
      )}
    </div>
  )
}
