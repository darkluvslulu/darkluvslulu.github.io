import { useEffect, useState } from 'react'
import { backend } from '../data/backend'

export interface DiscordMember { id: string; name: string; status: string; avatar: string; doing: string; voice: string }
/** off: the server's widget is switched off. missing: no server has that ID. */
export type Discord = { state: 'ok'; name: string; online: number; members: DiscordMember[] } | { state: 'off' | 'missing' | 'down' }

interface Widget {
  name: string
  presence_count: number
  channels: { id: string; name: string }[]
  members: { id: string; username: string; status: string; avatar_url: string; channel_id?: string | null; game?: { name: string } }[]
}

// Discord itself only refreshes the list this often.
const EVERY = 5 * 60_000

async function ask(): Promise<Discord> {
  try {
    const answer = await fetch(`https://discord.com/api/guilds/${backend.discordServerId}/widget.json`, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!answer.ok) return { state: answer.status === 403 ? 'off' : answer.status === 404 || answer.status === 400 ? 'missing' : 'down' }
    const w = (await answer.json()) as Widget
    // The answer can hold an invite link. It is left out on purpose: SORA has no public invite.
    return {
      state: 'ok',
      name: w.name,
      online: w.presence_count,
      members: w.members.map((m) => ({
        id: m.id, name: m.username, status: m.status, avatar: m.avatar_url, doing: m.game?.name ?? '',
        voice: w.channels.find((c) => c.id === m.channel_id)?.name ?? '',
      })),
    }
  } catch {
    return { state: 'down' }
  }
}

/** Who is online in the Discord server, or undefined while there is nothing to show. */
export function useDiscord(): Discord | undefined {
  const [discord, setDiscord] = useState<Discord>()
  useEffect(() => {
    if (!backend.discordServerId) return
    let live = true
    let last = 0
    const check = () => {
      if (document.hidden || Date.now() - last < EVERY - 1000) return
      last = Date.now()
      // A short outage keeps the last list.
      void ask().then((next) => { if (live) setDiscord((now) => (next.state === 'down' && now?.state === 'ok' ? now : next)) })
    }
    check()
    const timer = setInterval(check, EVERY)
    document.addEventListener('visibilitychange', check)
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [])
  return discord
}
