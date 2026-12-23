import { useSyncExternalStore } from 'react'

/** Call settings, kept in this browser so that each device has its own. */
export interface Voice {
  mic: string
  camera: string
  speaker: string
  noise: boolean
  echo: boolean
  joinMuted: boolean
  pushToTalk: boolean
  /** KeyboardEvent.code */
  talkKey: string
  soundboard: boolean
  /** Member id -> 0 to 1, for people turned down on this device. */
  volumes: Record<string, number>
  /** Height of a call as a share of the window (0 to 100). 0: the normal size. */
  callSize: number
}

const KEY = 'roze-voice'
const listeners = new Set<() => void>()
let voice: Voice = { mic: '', camera: '', speaker: '', noise: true, echo: true, joinMuted: false, pushToTalk: false, talkKey: 'Space', soundboard: true, volumes: {}, callSize: 0 }
try {
  voice = { ...voice, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Voice>) }
} catch { /* the defaults are fine */ }

export const getVoice = () => voice

export function saveVoice(change: Partial<Voice>) {
  voice = { ...voice, ...change }
  try { localStorage.setItem(KEY, JSON.stringify(voice)) } catch { /* kept until the page closes */ }
  for (const tell of listeners) tell()
}

export function useVoice(): Voice {
  return useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, () => voice)
}

/** What the browser should do with the microphone. */
export const micOptions = (v: Voice) => ({ ...(v.mic && { deviceId: v.mic }), noiseSuppression: v.noise, echoCancellation: v.echo, autoGainControl: true })

export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2')

/** Whether keys pressed here are meant as text. */
export const isTyping = (target: EventTarget | null) => (target as Partial<Element> | null)?.closest?.('input:not([type=checkbox]):not([type=range]), textarea, select, [contenteditable], dialog') != null

export const CALL_SMALLEST = 15 // rem: the top line, one row of faces and the buttons
/** rem kept for the headers and the message box. Notices wrap onto more lines on a phone. */
export const callBelow = () => (window.matchMedia('(min-width: 48rem)').matches ? 17 : 19.5)

/** The call's height for a saved size, kept usable when the window is smaller than it was. */
export const callHeight = (size: number) => `clamp(${CALL_SMALLEST}rem, ${size}dvh, max(${CALL_SMALLEST}rem, 100dvh - ${callBelow()}rem))`
