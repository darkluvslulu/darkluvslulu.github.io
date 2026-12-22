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
export function popup(title: string, body: string, tag: string, onOpen: () => void): () => void {
  if (pushIsOn()) return () => void clearPush(tag)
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
    if (audio.state === 'suspended') void audio.resume()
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
