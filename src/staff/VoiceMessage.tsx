import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Recorded in the phone app. The bars are how loud it really was; clicking one plays from there. */
export function VoiceMessage({ url, seconds, wave = '4444444444444444', author, onError }: { url: string | null | undefined; seconds: number; wave?: string | undefined; author: string; onError: () => void }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  if (url === null) return <p className="my-1 text-sm text-fg-muted">This voice message can’t be played, or it has been deleted.</p>
  const toggle = () => { if (playing) audio.current?.pause(); else void audio.current?.play().catch(() => undefined) }
  const Icon = playing ? Pause : Play
  return (
    <div className="my-1 flex w-full max-w-80 items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-4">
      <button type="button" disabled={!url} onClick={toggle} aria-label={`${playing ? 'Pause' : 'Play'} the voice message from ${author}, ${clock(seconds)}`} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-bg disabled:opacity-50">
        <Icon aria-hidden="true" className="size-4" fill="currentColor" strokeWidth={1.75} />
      </button>
      <div aria-hidden="true" className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-px" onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        if (audio.current) { audio.current.currentTime = ((e.clientX - box.left) / box.width) * seconds; setAt(audio.current.currentTime) }
      }}>
        {[...wave].map((bar, i) => <span key={i} className={`min-w-0 flex-1 rounded-full ${(i + 0.5) / wave.length <= at / seconds ? 'bg-accent' : 'bg-fg-muted/40'}`} style={{ height: `${12 + (parseInt(bar, 16) / 15) * 88}%` }} />)}
      </div>
      <span className="text-xs text-fg-muted tabular-nums">{clock(playing || at ? at : seconds)}</span>
      {url && <audio ref={audio} src={url} preload="none" onError={onError} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setAt(0)} onTimeUpdate={(e) => setAt(e.currentTarget.ended ? 0 : e.currentTarget.currentTime)} />}
    </div>
  )
}
