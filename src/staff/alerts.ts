import { useSyncExternalStore } from 'react'
import { clearPush, pushIsOn, startPush, stopPush } from './push'

// Sounds and pop-up notifications. push.ts adds the ones that arrive while the portal is closed.

interface Settings {
  sound: boolean
  popups: boolean
  /** The "turn on notifications?" question was answered or put away. */
  asked: boolean
}

const KEY = 'roze-alerts'
const listeners = new Set<() => void>()
let settings: Settings = { sound: true, popups: true, asked: false }
try {
  settings = { ...settings, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }
} catch { /* the defaults are fine */ }

export function saveAlerts(change: Partial<Settings>) {
  settings = { ...settings, ...change }
  try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* kept until the page closes */ }
  for (const tell of listeners) tell()
}

export function useAlerts(): Settings {
  return useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, () => settings)
}

// ---------- Pop-ups ----------

export const permission = (): NotificationPermission | 'unsupported' => ('Notification' in window ? Notification.permission : 'unsupported')

/** Must follow a click. Resolves to whether pop-ups are now on. */
export async function allowPopups(): Promise<boolean> {
  const allowed = permission() !== 'unsupported' && (await Notification.requestPermission()) === 'granted'
  saveAlerts({ popups: allowed, asked: true })
  if (allowed) await startPush()
  return allowed
}

export function stopPopups() {
  saveAlerts({ popups: false })
  void stopPush()
}

/** When the portal opens: keeps this device's address up to date. */
export function resumePopups() {
  if (settings.popups && permission() === 'granted') void startPush()
}

/** Shows a pop-up, unless the person is already looking at the portal. Returns a way to close it. */
/** `pushed` is false for things the server doesn't also send to this device. */
export function popup(title: string, body: string, tag: string, onOpen: () => void, pushed = true): () => void {
  if (pushed && pushIsOn()) return () => void clearPush(tag)
  if (!settings.popups || permission() !== 'granted' || (document.visibilityState === 'visible' && document.hasFocus())) return () => undefined
  try {
    const options: NotificationOptions & { renotify: boolean } = {
      body, tag, renotify: true, icon: `${import.meta.env.BASE_URL}favicon-192.png`,
      silent: !settings.sound || audio?.state === 'running', // don't add the system's sound to ours
    }
    const shown = new Notification(title, options)
    shown.onclick = () => { window.focus(); shown.close(); onOpen() }
    return () => shown.close()
  } catch {
    return () => undefined // some phone browsers have the feature but refuse it for open pages
  }
}

// ---------- Sounds ----------

let audio: AudioContext | undefined

/** Browsers allow sound only after the first click or key press on the page. */
export function unlockSound(): () => void {
  const unlock = () => {
    audio ??= new AudioContext()
    // iPhones also report "interrupted" after a call or a spell in the background.
    if (audio.state !== 'running') void audio.resume().catch(() => undefined)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  return () => {
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
}

type Note = [hertz: number, at: number, length: number]
const SOUNDS = {
  message: [[880, 0, 0.12], [1174.7, 0.09, 0.22]],
  join: [[523.3, 0, 0.12], [784, 0.1, 0.2]],
  leave: [[784, 0, 0.12], [523.3, 0.1, 0.2]],
} satisfies Record<string, Note[]>
const RING: Note[] = [[659.3, 0, 0.35], [830.6, 0.18, 0.35], [987.8, 0.36, 0.7]]

/** Plays notes and returns a way to stop them. All are scheduled up front: timers are slowed in background tabs. */
function notes(list: Note[], volume: number): () => void {
  if (!settings.sound || audio?.state !== 'running') return () => undefined
  const out = audio.createGain()
  out.gain.value = volume
  out.connect(audio.destination)
  for (const [hertz, at, length] of list) {
    const start = audio.currentTime + 0.02 + at
    const tone = audio.createOscillator()
    const shape = audio.createGain()
    tone.type = 'sine'
    tone.frequency.value = hertz
    shape.gain.setValueAtTime(0, start)
    shape.gain.linearRampToValueAtTime(1, start + 0.015)
    shape.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(shape).connect(out)
    tone.start(start)
    tone.stop(start + length)
  }
  return () => out.disconnect()
}

export const play = (sound: keyof typeof SOUNDS) => void notes(SOUNDS[sound], 0.16)

/** Rings for about half a minute, or until stopped. */
export const ring = () => notes(Array.from({ length: 10 }, (_, i) => RING.map(([hertz, at, length]): Note => [hertz, at + i * 3, length])).flat(), 0.2)

// ---------- Soundboard ----------

type Blip = [hertz: number, at: number, length: number, shape?: OscillatorType, slideTo?: number]
export const CLIPS = {
  airhorn: { label: '📯 Air horn', blips: [0, 0.22, 0.44].flatMap((t): Blip[] => [[466, t, t === 0.44 ? 0.9 : 0.18, 'sawtooth'], [587, t, t === 0.44 ? 0.9 : 0.18, 'sawtooth']]) },
  tada: { label: '🎉 Ta-da', blips: [[523, 0, 0.14, 'triangle'], [523, 0.18, 0.9, 'triangle'], [659, 0.18, 0.9, 'triangle'], [784, 0.18, 0.9, 'triangle'], [1047, 0.18, 0.9, 'triangle']] },
  trombone: { label: '😩 Sad trombone', blips: [[311, 0, 0.32, 'sawtooth'], [294, 0.36, 0.32, 'sawtooth'], [277, 0.72, 0.32, 'sawtooth'], [262, 1.08, 1.1, 'sawtooth', 220]] },
  drums: { label: '🥁 Ba dum tss', blips: [[190, 0, 0.16, 'triangle', 70], [150, 0.18, 0.18, 'triangle', 50], [6200, 0.48, 0.5, 'square', 5200], [7900, 0.48, 0.45, 'square', 7100], [9400, 0.48, 0.4, 'square', 8800]] },
  coin: { label: '🪙 Coin', blips: [[988, 0, 0.09, 'square'], [1319, 0.09, 0.45, 'square']] },
  laser: { label: '🔫 Laser', blips: [0, 0.16, 0.32].map((t): Blip => [1800, t, 0.15, 'square', 180]) },
} satisfies Record<string, { label: string; blips: Blip[] }>
export type Clip = keyof typeof CLIPS

/** Follows the soundboard setting, not the alert sounds one. */
export function playClip(clip: Clip) {
  if (audio?.state !== 'running') return
  const out = audio.createGain()
  out.gain.value = 0.07
  out.connect(audio.destination)
  for (const [hertz, at, length, shape = 'sine', slideTo] of CLIPS[clip].blips as Blip[]) {
    const start = audio.currentTime + 0.02 + at
    const tone = audio.createOscillator()
    const fade = audio.createGain()
    tone.type = shape
    tone.frequency.setValueAtTime(hertz, start)
    if (slideTo) tone.frequency.exponentialRampToValueAtTime(slideTo, start + length)
    fade.gain.setValueAtTime(0, start)
    fade.gain.linearRampToValueAtTime(1, start + 0.01)
    fade.gain.setValueAtTime(1, start + length * 0.6)
    fade.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(fade).connect(out)
    tone.start(start)
    tone.stop(start + length)
  }
}
