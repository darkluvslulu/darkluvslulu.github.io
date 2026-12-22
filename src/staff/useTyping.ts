import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './client'

/** Who else is writing in this channel. Live only, never stored. */
export function useTyping(channelId: string, me: string) {
  const [typing, setTyping] = useState<string[]>([])
  const link = useRef<RealtimeChannel>(undefined)
  const last = useRef(0)

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const clear = (who: string) => { clearTimeout(timers.get(who)); timers.delete(who); setTyping([...timers.keys()]) }
    const channel = supabase.channel(`chat:${channelId}`, { config: { private: true } })
    link.current = channel
    channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
      const { by, stopped } = payload as { by: string; stopped?: boolean }
      if (by === me) return
      if (stopped) return clear(by)
      clearTimeout(timers.get(by))
      timers.set(by, setTimeout(() => clear(by), 5000))
      setTyping([...timers.keys()])
    }).subscribe()
    return () => {
      for (const t of timers.values()) clearTimeout(t)
      link.current = undefined
      void supabase.removeChannel(channel)
    }
  }, [channelId, me])

  const tell = useCallback((stopped = false) => {
    if (stopped ? last.current === 0 : Date.now() - last.current < 2500) return
    last.current = stopped ? 0 : Date.now()
    // Without a connection there is nobody to tell.
    if (link.current?.state === 'joined') void link.current.send({ type: 'broadcast', event: 'typing', payload: { by: me, stopped } })
  }, [me])

  return { typing, tell }
}
