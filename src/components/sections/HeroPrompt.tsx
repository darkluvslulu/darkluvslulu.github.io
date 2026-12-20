import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowUp, X } from 'lucide-react'
import { streamRozeResponse, type RozeLink } from '../../lib/rozeAI'
import { heroEnergy } from '../../lib/heroEnergy'
import { ease } from '../../lib/motion'

const STARTERS = ['What is ROZE Group?', 'Tell me about MATTER', 'Show me TEMPO', 'How do I get in touch?'] as const

type Phase = 'idle' | 'thinking' | 'streaming' | 'done' | 'error'

/**
 * Frosted-glass prompt bar at the centre of the hero, with starter prompts and
 * an inline response card that streams the answer in. Answers come from
 * src/lib/rozeAI.ts (a local engine over the site's own content for now).
 */
export function HeroPrompt({ barRef }: { barRef?: RefObject<HTMLFormElement | null> }) {
  const [value, setValue] = useState('')
  const [asked, setAsked] = useState('')
  const [answer, setAnswer] = useState('')
  const [links, setLinks] = useState<RozeLink[]>([])
  const [phase, setPhase] = useState<Phase>('idle')
  const [focused, setFocused] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const busy = phase === 'thinking' || phase === 'streaming'

  // Drive the background: awake while focused, fully lit while answering.
  useEffect(() => {
    heroEnergy.target = busy ? 1 : focused ? 0.5 : 0
  }, [busy, focused])
  useEffect(
    () => () => {
      abort.current?.abort()
      heroEnergy.target = 0
    },
    [],
  )

  async function ask(prompt: string) {
    const q = prompt.trim()
    if (!q || busy) return
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    setAsked(q)
    setAnswer('')
    setLinks([])
    setValue('')
    setPhase('thinking')
    try {
      await new Promise((r) => setTimeout(r, 350)) // brief "thinking" beat
      if (ctrl.signal.aborted) return
      setPhase('streaming')
      for await (const chunk of streamRozeResponse(q, ctrl.signal)) {
        if (chunk.type === 'text') setAnswer((a) => a + chunk.text)
        else setLinks(chunk.links)
      }
      setPhase('done')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setPhase('error')
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void ask(value)
  }

  function clear() {
    abort.current?.abort()
    setPhase('idle')
    setAsked('')
    setAnswer('')
    setLinks([])
    input.current?.focus()
  }

  return (
    <div className="mx-auto w-full max-w-2xl text-left">
      <form ref={barRef} onSubmit={onSubmit} className="group relative" role="search" aria-label="Ask ROZE">
        {/* Lavender rim glow: a pre-painted layer that only fades (opacity). */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-px rounded-[1.375rem] shadow-[0_0_0_1px_rgba(201,182,242,0.45),0_0_32px_-4px_rgba(192,132,252,0.45)] transition-opacity duration-500 ${
            focused || busy ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div className="relative flex items-center gap-3 rounded-[1.375rem] border border-white/10 bg-black/45 py-2.5 pr-2.5 pl-5 backdrop-blur-xl">
          <label htmlFor={inputId} className="sr-only">
            Ask ROZE a question
          </label>
          <input
            ref={input}
            id={inputId}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Ask ROZE anything…"
            autoComplete="off"
            maxLength={300}
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-fg placeholder:text-fg-muted/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!value.trim() || busy}
            aria-label="Send"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-fg text-bg transition-[opacity,transform] duration-200 hover:scale-105 disabled:opacity-30 disabled:hover:scale-100"
          >
            <ArrowUp className="size-4.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </form>

      <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Suggested questions">
        {STARTERS.map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => void ask(s)}
              disabled={busy}
              className="rounded-pill border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-fg-muted backdrop-blur-md transition-opacity hover:text-fg disabled:opacity-40"
            >
              {s}
            </button>
          </li>
        ))}
      </ul>

      <AnimatePresence initial={false}>
        {phase !== 'idle' && (
          <m.section
            key="answer"
            aria-label="ROZE answer"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease }}
            className="mt-5 rounded-[1.375rem] border border-white/10 bg-black/45 p-5 backdrop-blur-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs uppercase tracking-[0.16em] text-[#c9b6f2]">{asked}</p>
              <button
                type="button"
                onClick={clear}
                className="-m-1.5 flex shrink-0 items-center gap-1 rounded-pill p-1.5 text-xs text-fg-muted transition-opacity hover:text-fg"
              >
                <X className="size-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>

            <div aria-live="polite" aria-busy={busy} className="mt-3 min-h-6 text-[0.95rem] leading-relaxed text-fg">
              {phase === 'thinking' && (
                <span className="flex gap-1.5 py-2" role="status" aria-label="Thinking">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="thinking-dot size-1.5 rounded-full bg-[#c9b6f2]" style={{ animationDelay: `${i * 140}ms` }} />
                  ))}
                </span>
              )}
              {phase === 'error' && <p className="text-fg-muted">Something went wrong. Please try again.</p>}
              {answer && (
                <p>
                  {answer}
                  {phase === 'streaming' && <span aria-hidden="true" className="caret ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-[#c9b6f2]" />}
                </p>
              )}
            </div>

            {links.length > 0 && (
              <m.ul
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease }}
                className="mt-4 flex flex-wrap gap-2"
              >
                {links.map((l) => (
                  <li key={l.to + l.label}>
                    <Link
                      to={l.to}
                      className="inline-flex items-center rounded-pill border border-[#c9b6f2]/30 px-3 py-1.5 text-xs text-[#c9b6f2] transition-opacity hover:opacity-80"
                    >
                      {l.label} →
                    </Link>
                  </li>
                ))}
              </m.ul>
            )}

            <p className="mt-4 text-[0.7rem] text-fg-muted/70">Answers come from a built-in guide to this site, not a live AI model.</p>
          </m.section>
        )}
      </AnimatePresence>
    </div>
  )
}
