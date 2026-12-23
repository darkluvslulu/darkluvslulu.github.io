import { useEffect, useState } from 'react'
import { Track, type LocalVideoTrack, type Room } from 'livekit-client'

const cameraOf = (room: Room | undefined) => room?.localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined

/** True for a phone's back camera, whose picture must not be mirrored. */
export const facesAway = (track: { mediaStreamTrack?: MediaStreamTrack } | undefined) => track?.mediaStreamTrack?.getSettings().facingMode === 'environment'

/** Swaps between the front and back cameras of a phone or tablet, without leaving the call. */
export function useFlipCamera(room: Room | undefined, report: (problem: string) => void) {
  const [several, setSeveral] = useState(false)
  const [busy, setBusy] = useState(false)
  const on = room?.localParticipant.isCameraEnabled ?? false

  // Browsers only list every camera once one of them has been allowed.
  useEffect(() => {
    if (!on || !window.matchMedia('(any-pointer: coarse)').matches) return
    let live = true
    navigator.mediaDevices.enumerateDevices()
      .then((all) => { if (live) setSeveral(all.filter((d) => d.kind === 'videoinput').length > 1) })
      .catch(() => undefined)
    return () => { live = false }
  }, [on])

  const flip = async () => {
    const track = cameraOf(room)
    if (!track || busy) return
    const away = facesAway(track)
    const start = (back: boolean) => track.restartTrack({ facingMode: back ? 'environment' : 'user', resolution: { width: 1280, height: 720 } })
    setBusy(true)
    report('')
    try {
      await start(!away)
      if (facesAway(track) === away) report('Couldn’t find another camera to flip to.')
    } catch {
      // The first camera has already been let go by now, so it has to be started again.
      const back = await start(away).then(() => true, () => false)
      report(back ? 'Couldn’t switch to the other camera.' : 'Your camera stopped. Turn it off and on again.')
    }
    setBusy(false)
  }
  return { possible: on && several, busy, flip }
}
