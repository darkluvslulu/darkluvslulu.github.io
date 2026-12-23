import { levelOf, type Latency } from '../../lib/latency'

/** Bars, milliseconds and, if asked, the word for them. */
export function Meter({ ms, words = false, className = '' }: { ms: Latency; words?: boolean; className?: string }) {
  const level = ms == null ? undefined : levelOf(ms)
  return (
    <span className={`inline-flex items-center gap-2 tabular-nums ${level?.colour ?? (ms === null ? 'text-[#f27d88]' : 'text-fg-muted')} ${className}`}>
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((bar) => <span key={bar} style={{ height: 3 + bar * 2 }} className={`w-[3px] rounded-[1px] bg-current transition-opacity ${level && bar <= level.bars ? '' : 'opacity-25'}`} />)}
      </span>
      {ms === undefined ? 'Measuring…' : ms === null ? 'No connection' : <>{ms} ms{level && <span className={words ? 'text-fg-muted' : 'sr-only'}> {level.name}</span>}</>}
    </span>
  )
}
