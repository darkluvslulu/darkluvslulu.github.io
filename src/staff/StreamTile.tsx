import { useEffect, useRef, useState } from 'react'
import { ExternalLink, LayoutGrid, MicOff } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { thumbnail, twitchUrl, type Stream } from './live'

/** Twitch's latest still of a stream. Shows nothing when there isn't one. */
export function StreamStill({ login }: { login: string }) {
  const [version] = useState(() => Math.floor(Date.now() / 300_000))
  const [broken, setBroken] = useState(false)
  return broken ? null : <img src={thumbnail(login, version)} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="absolute inset-0 size-full object-cover" />
}

/**
 * Someone's Twitch stream on the call's stage. Twitch wants its player to be at least 400 x 300 with
 * nothing on top of it, so the name goes above it and smaller spaces get the still.
 */
export function StreamTile({ stream, name, speaking, muted, extras, onGrow, onClose }: { stream: Stream; name: string; speaking: boolean; muted: boolean; extras: string; onGrow: (() => void) | undefined; onClose: () => void }) {
  const space = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState<boolean>()
  useEffect(() => {
    const el = space.current
    if (!el) return
    // The small pop-out window always gets the still.
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      if (el.ownerDocument === document && el.clientWidth >= 400 && el.clientHeight >= 300) setFits(true)
      // The space is small for a moment while the call changes size; that must not restart the stream.
      else timer = setTimeout(() => setFits(false), 300)
    })
    observer.observe(el)
    return () => { clearTimeout(timer); observer.disconnect() }
  }, [])
  // Muted at first: their voice already comes through the call, and the stream runs some seconds behind.
  const player = `https://player.twitch.tv/?${new URLSearchParams({ channel: stream.login, parent: window.location.hostname, muted: 'true', autoplay: 'true' }).toString()}`
  return (
    <section data-stream aria-label={`${name}’s Twitch stream`} className={`flex size-full flex-col overflow-hidden rounded-2xl border-[3px] bg-black transition-colors duration-150 ${speaking ? 'border-highlight' : 'border-transparent'}`}>
      <div className="flex h-9 shrink-0 items-center gap-2 bg-bg-2 pl-3 text-xs md:text-sm">
        <span className="shrink-0 rounded bg-[#c62f45] px-1.5 py-0.5 text-[0.65rem] leading-none font-semibold tracking-wider text-white">LIVE</span>
        {muted && <MicOff aria-label="Muted" className="size-3.5 shrink-0 text-[#f0a3ab]" strokeWidth={1.75} />}
        <span className="shrink-0 font-medium">{name}</span>
        <span className="min-w-0 flex-1 truncate text-fg-muted">{stream.title}</span>
        {extras && <span aria-hidden="true" className="shrink-0 text-lg leading-none">{extras}</span>}
        <button type="button" aria-label="Show everyone" title="Show everyone" onClick={onClose} className="grid h-full w-11 shrink-0 place-items-center text-fg-muted hover:text-fg"><LayoutGrid aria-hidden="true" className="size-4" strokeWidth={1.75} /></button>
      </div>
      <div ref={space} className="relative grid min-h-0 flex-1 place-items-center">
        {fits && <iframe title={`${name} on Twitch`} src={player} allow="autoplay; fullscreen" allowFullScreen className="absolute inset-0 size-full" />}
        {fits === false && (
          <>
            <StreamStill login={stream.login} />
            <div className="relative flex flex-wrap justify-center gap-2">
            {/* Phones are too narrow for the player at any height. */}
            {onGrow && <button type="button" onClick={onGrow} className={`${buttonClass()} max-md:hidden`}>Watch here</button>}
            <a href={twitchUrl(stream.login)} target="_blank" rel="noopener noreferrer" className={buttonClass(onGrow ? 'secondary' : 'primary') + ' !bg-bg-2 !text-fg'}>Watch on Twitch <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.5} /></a>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
