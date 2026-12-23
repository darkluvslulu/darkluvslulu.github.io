import { useEffect, useRef, type ReactNode } from 'react'
import type { Room } from 'livekit-client'
import { X } from 'lucide-react'
import { CLIPS, type Clip } from './alerts'
import type { Profile } from './client'
import { CALL_EMOJI } from './useCallSignals'
import { VoiceSettings } from './VoiceSettings'
import { saveVoice, useVoice } from './voice'

/** A panel above the call buttons. Closes with Escape or a click elsewhere. */
export function Pop({ label, onClose, wide, children }: { label: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const el = box.current
    const page = el?.ownerDocument // may be the pop-out window
    if (!el || !page) return
    const before = page.activeElement
    el.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    // The button that opened the panel closes it by itself.
    const press = (e: PointerEvent) => { const t = e.target as Element; if (!el.contains(t) && !t.closest('[aria-haspopup]')) close.current() }
    page.addEventListener('keydown', key)
    page.addEventListener('pointerdown', press)
    return () => {
      page.removeEventListener('keydown', key)
      page.removeEventListener('pointerdown', press)
      if (el.contains(page.activeElement) || page.activeElement === page.body) (before as HTMLElement | null)?.focus()
    }
  }, [])
  return (
    <div ref={box} role="dialog" aria-label={label} tabIndex={-1} className={`pop-in left-1/2 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-line bg-surface p-4 shadow-card focus-visible:outline-none ${wide ? 'fixed top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-96 -translate-y-1/2' : 'absolute bottom-full z-10 max-h-[50dvh] w-max'}`}>
      {children}
    </div>
  )
}

export function Reactions({ onEmoji, onClip }: { onEmoji: (emoji: string) => void; onClip: (clip: Clip) => void }) {
  return (
    <>
      <div className="grid grid-cols-8 gap-0.5">
        {CALL_EMOJI.map((e) => <button key={e} type="button" aria-label={`React with ${e}`} onClick={() => onEmoji(e)} className="grid size-9 place-items-center rounded-lg text-xl hover:bg-line sm:size-10">{e}</button>)}
      </div>
      <p className="eyebrow mt-4 mb-2">Soundboard</p>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(CLIPS) as Clip[]).map((c) => <button key={c} type="button" onClick={() => onClip(c)} className="min-h-10 rounded-lg bg-bg px-3 text-left text-sm hover:bg-line">{CLIPS[c].label}</button>)}
      </div>
    </>
  )
}

export function CallSettings({ room, people, onClose }: { room: Room; people: ReadonlyMap<string, Profile>; onClose: () => void }) {
  const { volumes } = useVoice()
  const others = [...room.remoteParticipants.keys()]
  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base">Call settings</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 grid size-10 place-items-center text-fg-muted hover:text-fg"><X aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
      </div>
      {others.length > 0 && (
        <div className="mb-5">
          <p className="eyebrow mb-2">Volume, just for you</p>
          {others.map((id) => {
            const percent = Math.round((volumes[id] ?? 1) * 100)
            return (
              <label key={id} className="flex min-h-11 items-center gap-3 text-sm">
                <span className="w-28 truncate">{people.get(id)?.display_name ?? 'Member'}</span>
                <input type="range" min={0} max={100} value={percent} onChange={(e) => saveVoice({ volumes: { ...volumes, [id]: Number(e.target.value) / 100 } })} className="min-w-0 flex-1 accent-accent" />
                <span className="w-10 text-right text-xs text-fg-muted tabular-nums">{percent}%</span>
              </label>
            )
          })}
        </div>
      )}
      <VoiceSettings />
    </>
  )
}
