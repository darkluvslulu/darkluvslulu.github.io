import { useEffect } from 'react'
import type { RemoteTrack, Room } from 'livekit-client'
import { setVoice } from './connection'

function roundTrip(report: RTCStatsReport | undefined): number | undefined {
  let found: number | undefined
  report?.forEach((s: RTCIceCandidatePairStats) => {
    if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded' && s.currentRoundTripTime !== undefined) found = s.currentRoundTripTime * 1000
  })
  return found === undefined ? undefined : Math.max(1, Math.round(found))
}

/** Round trip to the call server in ms, as measured on the connection that carries the sound and video. */
async function measure(room: Room): Promise<number | undefined> {
  for (const person of [room.localParticipant, ...room.remoteParticipants.values()]) {
    for (const { track } of person.trackPublications.values()) {
      const found = roundTrip(await (track as RemoteTrack | undefined)?.getRTCStatsReport())
      if (found !== undefined) return found
    }
  }
  // Nobody is sending anything yet: ask the connections themselves. Never the control channel's
  // figure, as that is a different connection and says nothing about the voice.
  for (const side of [room.engine.pcManager?.publisher, room.engine.pcManager?.subscriber]) {
    const found = roundTrip(await side?.getStats())
    if (found !== undefined) return found
  }
  return undefined
}

/** Keeps the voice connection's figure up to date for every meter on the page. */
export function useVoiceLatency(room: Room | undefined) {
  useEffect(() => {
    setVoice(undefined)
    if (!room) return () => setVoice(undefined, false)
    let live = true
    const check = () => void measure(room).catch(() => undefined).then((next) => { if (live) setVoice(room.state === 'connected' ? next : null) })
    check()
    const timer = setInterval(check, 2000)
    return () => { live = false; clearInterval(timer); setVoice(undefined, false) }
  }, [room])
}
