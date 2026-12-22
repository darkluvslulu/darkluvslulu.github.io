import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { askBackend } from './backendFunction'
import type { Profile } from './client'

export interface Stream { id: string; member: string; login: string; title: string; game: string; viewers: number; started_at: string }
type Streams = ReadonlyMap<string, Stream>

const NONE: Streams = new Map()
/** Who is live on Twitch right now, by member id. */
export const LiveContext = createContext<Streams>(NONE)
export const useStreams = () => useContext(LiveContext)
export const useStream = (member: string | undefined) => useContext(LiveContext).get(member ?? '')

export const twitchUrl = (login: string) => `https://www.twitch.tv/${login}`
/** Twitch refreshes the picture every few minutes; the number gets past the browser's copy. */
export const thumbnail = (login: string, version: number) => `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-640x360.jpg?v=${version}`

/** Accepts a name, @name or a link to the channel. Undefined when it can't be a Twitch name. */
export function twitchName(input: string): string | null | undefined {
  const name = input.trim().toLowerCase().replace(/^(https?:\/\/)?((www|m)\.)?twitch\.tv\//, '').replace(/^@/, '').replace(/[/?#].*$/, '')
  if (!name) return null
  return /^[a-z0-9_]{2,25}$/.test(name) ? name : undefined
}

const EVERY = 60_000

/** Asks once a minute, less often in the background, and only when someone has added their Twitch. */
export function useLive(me: string, profiles: Profile[], onLive: (stream: Stream) => void) {
  const [streams, setStreams] = useState<Streams>(NONE)
  const [problem, setProblem] = useState<number>()
  const seen = useRef<Set<string>>(undefined)
  const latest = useRef(onLive)
  useEffect(() => { latest.current = onLive })
  const wanted = profiles.filter((p) => p.active && p.twitch).map((p) => `${p.id}:${p.twitch}`).sort().join()

  useEffect(() => {
    if (!wanted) return
    let stopped = false
    let last = 0
    let failures = 0
    const check = async () => {
      last = Date.now()
      const answer = await askBackend<{ live?: Stream[] }>({ action: 'twitch-live' })
      if (stopped) return
      if (!('data' in answer) || !answer.data.live) {
        failures++
        const status = 'status' in answer ? answer.status : 400
        const setup = status === 400 || status === 503
        setProblem(setup ? status : undefined)
        // A hiccup keeps the last answer for a moment; after that nobody is shown as live.
        if (setup || failures > 2) setStreams(NONE)
        return
      }
      failures = 0
      setProblem(undefined)
      const { live } = answer.data
      setStreams(new Map(live.map((s) => [s.member, s])))
      // Streams that were already running when the portal opened are shown, not announced.
      const known = seen.current
      seen.current = new Set([...(known ?? []), ...live.map((s) => s.id)])
      if (known) for (const s of live) if (!known.has(s.id) && s.member !== me) latest.current(s)
    }
    const maybe = () => {
      const gap = (document.visibilityState === 'visible' ? 1 : 3) * (failures ? 3 : 1) * EVERY
      if (Date.now() - last >= gap - 1000) void check()
    }
    const first = setTimeout(maybe)
    const timer = setInterval(maybe, EVERY)
    document.addEventListener('visibilitychange', maybe)
    return () => { stopped = true; clearTimeout(first); clearInterval(timer); document.removeEventListener('visibilitychange', maybe) }
  }, [wanted, me])

  return { streams: wanted ? streams : NONE, problem: wanted ? problem : undefined }
}
