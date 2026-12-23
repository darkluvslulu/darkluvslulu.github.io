import { useEffect, useRef, useState } from 'react'
import { keyName, micOptions, saveVoice, useVoice } from './voice'

const row = 'flex min-h-11 items-center gap-3 text-sm'
const box = 'size-5 shrink-0 accent-accent'

/** Used in a call and on the account page. */
export function VoiceSettings() {
  const voice = useVoice()
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [testing, setTesting] = useState(false)
  const [learning, setLearning] = useState(false)

  useEffect(() => {
    const media = navigator.mediaDevices as MediaDevices | undefined
    if (!media) return
    let live = true
    const load = () => void media.enumerateDevices().then((d) => { if (live) setDevices(d) }, () => undefined)
    load()
    media.addEventListener('devicechange', load)
    return () => { live = false; media.removeEventListener('devicechange', load) }
  }, [testing]) // names appear once the microphone has been allowed

  useEffect(() => {
    if (!learning) return
    const learn = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.code && e.code !== 'Escape') saveVoice({ talkKey: e.code })
      setLearning(false)
    }
    window.addEventListener('keydown', learn, { capture: true })
    return () => window.removeEventListener('keydown', learn, { capture: true })
  }, [learning])

  const pick = (label: string, kind: MediaDeviceKind, key: 'mic' | 'camera' | 'speaker') => {
    const list = devices.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default')
    // Not every browser lets a page choose the speakers.
    if (key === 'speaker' && !('setSinkId' in HTMLMediaElement.prototype)) return null
    return (
      <label className="block text-sm">
        <span className="font-medium">{label}</span>
        <select value={list.some((d) => d.deviceId === voice[key]) ? voice[key] : ''} onChange={(e) => saveVoice({ [key]: e.target.value })} className="mt-1.5 block min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm text-fg">
          <option value="">Default</option>
          {list.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `${label} ${i + 1}`}</option>)}
        </select>
      </label>
    )
  }

  return (
    <div className="space-y-4">
      {pick('Microphone', 'audioinput', 'mic')}
      <div>
        <button type="button" onClick={() => setTesting((t) => !t)} className="min-h-11 text-sm text-accent hover:text-fg">{testing ? 'Stop mic test' : 'Test microphone'}</button>
        {testing && <MicMeter key={`${voice.mic}${voice.noise}${voice.echo}`} />}
      </div>
      {pick('Speakers', 'audiooutput', 'speaker')}
      {pick('Camera', 'videoinput', 'camera')}
      <div>
        <label className={row}><input type="checkbox" className={box} checked={voice.noise} onChange={(e) => saveVoice({ noise: e.target.checked })} />Reduce background noise</label>
        <label className={row}><input type="checkbox" className={box} checked={voice.echo} onChange={(e) => saveVoice({ echo: e.target.checked })} />Cancel echo</label>
        <label className={row}><input type="checkbox" className={box} checked={voice.joinMuted} onChange={(e) => saveVoice({ joinMuted: e.target.checked })} />Join calls muted</label>
        <label className={row}><input type="checkbox" className={box} checked={voice.soundboard} onChange={(e) => saveVoice({ soundboard: e.target.checked })} />Hear the soundboard</label>
        <label className={row}><input type="checkbox" className={box} checked={voice.pushToTalk} onChange={(e) => saveVoice({ pushToTalk: e.target.checked })} />Push to talk</label>
        {voice.pushToTalk && (
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-fg-muted">
            Hold {learning ? '…' : <kbd className="rounded-md border border-line bg-bg px-2 py-0.5 font-sans text-xs text-fg">{keyName(voice.talkKey)}</kbd>} to talk
            <button type="button" onClick={() => setLearning(true)} className="min-h-11 text-accent hover:text-fg">{learning ? 'Press any key' : 'Change key'}</button>
          </p>
        )}
      </div>
      <p className="text-xs text-fg-muted">In a call, M mutes and V turns your camera on or off. Keys only work while this page is in front.</p>
    </div>
  )
}

function MicMeter() {
  const voice = useVoice()
  const bar = useRef<HTMLSpanElement>(null)
  const [blocked, setBlocked] = useState(false)
  const options = useRef(micOptions(voice))
  useEffect(() => {
    let live = true
    let stop: () => void = () => undefined
    navigator.mediaDevices.getUserMedia({ audio: options.current }).then((stream) => {
      const audio = new AudioContext()
      stop = () => { for (const t of stream.getTracks()) t.stop(); void audio.close() }
      if (!live) return stop()
      const meter = audio.createAnalyser()
      const samples = new Float32Array(meter.fftSize)
      audio.createMediaStreamSource(stream).connect(meter)
      const draw = () => {
        if (!live) return
        meter.getFloatTimeDomainData(samples)
        const loud = Math.sqrt(samples.reduce((n, s) => n + s * s, 0) / samples.length)
        if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, loud * 6)})`
        requestAnimationFrame(draw)
      }
      draw()
    }, () => { if (live) setBlocked(true) })
    return () => { live = false; stop() }
  }, [])
  if (blocked) return <p role="alert" className="text-sm text-[#e8b4b4]">Your microphone is blocked or missing. Allow it in your browser and try again.</p>
  return (
    <>
      <span className="block h-2 overflow-hidden rounded-full bg-bg"><span ref={bar} className="block h-full origin-left scale-x-0 rounded-full bg-[#7fd1a0]" /></span>
      <p className="mt-2 text-xs text-fg-muted">Say something. The bar moves when your microphone works.</p>
    </>
  )
}
