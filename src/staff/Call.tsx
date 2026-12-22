import { useEffect, useRef, useState } from 'react'
import { ConnectionError, ConnectionErrorReason, DisconnectReason, Room, RoomEvent, Track, type Participant, type RemoteTrack, type Track as MediaTrack } from 'livekit-client'
import { Maximize, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react'
import { supabase, type Channel, type Profile } from './client'
import { play } from './alerts'
import { Avatar } from './Avatar'

interface Props {
  channel: Channel
  profiles: Profile[]
  onConnected: () => void
  /** Called once when the call is over for this person, with a message if it wasn't their choice. */
  onEnd: (message: string) => void
}

// Everything that can change what the call looks like.
const CHANGES = [
  RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed,
  RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished,
  RoomEvent.ActiveSpeakersChanged, RoomEvent.AudioPlaybackStatusChanged, RoomEvent.Reconnecting, RoomEvent.Reconnected,
] as const

// The address Supabase gave the call-token function when it was deployed; renaming it there doesn't change this.
const CALL_FUNCTION = 'super-api'

async function pass(channelId: string): Promise<{ url: string; token: string } | string> {
  const { data, error } = await supabase.functions.invoke<{ url: string; token: string }>(CALL_FUNCTION, { body: { channel_id: channelId } })
  if (data) return data
  const status = error && 'context' in error && error.context instanceof Response ? error.context.status : 0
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

export default function Call({ channel, profiles, onConnected, onEnd }: Props) {
  const [room, setRoom] = useState<Room>()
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

  if (!room) return <p role="status" className="border-b border-line bg-bg-2 px-6 py-4 text-sm text-fg-muted">Joining the call in #{channel.name}…</p>

  const me = room.localParticipant
  const everyone: Participant[] = [me, ...room.remoteParticipants.values()]
  const people = new Map(profiles.map((p) => [p.id, p]))
  const screens = everyone.flatMap((p) => {
    const track = p.getTrackPublication(Track.Source.ScreenShare)?.track
    return track ? [{ p, track }] : []
  })
  const sounds = [...room.remoteParticipants.values()].flatMap((p) =>
    [...p.trackPublications.values()].flatMap((t) => (t.track?.kind === Track.Kind.Audio ? [t.track as RemoteTrack] : [])))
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
  const button = (on: boolean) => `grid size-11 place-items-center rounded-full ${on ? 'bg-fg text-bg hover:bg-highlight' : 'border border-line bg-surface text-fg hover:border-rose-2'}`
  const icon = { 'aria-hidden': true, className: 'size-5', strokeWidth: 1.5 } as const

  return (
    <section aria-label={`Call in ${channel.name}`} className="flex max-h-[60dvh] shrink-0 flex-col border-b border-line bg-bg-2">
      {sounds.map((t) => <Sound key={t.sid} track={t} />)}
      <div className="min-h-0 overflow-y-auto p-4 md:px-6">
        {screens.map(({ p, track }) => (
          <div key={track.sid ?? p.identity} className="mb-3 h-[34dvh]">
            <Screen track={track} label={p === me ? 'Your screen' : `${people.get(p.identity)?.display_name ?? 'Member'}’s screen`} />
          </div>
        ))}
        <ul className="flex flex-wrap gap-3">
          {everyone.map((p) => {
            const camera = p.isCameraEnabled ? p.getTrackPublication(Track.Source.Camera)?.track : undefined
            const profile = people.get(p.identity)
            return (
              <li key={p.identity} className={`relative grid h-28 w-40 place-items-center overflow-hidden rounded-xl border bg-surface ${p.isSpeaking ? 'border-rose' : 'border-line'}`}>
                {camera ? <Picture track={camera} mirrored={p === me} className="object-cover" /> : <Avatar profile={profile} className="mb-4 size-12 text-lg" />}
                <p className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-bg/70 px-2 py-1 text-xs">
                  {!p.isMicrophoneEnabled && <MicOff aria-label="Muted" className="size-3.5 shrink-0 text-fg-muted" strokeWidth={1.5} />}
                  <span className="truncate">{profile?.display_name ?? 'Member'}{p === me && ' (you)'}</span>
                </p>
              </li>
            )
          })}
        </ul>
      </div>
      {room.state === 'reconnecting' && <p role="status" className="px-6 pb-2 text-xs text-fg-muted">Reconnecting…</p>}
      {problem && <p role="alert" className="px-6 pb-2 text-sm text-[#e8b4b4]">{problem}</p>}
      <div className="flex items-center gap-2 px-4 pb-4 md:px-6">
        <button type="button" aria-pressed={me.isMicrophoneEnabled} aria-label="Microphone" title={me.isMicrophoneEnabled ? 'Mute' : 'Unmute'} onClick={() => void toggle('microphone')} className={button(me.isMicrophoneEnabled)}>
          {me.isMicrophoneEnabled ? <Mic {...icon} /> : <MicOff {...icon} />}
        </button>
        <button type="button" aria-pressed={me.isCameraEnabled} aria-label="Camera" title={me.isCameraEnabled ? 'Turn camera off' : 'Turn camera on'} onClick={() => void toggle('camera')} className={button(me.isCameraEnabled)}>
          {me.isCameraEnabled ? <Video {...icon} /> : <VideoOff {...icon} />}
        </button>
        {canShare && (
          <button type="button" aria-pressed={me.isScreenShareEnabled} aria-label="Share screen" title={me.isScreenShareEnabled ? 'Stop sharing' : 'Share your screen'} onClick={() => void toggle('screen')} className={button(me.isScreenShareEnabled)}>
            <MonitorUp {...icon} />
          </button>
        )}
        {!room.canPlaybackAudio && <button type="button" onClick={() => void room.startAudio()} className="min-h-11 px-3 text-sm text-rose hover:text-fg">Turn on sound</button>}
        <p className="ml-auto hidden truncate text-xs text-fg-muted sm:block">#{channel.name}</p>
        <button type="button" onClick={() => void room.disconnect()} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-pill bg-[#a33d4a] px-5 text-sm font-medium text-white hover:bg-[#b84a58] sm:ml-3">
          <PhoneOff aria-hidden="true" className="size-4" strokeWidth={1.75} /> Leave
        </button>
      </div>
    </section>
  )
}

function Picture({ track, mirrored = false, className }: { track: MediaTrack; mirrored?: boolean; className: string }) {
  const el = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = el.current
    if (!video) return
    track.attach(video)
    return () => void track.detach(video)
  }, [track])
  return <video ref={el} autoPlay playsInline muted className={`absolute inset-0 size-full ${className} ${mirrored ? '-scale-x-100' : ''}`} />
}

function Screen({ track, label }: { track: MediaTrack; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} className="relative h-full overflow-hidden rounded-xl border border-line bg-black">
      <Picture track={track} className="object-contain" />
      <p className="absolute bottom-0 left-0 rounded-tr-lg bg-bg/70 px-2 py-1 text-xs">{label}</p>
      <button type="button" aria-label={`${label}, full screen`} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())} className="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-bg/70 text-fg hover:bg-surface">
        <Maximize aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  )
}

function Sound({ track }: { track: RemoteTrack }) {
  const el = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const audio = el.current
    if (!audio) return
    track.attach(audio)
    return () => void track.detach(audio)
  }, [track])
  return <audio ref={el} autoPlay />
}
