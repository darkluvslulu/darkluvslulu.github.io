import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './client'

/**
 * Who is in a call right now: channel id -> member ids. Each person in a call announces
 * themselves, and drops off by itself when their page closes. Members only (setup.sql).
 */
export function useCalls(userId: string, activeChannel: string | undefined): ReadonlyMap<string, string[]> {
  const [calls, setCalls] = useState<ReadonlyMap<string, string[]>>(new Map())
  const [ready, setReady] = useState(false)
  const channel = useRef<RealtimeChannel>(undefined)

  useEffect(() => {
    const presence = supabase.channel('calls', { config: { private: true, presence: { key: userId } } })
    channel.current = presence
    presence
      .on('presence', { event: 'sync' }, () => {
        const next = new Map<string, string[]>()
        for (const [member, places] of Object.entries(presence.presenceState<{ channel_id: string }>())) {
          for (const id of new Set(places.map((p) => p.channel_id))) next.set(id, [...(next.get(id) ?? []), member])
        }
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
