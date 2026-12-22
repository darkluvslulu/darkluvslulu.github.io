import { useEffect, useRef, useState } from 'react'
import { ConnectionError, ConnectionErrorReason, DisconnectReason, Room, RoomEvent } from 'livekit-client'
import { Maximize2, Mic, MicOff, Minimize2, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react'
import { askBackend } from './backendFunction'
import { type Channel, type Profile } from './client'
import { play } from './alerts'
import { CallSound, CallStage, Clock, Ping } from './CallStage'

interface Props {
  channel: Channel
  profiles: Profile[]
  /** Fills the page, with the chat out of the way. */
  big: boolean
  onResize: () => void
  onConnected: () => void
  /** Called once when the call is over for this person, with a message if it wasn't their choice. */
  onEnd: (message: string) => void
}

// Everything that can change what the call looks like.
const CHANGES = [
  RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed,
  RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished,
  RoomEvent.ActiveSpeakersChanged, RoomEvent.ConnectionQualityChanged, RoomEvent.AudioPlaybackStatusChanged, RoomEvent.Reconnecting, RoomEvent.Reconnected,
] as const

async function pass(channelId: string): Promise<{ url: string; token: string } | string> {
  const answer = await askBackend<{ url: string; token: string }>({ channel_id: channelId })
  if ('data' in answer) return answer.data
  const { status } = answer
  if (status === 503 || status === 404) return 'Calls aren’t set up yet. Ask an admin.'
  if (status === 401 || status === 403) return 'You don’t have access to this call.'
  return 'Couldn’t start the call. Check your connection and try again.'
}

/** Says which side to look at when joining fails. LiveKit's own wording is kept, as it names the exact fault. */
function whyNot(error: unknown): string {
  const detail = error instanceof Error ? ` (${error.message.slice(0, 160)})` : ''
  if (error instanceof ConnectionError && error.reason === ConnectionErrorReason.NotAllowed) {
    return `The call server refused the site’s LiveKit keys. An admin needs to check them.${detail}`
  }
  if (error instanceof ConnectionError && error.reason === ConnectionErrorReason.ServerUnreachable) {
    return `Couldn’t reach the call server. Check your connection, and that a VPN or ad blocker isn’t blocking it.${detail}`
  }
  return `Couldn’t connect to the call.${detail}`
}

export default function Call({ channel, profiles, big, onResize, onConnected, onEnd }: Props) {
  const [room, setRoom] = useState<Room>()
  const [since, setSince] = useState(0)
  const [, redraw] = useState(0)
  const [problem, setProblem] = useState('')
  const handlers = useRef({ onConnected, onEnd })
  useEffect(() => { handlers.current = { onConnected, onEnd } })

  useEffect(() => {
    let live = true
    let joined = false
    const next = new Room({ adaptiveStream: true, dynacast: true })
    const end = (message: string) => {
      if (!live) return
      live = false
      handlers.current.onEnd(message)
    }
    for (const event of CHANGES) next.on(event, () => redraw((n) => n + 1))
    next.on(RoomEvent.ParticipantConnected, () => play('join'))
    next.on(RoomEvent.ParticipantDisconnected, () => play('leave'))
    next.on(RoomEvent.Disconnected, (reason) => {
      if (!joined) return // the failed connect below reports the real cause
      if (reason === DisconnectReason.CLIENT_INITIATED) end('')
      else if (reason === DisconnectReason.DUPLICATE_IDENTITY) end('You joined this call in another window.')
      else end(`The call was disconnected.${reason === undefined ? '' : ` (${DisconnectReason[reason]})`}`)
    })
    const join = async () => {
      const got = await pass(channel.id)
      if (!live) return
      if (typeof got === 'string') return end(got)
      try {
        await next.connect(got.url, got.token)
      } catch (e) {
        return end(whyNot(e))
      }
      joined = true
      if (!live) return void next.disconnect()
      setSince(Date.now())
      setRoom(next)
      play('join')
      handlers.current.onConnected()
      try {
        await next.localParticipant.setMicrophoneEnabled(true)
      } catch {
        if (live) setProblem('Your microphone is blocked or missing, so nobody can hear you. Allow it in your browser, then click the microphone.')
      }
    }
    void join()
    return () => { live = false; void next.disconnect() }
  }, [channel.id])

  const frame = `flex flex-col border-b border-line bg-[#0b0b0e] ${big ? 'min-h-0 flex-1' : 'h-[52dvh] shrink-0 md:h-[58dvh]'}`
  if (!room) return <div className={`${frame} items-center justify-center`}><p role="status" className="text-sm text-fg-muted">Joining the call in #{channel.name}…</p></div>

  const me = room.localParticipant
  const people = new Map(profiles.map((p) => [p.id, p]))
  const canShare = 'getDisplayMedia' in (navigator.mediaDevices ?? {})

  const toggle = async (what: 'microphone' | 'camera' | 'screen') => {
    setProblem('')
    try {
      if (what === 'microphone') await me.setMicrophoneEnabled(!me.isMicrophoneEnabled)
      else if (what === 'camera') await me.setCameraEnabled(!me.isCameraEnabled)
      else await me.setScreenShareEnabled(!me.isScreenShareEnabled, { audio: true })
    } catch (e) {
      // Closing the browser's "choose a screen" window is not a problem worth reporting.
      if (what === 'screen' && e instanceof DOMException && e.name === 'NotAllowedError') return
      setProblem(what === 'screen' ? 'Couldn’t share your screen.' : `Your ${what} is blocked, missing or in use by another app. Allow it in your browser and try again.`)
    }
  }
  const round = 'grid size-12 place-items-center rounded-full'
  const quiet = `${round} bg-surface text-fg hover:bg-line`
  const lit = `${round} bg-fg text-bg hover:bg-highlight`
  const icon = { 'aria-hidden': true, className: 'size-5', strokeWidth: 1.75 } as const

  return (
    <section aria-label={`Call in ${channel.name}`} className={frame}>
      <CallSound room={room} />
      <div className="flex h-12 shrink-0 items-center gap-4 px-4 md:px-6">
        <p className="min-w-0 truncate text-xs text-fg-muted">#{channel.name} · <Clock since={since} /></p>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {room.state === 'reconnecting' ? <p role="status" className="text-xs text-[#e9c46a]">Reconnecting…</p> : <Ping room={room} />}
          <button type="button" aria-pressed={big} aria-label="Large call" title={big ? 'Show the chat' : 'Make the call bigger'} onClick={onResize} className="-mr-2 grid size-11 place-items-center text-fg-muted hover:text-fg">
            {big ? <Minimize2 aria-hidden="true" className="size-4" strokeWidth={1.75} /> : <Maximize2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
          </button>
        </div>
      </div>
      <CallStage room={room} people={people} />
      {problem && <p role="alert" className="px-6 pt-3 text-center text-sm text-[#e8b4b4]">{problem}</p>}
      <div className="flex shrink-0 items-center justify-center gap-3 p-4">
        <button type="button" aria-pressed={me.isMicrophoneEnabled} aria-label="Microphone" title={me.isMicrophoneEnabled ? 'Mute' : 'Unmute'} onClick={() => void toggle('microphone')} className={me.isMicrophoneEnabled ? quiet : `${round} bg-[#4a2229] text-[#f0a3ab] hover:bg-[#5a2a32]`}>
          {me.isMicrophoneEnabled ? <Mic {...icon} /> : <MicOff {...icon} />}
        </button>
        <button type="button" aria-pressed={me.isCameraEnabled} aria-label="Camera" title={me.isCameraEnabled ? 'Turn camera off' : 'Turn camera on'} onClick={() => void toggle('camera')} className={me.isCameraEnabled ? lit : quiet}>
          {me.isCameraEnabled ? <Video {...icon} /> : <VideoOff {...icon} />}
        </button>
        {canShare && (
          <button type="button" aria-pressed={me.isScreenShareEnabled} aria-label="Share screen" title={me.isScreenShareEnabled ? 'Stop sharing' : 'Share your screen'} onClick={() => void toggle('screen')} className={me.isScreenShareEnabled ? lit : quiet}>
            <MonitorUp {...icon} />
          </button>
        )}
        {!room.canPlaybackAudio && <button type="button" onClick={() => void room.startAudio()} className="min-h-11 px-2 text-sm text-rose hover:text-fg">Turn on sound</button>}
        <button type="button" aria-label="Leave call" title="Leave" onClick={() => void room.disconnect()} className="grid h-12 w-16 place-items-center rounded-full bg-[#b3404e] text-white hover:bg-[#c74d5c]">
          <PhoneOff {...icon} />
        </button>
      </div>
    </section>
  )
}
