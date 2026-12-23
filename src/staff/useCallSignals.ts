import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './client'
import { CLIPS, playClip, type Clip } from './alerts'
import { getVoice } from './voice'

export const CALL_EMOJI = ['👍', '❤️', '😂', '🔥', '🎉', '👏', '😮', '💀'] as const
type Signal = { by: string } & ({ kind: 'emoji'; emoji: string } | { kind: 'clip'; clip: string } | { kind: 'hand'; up: boolean } | { kind: 'hello' })
export interface Burst { id: number; by: string; emoji: string }

/** Reactions, raised hands and soundboard clips: live only, never stored. */
export function useCallSignals(channelId: string, me: string) {
  const [bursts, setBursts] = useState<Burst[]>([])
  const [hands, setHands] = useState<ReadonlySet<string>>(new Set())
  const link = useRef<RealtimeChannel>(undefined)
  const mine = useRef(false)
  const next = useRef(0)
  const lastClip = useRef(0)

  const receive = useCallback((s: Signal) => {
    if (s.kind === 'emoji' && (CALL_EMOJI as readonly string[]).includes(s.emoji)) {
      const id = next.current++
      setBursts((b) => [...b.slice(-11), { id, by: s.by, emoji: s.emoji }])
      setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 2600)
    } else if (s.kind === 'hand') {
      setHands((h) => { const n = new Set(h); if (s.up) n.add(s.by); else n.delete(s.by); return n })
    } else if (s.kind === 'clip' && Object.hasOwn(CLIPS, s.clip) && getVoice().soundboard && Date.now() - lastClip.current > 700) {
      lastClip.current = Date.now()
      playClip(s.clip as Clip)
    }
  }, [])

  const send = useCallback((s: Signal) => {
    receive(s)
    void link.current?.send({ type: 'broadcast', event: 'signal', payload: s })
  }, [receive])

  useEffect(() => {
    const channel = supabase.channel(`call:${channelId}`, { config: { private: true } })
    link.current = channel
    channel
      .on('broadcast', { event: 'signal' }, ({ payload }) => {
        const s = payload as Signal
        // Someone new asks who has a hand up.
        if (s.kind === 'hello') { if (mine.current) void channel.send({ type: 'broadcast', event: 'signal', payload: { by: me, kind: 'hand', up: true } satisfies Signal }) }
        else receive(s)
      })
      .subscribe((status) => { if (status === 'SUBSCRIBED') void channel.send({ type: 'broadcast', event: 'signal', payload: { by: me, kind: 'hello' } satisfies Signal }) })
    return () => { link.current = undefined; void supabase.removeChannel(channel) }
  }, [channelId, me, receive])

  return {
    bursts,
    hands,
    react: (emoji: string) => send({ by: me, kind: 'emoji', emoji }),
    clip: (clip: Clip) => { if (Date.now() - lastClip.current > 700) send({ by: me, kind: 'clip', clip }) },
    raise: (up: boolean) => { mine.current = up; send({ by: me, kind: 'hand', up }) },
  }
}
