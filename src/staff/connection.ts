import { useSyncExternalStore } from 'react'
import { supabase } from './client'
import type { Latency } from '../lib/latency'

/**
 * Two of the three connections the portal measures (the third, to the website, is in lib/latency):
 * - live: how long our WebSocket takes to answer a heartbeat. It carries messages, typing and presence.
 * - voice: round trip on the WebRTC connection that carries a call. Only exists during one.
 */
interface Connection { live: Latency; voice: Latency; inCall: boolean }
let now: Connection = { live: undefined, voice: undefined, inCall: false }
const listeners = new Set<() => void>()
function set(change: Partial<Connection>) {
  now = { ...now, ...change }
  for (const tell of listeners) tell()
}

supabase.realtime.onHeartbeat((status, latency) => {
  if (status === 'ok') { if (latency !== undefined) set({ live: Math.max(1, Math.round(latency)) }) }
  else if (status !== 'sent') set({ live: null })
})
/** Asks once as soon as we're connected, rather than after the first 15 seconds. Never twice: overlapping heartbeats look like a lost connection. */
let asked = false
export function firstReading() {
  if (asked || now.live !== undefined) return
  asked = true
  void supabase.realtime.sendHeartbeat()
}
window.addEventListener('offline', () => set({ live: null }))

export const setVoice = (voice: Latency, inCall = true) => set({ voice, inCall })
export const useConnection = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, () => now)
