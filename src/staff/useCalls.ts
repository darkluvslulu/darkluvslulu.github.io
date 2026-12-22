import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './client'

/**
 * Who is in a call right now: channel id -> member ids. Each person in a call announces
 * themselves, and drops off by itself when their page closes. Members only (setup.sql).
 * onStart runs when someone else starts a call, but not for calls already going when the page opens.
 */
export function useCalls(userId: string, activeChannel: string | undefined, onStart: (channelId: string, by: string) => void): ReadonlyMap<string, string[]> {
  const [calls, setCalls] = useState<ReadonlyMap<string, string[]>>(new Map())
  const [ready, setReady] = useState(false)
  const channel = useRef<RealtimeChannel>(undefined)
  const started = useRef(onStart)
  useEffect(() => { started.current = onStart })

  useEffect(() => {
    const presence = supabase.channel('calls', { config: { private: true, presence: { key: userId } } })
    channel.current = presence
    let before: ReadonlyMap<string, string[]> | undefined
    const ended = new Map<string, number>()
    presence
      .on('presence', { event: 'sync' }, () => {
        const next = new Map<string, string[]>()
        for (const [member, places] of Object.entries(presence.presenceState<{ channel_id: string }>())) {
          for (const id of new Set(places.map((p) => p.channel_id))) next.set(id, [...(next.get(id) ?? []), member])
        }
        for (const id of before?.keys() ?? []) if (!next.has(id)) ended.set(id, Date.now())
        for (const [id, members] of next) {
          // A short gap is someone's connection dropping, not a new call.
          const isNew = before && !before.has(id) && Date.now() - (ended.get(id) ?? 0) > 10_000
          if (isNew && members[0] && !members.includes(userId)) started.current(id, members[0])
        }
        before = next
        setCalls(next)
      })
      .subscribe((status) => setReady(status === 'SUBSCRIBED'))
    return () => { channel.current = undefined; void supabase.removeChannel(presence) }
  }, [userId])

  // Announce again after a reconnect, too.
  useEffect(() => {
    if (!ready || !activeChannel) return
    const presence = channel.current
    void presence?.track({ channel_id: activeChannel })
    return () => void presence?.untrack()
  }, [ready, activeChannel])

  return calls
}
