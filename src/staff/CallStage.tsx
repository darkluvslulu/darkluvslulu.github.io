import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ConnectionQuality, Track, type Participant, type RemoteTrack, type Room, type Track as MediaTrack } from 'livekit-client'
import { Maximize, MicOff, MonitorUp, TriangleAlert } from 'lucide-react'
import type { Profile } from './client'
import { hueOf } from './looks'
import { Avatar } from './Avatar'
import { useStreams, type Stream } from './live'
import { StreamStill, StreamTile } from './StreamTile'
import type { Burst } from './useCallSignals'

interface Item { key: string; person: Participant; screen?: MediaTrack; stream?: Stream }

/** Everyone in the call, as large as fits. One tile can take the stage; a shared screen does so by itself. */
export function CallStage({ room, people, hands, bursts, onGrow }: { room: Room; people: ReadonlyMap<string, Profile>; hands: ReadonlySet<string>; bursts: Burst[]; onGrow: (() => void) | undefined }) {
  // undefined: nothing chosen yet, so a shared screen or a Twitch stream leads. null: the person asked for the grid.
  const [chosen, setChosen] = useState<string | null>()
  const me = room.localParticipant
  const everyone: Participant[] = [me, ...room.remoteParticipants.values()]
  const screens = everyone.flatMap((person): Item[] => {
    const screen = person.getTrackPublication(Track.Source.ScreenShare)?.track
    return screen ? [{ key: `screen-${person.identity}`, person, screen }] : []
  })
  // A live member's stream is their picture. With their camera on, it gets a tile of its own.
  const streams = useStreams()
  const items: Item[] = [...screens, ...everyone.flatMap((person): Item[] => {
    const tile = { key: person.identity, person }
    const stream = streams.get(person.identity)
    if (!stream) return [tile]
    return person.isCameraEnabled ? [{ key: `live-${person.identity}`, person, stream }, tile] : [{ ...tile, stream }]
  })]
  const lead = items.find((i) => i.key === chosen) ?? (chosen === null ? undefined : screens[0] ?? items.find((i) => i.stream && i.person !== me))

  const area = useRef<HTMLUListElement>(null)
  const width = useTileWidth(area, items.length, lead !== undefined)
  const tile = (item: Item, size: Size) => {
    const profile = people.get(item.person.identity)
    // Streamers don't get their own stream played back to them.
    if (item.stream && size === 'lead' && item.person !== me) {
      const extras = (hands.has(item.person.identity) ? '✋' : '') + bursts.filter((b) => b.by === item.person.identity).map((b) => b.emoji).join('')
      return <StreamTile key={item.stream.login} stream={item.stream} name={profile?.display_name ?? 'Member'} speaking={item.person.isSpeaking} muted={!item.person.isMicrophoneEnabled} extras={extras} onGrow={onGrow} onClose={() => setChosen(null)} />
    }
    return <Tile item={item} profile={profile} own={item.person === me} size={size} hand={!item.screen && hands.has(item.person.identity)} bursts={item.screen ? [] : bursts.filter((b) => b.by === item.person.identity)} onPick={() => setChosen(size === 'lead' ? null : item.key)} />
  }

  if (lead) {
    const rest = items.filter((i) => i !== lead)
    // The others go beside a stream rather than below it: Twitch's player needs the height.
    const beside = lead.stream !== undefined && lead.person !== me
    return (
      <div className={`relative flex min-h-0 flex-1 flex-col gap-3 px-3 md:px-5 ${beside ? 'md:flex-row' : ''}`}>
        <div className="min-h-0 min-w-0 flex-1">{tile(lead, 'lead')}</div>
        {rest.length > 0 && (
          <ul className={`flex h-20 shrink-0 gap-2 overflow-x-auto ${beside ? 'md:h-auto md:w-36 md:flex-col md:justify-center-safe md:overflow-y-auto' : 'md:h-24 [&>:first-child]:ml-auto [&>:last-child]:mr-auto'}`}>
            {rest.map((i) => <li key={i.key} className={`aspect-video h-full shrink-0 ${beside ? 'md:h-auto md:w-full' : ''}`}>{tile(i, 'strip')}</li>)}
          </ul>
        )}
      </div>
    )
  }
  return (
    <ul ref={area} className="relative mx-3 flex min-h-0 flex-1 flex-wrap content-center justify-center gap-3 overflow-y-auto md:mx-5">
      {items.map((i) => <li key={i.key} style={{ width }} className="aspect-video">{tile(i, 'grid')}</li>)}
    </ul>
  )
}

const GAP = 12

