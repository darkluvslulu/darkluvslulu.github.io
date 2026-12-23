import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { TextAreaField } from '../components/ui/Field'
import { Wordmark } from '../components/ui/Wordmark'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Application, type CeremonyRules, type Profile } from './client'
import { hueOf } from './looks'
import { signOut } from './push'
import { ErrorNote, quietButton } from './ui'

const BudView = lazy(() => import('./BudView'))

/** The bud inside its ring, which closes as yes votes come in. */
export function BudRing({ hue, yes, needed, whole = false }: { hue: number; yes: number; needed: number; whole?: boolean }) {
  const gap = needed > 1 ? 2.2 : 0
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(26rem,44dvh)]">
      <svg viewBox="0 0 100 100" aria-hidden="true" className={`absolute inset-0 -rotate-90 transition-opacity duration-1000 ${whole ? 'opacity-0' : ''}`}>
        <circle cx="50" cy="50" r="48" fill="none" stroke="var(--color-edge)" strokeWidth="0.3" />
        {Array.from({ length: needed }, (_, i) => (
          <circle key={i} cx="50" cy="50" r="48" fill="none" stroke="var(--color-highlight)" strokeWidth="0.8" strokeLinecap="round" pathLength="100"
            strokeDasharray={`${100 / needed - gap} 100`} strokeDashoffset={-(i * 100) / needed - gap / 2} className={`transition-opacity duration-1000 ${i < yes ? '' : 'opacity-0'}`} />
        ))}
      </svg>
      <div className="absolute inset-[7%]"><Suspense fallback={null}><BudView hue={hue} open={whole ? 1 : 0.5 * Math.min(1, yes / needed)} lit={whole || yes > 0} /></Suspense></div>
    </div>
  )
}

/** Where a new person waits, apart from everything else: questions first, then the team's votes. */
export function SealedRoom({ me, fallback }: { me: Profile; fallback: ReactNode }) {
  const [rules, setRules] = useState<CeremonyRules | null>()
  const [mine, setMine] = useState<Application | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let current = true
    const load = async () => {
      const [r, a] = await Promise.all([
        supabase.from('ceremony').select('questions, votes_needed').maybeSingle(),
        supabase.from('applications').select('*').eq('user_id', me.id).maybeSingle(),
      ])
      if (!current) return
      // Without the latest database script there is no ceremony, only the old waiting page.
      if (r.error || a.error || !r.data) return setRules((before) => before ?? null)
      setRules(r.data)
      setMine(a.data)
    }
    void load()
    const live = supabase.channel(`application-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'applications', filter: `user_id=eq.${me.id}` }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    return () => { current = false; void supabase.removeChannel(live) }
  }, [me.id, round])

  if (rules === null) return fallback
  if (rules === undefined) return <Room><p role="status" className="text-sm text-fg-muted">Loading…</p></Room>
  const answering = !mine || mine.status === 'answering'
  const closed = mine?.status === 'declined'
  return (
    <Room>
      <div className={`grid items-center gap-x-16 gap-y-8 ${answering ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]' : ''}`}>
        <div className={answering ? 'max-lg:mx-auto max-lg:w-2/3 lg:sticky lg:top-12 lg:self-start' : ''}><BudRing hue={hueOf(me)} yes={closed ? 0 : mine?.yes ?? 0} needed={rules.votes_needed} /></div>
        {answering ? <Questions key={rules.questions.join('\n')} questions={rules.questions} again={!!mine} me={me} onSent={() => setRound((n) => n + 1)} /> : (
          <div className="mx-auto max-w-md text-center" role="status">
            {closed ? <>
              <h1 className="text-2xl md:text-3xl">Not this time.</h1>
              <p className="mt-4 text-fg-muted">The team has closed your request. If you think that’s a mistake, talk to an admin. They can open it again.</p>
            </> : <>
              <h1 className="text-2xl md:text-3xl">The team is deciding.</h1>
              <p className="mt-4 text-fg-muted">{mine.yes} of {rules.votes_needed} votes so far. Each one opens your rose a little more. You can close this page and come back later.</p>
            </>}
          </div>
        )}
      </div>
    </Room>
  )
}

function Questions({ questions, again, me, onSent }: { questions: string[]; again: boolean; me: Profile; onSent: () => void }) {
  const [missing, setMissing] = useState<number[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const answers = questions.map((_, i) => String(form.get(`answer-${i}`)).trim())
    const empty = answers.flatMap((a, i) => (a ? [] : [i]))
    setMissing(empty)
    if (empty.length > 0) return e.currentTarget.querySelector<HTMLElement>(`[name="answer-${empty[0]}"]`)?.focus()
    setBusy(true)
    const { error: failed } = await supabase.rpc('apply_to_join', { answers })
    setBusy(false)
    if (failed) setError(failed.code === '23514' ? 'The questions have just changed. Copy your answers, refresh the page and try again.' : explain(failed))
    else onSent()
  }
  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="mx-auto w-full max-w-lg">
      <h1 className="text-3xl tracking-tight">Membership isn’t given. It’s earned.</h1>
      <p className="mt-4 text-fg-muted">{again ? `Welcome back, ${me.display_name}. You’ve been given another try.` : `Hi ${me.display_name}. Answer these, and the team votes on whether you join.`}</p>
      <div className="mt-8 space-y-6">
        {questions.map((q, i) => <TextAreaField key={q} label={q} name={`answer-${i}`} rows={3} maxLength={1000} error={missing.includes(i) ? 'Write an answer first.' : undefined} />)}
      </div>
      <p className="mt-6 text-sm text-fg-muted">ROZE staff can read your answers. They’re deleted if your account is.</p>
      <ErrorNote className="mt-4">{error}</ErrorNote>
      <button type="submit" disabled={busy} className={`${buttonClass()} mt-6 disabled:opacity-60`}>{busy ? 'Sending…' : 'Send my answers'}</button>
    </form>
  )
}

/** The moment the team lets them in. */
export function Bloom({ me, onDone }: { me: Profile; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const enter = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    enter.current?.focus()
    const soon = setTimeout(() => setOpen(true), 600)
    return () => clearTimeout(soon)
  }, [])
  return (
    <main className="view-in grid min-h-dvh place-items-center content-center px-(--spacing-gutter) py-12 text-center">
      <div className="w-full"><BudRing hue={hueOf(me)} yes={1} needed={1} whole={open} /></div>
      <h1 className="mt-8 text-3xl tracking-tight md:text-4xl">You earned it, {me.display_name}.</h1>
      <p className="mt-4 text-fg-muted">There’s a petal on the rose that’s yours now.</p>
      <button ref={enter} type="button" onClick={onDone} className={`${buttonClass()} mt-8`}>Enter ROZE</button>
    </main>
  )
}

function Room({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-(--spacing-gutter) pt-8 pb-16">
      <div className="mb-8 flex items-center justify-between md:mb-14">
        <a href={import.meta.env.BASE_URL} aria-label="ROZE Group — home" className="text-lg"><Wordmark /></a>
        <button type="button" className={quietButton} onClick={() => void signOut()}>Sign out</button>
      </div>
      {children}
    </main>
  )
}
