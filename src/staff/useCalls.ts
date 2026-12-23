import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { askBackend } from './backendFunction'
import { supabase } from './client'

type Calls = ReadonlyMap<string, string[]>

/**
 * Who is in a call right now: channel id -> member ids.
 *
 * The call server is the source: the staff function asks it who is really connected, and only about channels this
 * member may open. Members' live announcements are just a hint that it's worth asking again. (Until the function in
 * Supabase has been updated, the announcements themselves are used, as before.)
 *
 * onStart runs when someone else starts a call, but not for calls already going when the page opens.
 */
export function useCalls(userId: string, activeChannel: string | undefined, onStart: (channelId: string, by: string) => void): Calls {
  const [calls, setCalls] = useState<Calls>(new Map())
  const [source, setSource] = useState<'server' | 'announcements'>()
  const [ready, setReady] = useState(false)
  const channel = useRef<RealtimeChannel>(undefined)
  const started = useRef(onStart)
  const from = useRef<typeof source>(undefined)
  const before = useRef<Calls>(undefined)
  const ended = useRef(new Map<string, number>())
  useEffect(() => { started.current = onStart })

  const update = useCallback((next: Calls) => {
    for (const id of before.current?.keys() ?? []) if (!next.has(id)) ended.current.set(id, Date.now())
    for (const [id, members] of next) {
      // A short gap is someone's connection dropping, not a new call.
      const isNew = before.current && !before.current.has(id) && Date.now() - (ended.current.get(id) ?? 0) > 10_000
      if (isNew && members[0] && !members.includes(userId)) started.current(id, members[0])
    }
    before.current = next
    setCalls(next)
  }, [userId])

  const ask = useCallback(async () => {
    const answer = await askBackend<{ calls?: Record<string, string[]> }>({ action: 'call-roster' })
    if ('data' in answer && answer.data.calls) {
      from.current = 'server'
      update(new Map(Object.entries(answer.data.calls)))
    } else if (from.current === undefined) {
      // 503: calls aren't set up at all. Anything else unexpected is a function from before this existed.
      if ('data' in answer || [400, 404].includes(answer.status)) from.current = 'announcements'
      else return
    }
    setSource(from.current)
  }, [update])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const again = () => {
      timer = setTimeout(() => {
        if (document.visibilityState === 'visible' && from.current !== 'announcements') void ask()
        again()
      }, before.current?.size ? 20_000 : 60_000)
    }
    const first = setTimeout(() => void ask())
    again()
    const back = () => { if (document.visibilityState === 'visible') void ask() }
    document.addEventListener('visibilitychange', back)
    return () => { clearTimeout(first); clearTimeout(timer); document.removeEventListener('visibilitychange', back) }
  }, [ask])

  useEffect(() => {
    const presence = supabase.channel('calls', { config: { private: true, presence: { key: userId } } })
    channel.current = presence
    let hints: ReturnType<typeof setTimeout>[] = []
    presence
      .on('presence', { event: 'sync' }, () => {
        if (from.current !== 'announcements') {
          for (const t of hints) clearTimeout(t)
          // Twice, as the call server can be a moment behind.
          hints = [setTimeout(() => void ask(), 700), setTimeout(() => void ask(), 3500)]
          return
        }
        const next = new Map<string, string[]>()
        for (const [member, places] of Object.entries(presence.presenceState<{ channel_id?: string }>())) {
          for (const id of new Set(places.flatMap((p) => p.channel_id ?? []))) next.set(id, [...(next.get(id) ?? []), member])
        }
        update(next)
      })
      .subscribe((status) => setReady(status === 'SUBSCRIBED'))
    return () => { for (const t of hints) clearTimeout(t); channel.current = undefined; void supabase.removeChannel(presence) }
  }, [userId, ask, update])

  // Announce again after a reconnect, too. Which channel it is stays private once the server can be asked.
  useEffect(() => {
    if (!ready || !activeChannel || !source) return
    const presence = channel.current
    void presence?.track(source === 'server' ? { at: Date.now() } : { channel_id: activeChannel })
    return () => void presence?.untrack()
  }, [ready, activeChannel, source])

  // This page's own call is known at first hand.
  return useMemo(() => {
    if (!activeChannel || calls.get(activeChannel)?.includes(userId)) return calls
    return new Map(calls).set(activeChannel, [...(calls.get(activeChannel) ?? []), userId])
  }, [calls, activeChannel, userId])
}