/** The widest 16:9 tile that lets everyone fit in the space there is. */
function useTileWidth(area: React.RefObject<HTMLElement | null>, count: number, off: boolean): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = area.current
    if (!el || off) return
    const observer = new ResizeObserver(() => {
      let best = 0
      for (let columns = 1; columns <= count; columns++) {
        const rows = Math.ceil(count / columns)
        const byWidth = (el.clientWidth - GAP * (columns - 1)) / columns
        const byHeight = ((el.clientHeight - GAP * (rows - 1)) / rows) * (16 / 9)
        best = Math.max(best, Math.min(byWidth, byHeight))
      }
      setWidth(Math.max(120, Math.floor(best)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [area, count, off])
  return width
}

type Size = 'grid' | 'lead' | 'strip'

function Tile({ item, profile, own, size, hand, bursts, onPick }: { item: Item; profile: Profile | undefined; own: boolean; size: Size; hand: boolean; bursts: Burst[]; onPick: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const { person, screen, stream } = item
  const name = profile?.display_name ?? 'Member'
  const label = screen ? (own ? 'Your screen' : `${name}’s screen`) : `${name}${own ? ' (you)' : ''}`
  const camera = screen || !person.isCameraEnabled ? undefined : person.getTrackPublication(Track.Source.Camera)?.track
  const weak = !screen && (person.connectionQuality === ConnectionQuality.Poor || person.connectionQuality === ConnectionQuality.Lost)
  const small = size === 'strip'
  const hue = profile ? hueOf(profile) : 280
  const picture = screen ?? camera
  const still = picture ? undefined : stream
  return (
    <div
      ref={box}
      className="group relative grid size-full place-items-center overflow-hidden rounded-2xl bg-black"
      style={picture ? undefined : { background: `radial-gradient(circle at 50% 40%, hsl(${hue} 30% 26%), hsl(${hue} 26% 13%))` }}
    >
      {picture
        ? <Picture track={picture} mirrored={own && !screen} className={screen || size === 'lead' ? 'object-contain' : 'object-cover'} />
        : <span className="relative grid place-items-center"><Pulse person={person} hue={hue} /><Avatar profile={profile} className={`shadow-card ${small ? 'size-10 text-base' : 'size-12 text-lg md:size-24 md:text-4xl'}`} /></span>}
      {still && <StreamStill login={still.login} />}
      {/* Drawn on top, so video never covers it. */}
      <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-2xl ring-[3px] ring-highlight transition-opacity duration-150 ring-inset ${!screen && person.isSpeaking ? 'opacity-100' : 'opacity-0'}`} />
      <button type="button" onClick={onPick} aria-label={size === 'lead' ? 'Show everyone' : `Focus on ${label}`} className="absolute inset-0 rounded-2xl" />
      <p className={`pointer-events-none absolute flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg bg-black/60 ${small ? 'bottom-1 left-1 px-1.5 py-0.5 text-[0.6875rem]' : 'bottom-1.5 left-1.5 px-2 py-0.5 text-xs md:bottom-2.5 md:left-2.5 md:px-2.5 md:py-1 md:text-sm'}`}>
        {screen && <MonitorUp aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />}
        {!screen && !person.isMicrophoneEnabled && <MicOff aria-label="Muted" className="size-3.5 shrink-0 text-[#f0a3ab]" strokeWidth={1.75} />}
        {still && <span className="shrink-0 rounded bg-[#c62f45] px-1 py-0.5 text-[0.6rem] leading-none font-semibold tracking-wider text-white">LIVE</span>}
        <span className="truncate">{label}</span>
        {weak && <TriangleAlert aria-label="Weak connection" className="size-3.5 shrink-0 text-[#f0a3ab]" strokeWidth={2} />}
      </p>
      {hand && <span role="img" aria-label={`${name} has a hand up`} className={`pointer-events-none absolute rounded-full bg-black/60 ${small ? 'top-1 left-1 px-1 text-sm' : 'top-2 left-2 px-2 py-0.5 text-xl md:text-2xl'}`}>✋</span>}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-1/4 flex justify-center gap-1">
        {bursts.map((b) => <span key={b.id} className={`call-burst ${small ? 'text-2xl' : 'text-4xl md:text-5xl'}`}>{b.emoji}</span>)}
      </span>
      {picture && !small && (
        <button type="button" aria-label={`${label}, full screen`} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.().catch(() => undefined))} className="absolute top-2.5 right-2.5 grid size-10 place-items-center rounded-full bg-black/60 text-fg hover:bg-surface">
          <Maximize aria-hidden="true" className="size-4" strokeWidth={1.5} />
        </button>
      )}
    </div>
  )
}

/** A halo that swells with the voice. */
function Pulse({ person, hue }: { person: Participant; hue: number }) {
  const ring = useRef<HTMLSpanElement>(null)
  const talking = person.isSpeaking
  useEffect(() => {
    const el = ring.current
    if (!el || !talking || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => { el.style.transform = `scale(${1.12 + Math.min(1, person.audioLevel * 2) * 0.4})` }, 120)
    return () => { clearInterval(timer); el.style.transform = '' }
  }, [person, talking])
  return <span ref={ring} aria-hidden="true" className={`absolute inset-0 scale-105 rounded-full transition-[transform,opacity] duration-200 ${talking ? 'opacity-100' : 'opacity-0'}`} style={{ background: `hsl(${hue} 60% 65% / 0.45)` }} />
}

/** Light behind the tiles, in the colours of whoever is talking. */
export function CallGlow({ room, people, hue }: { room: Room; people: ReadonlyMap<string, Profile>; hue: number | null | undefined }) {
  const everyone: Participant[] = [room.localParticipant, ...room.remoteParticipants.values()]
  const talking = everyone.some((p) => p.isSpeaking)
  const light = (h: number, x: number) => ({ background: `radial-gradient(70% 90% at ${x}% 100%, hsl(${h} 60% 50% / 0.38), transparent 70%)` })
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className={`absolute inset-0 transition-opacity duration-1000 ${talking ? 'opacity-30' : 'opacity-60'}`} style={light(hue ?? 285, 50)} />
      {everyone.map((p, i) => {
        const profile = people.get(p.identity)
        return <span key={p.identity} className={`absolute inset-0 transition-opacity duration-700 ${p.isSpeaking ? 'opacity-100' : 'opacity-0'}`} style={light(profile ? hueOf(profile) : 285, ((i + 0.5) / everyone.length) * 100)} />
      })}
    </div>
  )
}

function Picture({ track, mirrored, className }: { track: MediaTrack; mirrored: boolean; className: string }) {
  const el = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = el.current
    if (!video) return
    track.attach(video)
    return () => void track.detach(video)
  }, [track])
  return <video ref={el} autoPlay playsInline muted className={`absolute inset-0 size-full ${className} ${mirrored ? '-scale-x-100' : ''}`} />
}

/** What the others are saying and sharing. Kept apart from the tiles, so rearranging them never cuts the sound. */
export function CallSound({ room, silent }: { room: Room; silent: boolean }): ReactNode {
  return [...room.remoteParticipants.values()].flatMap((p) =>
    [...p.trackPublications.values()].flatMap((t) => (t.track?.kind === Track.Kind.Audio ? [<Sound key={t.track.sid} track={t.track as RemoteTrack} silent={silent} />] : [])))
}

function Sound({ track, silent }: { track: RemoteTrack; silent: boolean }) {
  const el = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const audio = el.current
    if (!audio) return
    track.attach(audio)
    return () => void track.detach(audio)
  }, [track])
  useEffect(() => { if (el.current) el.current.muted = silent }, [track, silent])
  return <audio ref={el} autoPlay />
}

// ---------- Connection ----------

/** Round trip to the call server in ms, as measured on the connection that carries the sound and video. */
async function measure(room: Room): Promise<number | undefined> {
  for (const person of [room.localParticipant, ...room.remoteParticipants.values()]) {
    for (const { track } of person.trackPublications.values()) {
      const report = await (track as RemoteTrack | undefined)?.getRTCStatsReport()
      let found: number | undefined
      report?.forEach((s: RTCIceCandidatePairStats) => {
        if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded' && s.currentRoundTripTime !== undefined) found = s.currentRoundTripTime * 1000
      })
      if (found !== undefined) return Math.max(1, Math.round(found))
    }
  }
  // Some browsers leave it out of those figures; the control connection to the same server is the next best.
  const { rtt } = room.engine.client
  return rtt > 0 ? Math.round(rtt) : undefined
}

export function Ping({ room }: { room: Room }) {
  const [ms, setMs] = useState<number>()
  useEffect(() => {
    let live = true
    const check = () => void measure(room).catch(() => undefined).then((next) => { if (live) setMs(next) })
    check()
    const timer = setInterval(check, 2000)
    return () => { live = false; clearInterval(timer) }
  }, [room])
  const level = ms === undefined ? 0 : ms < 100 ? 3 : ms < 200 ? 2 : 1
  const colour = ['text-fg-muted', 'text-[#f08a94]', 'text-[#e9c46a]', 'text-[#7fd1a0]'][level] ?? ''
  return (
    <p title="Your connection to the call server. Lower is better." className={`flex items-center gap-2 text-xs tabular-nums ${colour}`}>
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {[1, 2, 3].map((bar) => <span key={bar} style={{ height: 3 + bar * 3 }} className={`w-1 rounded-sm bg-current ${bar <= level ? '' : 'opacity-25'}`} />)}
      </span>
      <span className="sr-only">Ping: </span>{ms === undefined ? 'Measuring…' : `${ms} ms`}
    </p>
  )
}

export function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(since)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const s = Math.max(0, Math.floor((now - since) / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return <span className="tabular-nums">{s >= 3600 && `${Math.floor(s / 3600)}:`}{two(Math.floor(s / 60) % 60)}:{two(s % 60)}</span>
}
