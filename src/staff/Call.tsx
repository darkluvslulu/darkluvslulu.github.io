import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ConnectionError, ConnectionErrorReason, DisconnectReason, Room, RoomEvent, Track, type LocalAudioTrack } from 'livekit-client'
import { Hand, Headphones, HeadphoneOff, Maximize2, Mic, MicOff, Minimize2, MonitorUp, PhoneOff, PictureInPicture2, Settings, Smile, SwitchCamera, Video, VideoOff } from 'lucide-react'
import { askBackend } from './backendFunction'
import { type Channel, type Profile } from './client'
import { play } from './alerts'
import { CallGlow, CallSound, CallStage, Clock } from './CallStage'
import { useVoiceLatency } from './useVoiceLatency'
import { ConnectionMeter } from './ConnectionMeter'
import { CallSettings, Pop, Reactions } from './CallTools'
import { useCallSignals } from './useCallSignals'
import { useCallOnPhone } from './useCallOnPhone'
import { usePopOut } from './usePopOut'
import { useFlipCamera } from './useFlipCamera'
import { ResizeBar } from './ResizeBar'
import { callHeight, getVoice, isTyping, keyName, micOptions, useVoice } from './voice'

interface Props {
  channel: Channel
  /** "#general", or the other person's name in a direct chat. */
  label: string
  me: string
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

async function pass(channelId: string): Promise<{ url: string; token: string; paused?: boolean } | string> {
  const answer = await askBackend<{ url: string; token: string; paused?: boolean }>({ channel_id: channelId })
  if ('data' in answer) return answer.data
  const { status } = answer
  if (status === 423) return 'An admin has locked the portal for now, so only admins can join calls.'
  if (status === 409) return 'This channel is full. Try again when someone leaves.'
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

export default function Call({ channel, label, me: myId, profiles, big, onResize, onConnected, onEnd }: Props) {
  const [room, setRoom] = useState<Room>()
  const [since, setSince] = useState(0)
  const [, redraw] = useState(0)
  const [problem, setProblem] = useState('')
  const [deaf, setDeaf] = useState(false)
  const [open, setOpen] = useState<'reactions' | 'settings'>()
  const signals = useCallSignals(channel.id, myId)
  const pop = usePopOut()
  const phone = useCallOnPhone(room)
  const camera = useFlipCamera(room, setProblem)
  useVoiceLatency(room)
  const voice = useVoice()
  const handlers = useRef({ onConnected, onEnd })
  useEffect(() => { handlers.current = { onConnected, onEnd } })

  useEffect(() => {
    let live = true
    let joined = false
    const next = new Room({
      adaptiveStream: true, dynacast: true, audioCaptureDefaults: micOptions(getVoice()),
      ...(getVoice().camera && { videoCaptureDefaults: { deviceId: getVoice().camera } }),
      ...(getVoice().speaker && { audioOutput: { deviceId: getVoice().speaker } }),
    })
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
      if (got.paused) return setProblem('An admin has paused your microphone for now. You can still listen.')
      if (getVoice().joinMuted || getVoice().pushToTalk) return
      try {
        await next.localParticipant.setMicrophoneEnabled(true)
      } catch {
        if (live) setProblem('Your microphone is blocked or missing, so nobody can hear you. Allow it in your browser, then click the microphone.')
      }
    }
    void join()
    return () => { live = false; void next.disconnect() }
  }, [channel.id])

  // Settings changed during the call take effect straight away.
  useEffect(() => { if (room) void room.switchActiveDevice('audiooutput', voice.speaker || 'default').catch(() => undefined) }, [room, voice.speaker])
  useEffect(() => { if (room?.localParticipant.isCameraEnabled) void room.switchActiveDevice('videoinput', voice.camera || 'default').catch(() => setProblem('Couldn’t switch to that camera.')) }, [room, voice.camera])
  const micKey = JSON.stringify(micOptions(voice))
  const usedMic = useRef(micKey)
  useEffect(() => {
    if (!room || usedMic.current === micKey) return
    usedMic.current = micKey
    const options = JSON.parse(micKey) as ReturnType<typeof micOptions>
    const track = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track as LocalAudioTrack | undefined
    void track?.restartTrack({ deviceId: 'default', ...options }).catch(() => setProblem('Couldn’t switch to that microphone.'))
  }, [room, micKey])
  // Also reaches people who join later, as every change to the call draws this again.
  useEffect(() => { for (const p of room?.remoteParticipants.values() ?? []) p.setVolume(voice.volumes[p.identity] ?? 1) })

  // The microphone takes a moment to switch, so quick presses are caught up with rather than lost.
  const wanted = useRef(false)
  const switching = useRef(false)
  const setMic = async (on: boolean) => {
    if (!room) return
    wanted.current = on
    if (switching.current) return
    switching.current = true
    try {
      while (room.localParticipant.isMicrophoneEnabled !== wanted.current) await room.localParticipant.setMicrophoneEnabled(wanted.current, micOptions(getVoice()))
      setProblem('')
    } catch {
      setProblem('Your microphone is blocked, missing or in use by another app. Allow it in your browser and try again.')
    }
    switching.current = false
  }
  const toggle = async (what: 'camera' | 'screen') => {
    if (!room) return
    const mine = room.localParticipant
    setProblem('')
    try {
      if (what === 'camera') await mine.setCameraEnabled(!mine.isCameraEnabled, voice.camera ? { deviceId: voice.camera } : undefined)
      else await mine.setScreenShareEnabled(!mine.isScreenShareEnabled, { audio: true })
    } catch (e) {
      // Closing the browser's "choose a screen" window is not a problem worth reporting.
      if (what === 'screen' && e instanceof DOMException && e.name === 'NotAllowedError') return
      setProblem(what === 'screen' ? 'Couldn’t share your screen.' : 'Your camera is blocked, missing or in use by another app. Allow it in your browser and try again.')
    }
  }
  const toggleMic = () => {
    if (deaf) setDeaf(false)
    void setMic(!room?.localParticipant.isMicrophoneEnabled)
  }
  const micBefore = useRef(false)
  const toggleDeaf = () => {
    if (!deaf) micBefore.current = room?.localParticipant.isMicrophoneEnabled ?? false
    setDeaf(!deaf)
    void setMic(deaf && micBefore.current)
  }

  const keys = useRef({ setMic, toggle, toggleMic, voice, deaf })
  useEffect(() => { keys.current = { setMic, toggle, toggleMic, voice, deaf } })
  const popped = pop.popped
  useEffect(() => {
    let talking = false
    const down = (e: KeyboardEvent) => {
      const k = keys.current
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      if (k.voice.pushToTalk && e.code === k.voice.talkKey) {
        e.preventDefault()
        if (!e.repeat && !k.deaf) { talking = true; void k.setMic(true) }
      } else if (e.repeat) return
      else if (e.code === 'KeyM') k.toggleMic()
      else if (e.code === 'KeyV') void k.toggle('camera')
    }
    const up = (e: KeyboardEvent) => {
      if (!talking || e.code !== keys.current.voice.talkKey) return
      e.preventDefault()
      stop()
    }
    const stop = () => { if (talking) { talking = false; void keys.current.setMic(false) } }
    const places = popped ? [window, popped] : [window]
    for (const w of places) { w.addEventListener('keydown', down); w.addEventListener('keyup', up); w.addEventListener('blur', stop) }
    return () => { stop(); for (const w of places) { w.removeEventListener('keydown', down); w.removeEventListener('keyup', up); w.removeEventListener('blur', stop) } }
  }, [popped])

  const frame = `relative isolate flex flex-col border-b border-line bg-deep ${big ? 'min-h-0 flex-1' : 'h-[52dvh] shrink-0 md:h-[58dvh] md:has-[[data-stream]]:h-[min(70dvh,100dvh-19.5rem)]'}`
  const sized = !big && voice.callSize ? { height: callHeight(voice.callSize) } : {}
  if (!room) return <div style={sized} className={`${frame} items-center justify-center`}><p role="status" className="text-sm text-fg-muted">Joining the call in {label}…</p></div>

  const me = room.localParticipant
  const people = new Map(profiles.map((p) => [p.id, p]))
  const canShare = 'getDisplayMedia' in (navigator.mediaDevices ?? {})

  const round = 'grid size-10 shrink-0 place-items-center rounded-full sm:size-12'
  const quiet = `${round} bg-surface text-fg hover:bg-line`
  const off = `${round} bg-[#4a2229] text-[#f0a3ab] hover:bg-[#5a2a32]`
  const lit = `${round} bg-fg text-bg hover:bg-highlight`
  const icon = { 'aria-hidden': true, className: 'size-5', strokeWidth: 1.75 } as const

  const handUp = signals.hands.has(myId)
  const panel = (
    <>
      <CallGlow room={room} people={people} hue={channel.hue} />
      <div className="relative z-10 flex h-12 shrink-0 items-center gap-4 px-4 md:px-6">
        <p className="min-w-0 truncate text-xs text-fg-muted"><span className="font-medium text-fg">{label}</span> · {room.remoteParticipants.size + 1}{channel.max_people ? ` of ${channel.max_people}` : ''} in the call · <Clock since={since} /></p>
        <div className="ml-auto flex shrink-0 items-center">
          <div className="mr-2">{room.state === 'reconnecting' ? <p role="status" className="text-xs text-[#e9c46a]">Reconnecting…</p> : <ConnectionMeter voice place="top-full right-0 mt-1" />}</div>
          {camera.possible && (
            <button type="button" disabled={camera.busy} aria-label="Flip camera" title="Flip camera" onClick={() => void camera.flip()} className="grid size-11 place-items-center text-fg hover:text-highlight disabled:opacity-50">
              <SwitchCamera aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
          )}
          {pop.possible && (
            <button type="button" aria-label={popped ? 'Put the call back in the page' : 'Pop out call'} title={popped ? 'Put it back in the page' : 'Pop out: stays on top while you work'} onClick={() => { setOpen(undefined); if (popped) pop.close(); else void pop.open() }} className="grid size-11 place-items-center text-fg-muted hover:text-fg">
              <PictureInPicture2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          )}
          {!popped && (
            <button type="button" aria-pressed={big} aria-label="Large call" title={big ? 'Show the chat' : 'Make the call bigger'} onClick={onResize} className="-mr-2 grid size-11 place-items-center text-fg-muted hover:text-fg">
              {big ? <Minimize2 aria-hidden="true" className="size-4" strokeWidth={1.75} /> : <Maximize2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
            </button>
          )}
        </div>
      </div>
      <CallStage room={room} people={people} hands={signals.hands} bursts={signals.bursts} onGrow={big || popped ? undefined : onResize} />
      {problem && <p role="alert" className="px-6 pt-3 text-center text-sm text-[#e8b4b4]">{problem}</p>}
      {phone.tip && (
        <p className="flex shrink-0 items-center gap-3 px-4 pt-2 text-xs text-fg-muted">
          <span className="min-w-0 flex-1">{phone.tip}</span>
          <button type="button" onClick={phone.dismiss} className="min-h-11 shrink-0 text-accent hover:text-fg">Got it</button>
        </p>
      )}
      {voice.pushToTalk && <p className="pt-2 text-center text-xs text-fg-muted">{me.isMicrophoneEnabled ? 'You’re talking' : `Hold ${keyName(voice.talkKey)} to talk`}</p>}
      <div className="relative flex shrink-0 flex-wrap items-center justify-center gap-1 px-1.5 py-3 min-[400px]:gap-1.5 sm:gap-3 sm:p-4">
        {open && (
          <Pop label={open === 'settings' ? 'Call settings' : 'Reactions and sounds'} wide={open === 'settings'} onClose={() => setOpen(undefined)}>
            {open === 'settings'
              ? <CallSettings room={room} people={people} onClose={() => setOpen(undefined)} />
              : <Reactions onEmoji={signals.react} onClip={signals.clip} />}
          </Pop>
        )}
        <button type="button" aria-pressed={me.isMicrophoneEnabled} aria-label="Microphone" title={me.isMicrophoneEnabled ? 'Mute (M)' : 'Unmute (M)'} onClick={toggleMic} className={me.isMicrophoneEnabled ? quiet : off}>
          {me.isMicrophoneEnabled ? <Mic {...icon} /> : <MicOff {...icon} />}
        </button>
        <button type="button" aria-pressed={deaf} aria-label="Silence everyone" title={deaf ? 'Hear everyone again' : 'Silence everyone and mute yourself'} onClick={toggleDeaf} className={deaf ? off : quiet}>
          {deaf ? <HeadphoneOff {...icon} /> : <Headphones {...icon} />}
        </button>
        <button type="button" aria-pressed={me.isCameraEnabled} aria-label="Camera" title={me.isCameraEnabled ? 'Turn camera off (V)' : 'Turn camera on (V)'} onClick={() => void toggle('camera')} className={me.isCameraEnabled ? lit : quiet}>
          {me.isCameraEnabled ? <Video {...icon} /> : <VideoOff {...icon} />}
        </button>
        {canShare && (
          <button type="button" aria-pressed={me.isScreenShareEnabled} aria-label="Share screen" title={me.isScreenShareEnabled ? 'Stop sharing' : 'Share your screen'} onClick={() => void toggle('screen')} className={me.isScreenShareEnabled ? lit : quiet}>
            <MonitorUp {...icon} />
          </button>
        )}
        <button type="button" aria-haspopup="dialog" aria-expanded={open === 'reactions'} aria-label="Reactions and sounds" title="Reactions and sounds" onClick={() => setOpen(open === 'reactions' ? undefined : 'reactions')} className={open === 'reactions' ? lit : quiet}><Smile {...icon} /></button>
        <button type="button" aria-pressed={handUp} aria-label="Raise hand" title={handUp ? 'Lower your hand' : 'Raise your hand'} onClick={() => signals.raise(!handUp)} className={handUp ? lit : quiet}><Hand {...icon} /></button>
        <button type="button" aria-haspopup="dialog" aria-expanded={open === 'settings'} aria-label="Call settings" title="Call settings" onClick={() => setOpen(open === 'settings' ? undefined : 'settings')} className={open === 'settings' ? lit : quiet}><Settings {...icon} /></button>
        {!room.canPlaybackAudio && <button type="button" onClick={() => void room.startAudio()} className="min-h-11 px-2 text-sm text-accent hover:text-fg">Turn on sound</button>}
        <button type="button" aria-label="Leave call" title="Leave" onClick={() => void room.disconnect()} className="grid h-10 w-12 shrink-0 place-items-center rounded-full bg-[#b3404e] text-white hover:bg-[#c74d5c] sm:h-12 sm:w-16">
          <PhoneOff {...icon} />
        </button>
      </div>
    </>
  )

  return (
    <>
      <CallSound room={room} silent={deaf} />
      {popped ? (
        <>
          <p className="flex shrink-0 items-center gap-4 border-b border-line bg-deep px-4 text-sm text-fg-muted md:px-6">
            <span className="min-w-0 flex-1 truncate">Your call in {label} is in its own window.</span>
            <button type="button" onClick={pop.close} className="min-h-11 text-accent hover:text-fg">Bring it back</button>
          </p>
          {createPortal(<section aria-label={`Call in ${label}`} className="relative isolate flex min-h-0 flex-1 flex-col bg-deep">{panel}</section>, popped.document.body)}
        </>
      ) : (
        <>
          <section aria-label={`Call in ${label}`} style={sized} className={frame}>{panel}</section>
          {!big && <ResizeBar />}
        </>
      )}
    </>
  )
}
