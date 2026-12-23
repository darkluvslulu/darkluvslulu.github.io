import type { ReactNode } from 'react'

const steps = [
  { title: 'Answer a few questions.', body: 'Sign in with Google, then tell us who you are and what you bring.' },
  { title: 'The team votes.', body: 'ROZE staff read your answers. You can watch your rose open as they say yes.' },
  { title: 'Get your invite.', body: 'If you’re accepted, an admin sends you a personal invite on Discord.' },
] as const

/** What anyone sees on the Apply page before signing in. Prerendered, so it holds no portal code. */
export function ApplyIntro({ bud, children }: { bud: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="max-lg:mx-auto max-lg:w-2/3 lg:order-2">{bud}</div>
      <div>
        <h1 className="text-display">Apply to SORA</h1>
        <p className="mt-6 max-w-lg text-lead text-fg-muted">Membership isn’t given. It’s earned. SORA is our private Discord community, and this is the way in.</p>
        <ol className="mt-10 max-w-lg space-y-5">
          {steps.map((s) => <li key={s.title}><h2 className="text-base font-medium">{s.title}</h2><p className="mt-1 text-fg-muted">{s.body}</p></li>)}
        </ol>
        <div className="mt-10">{children}</div>
      </div>
    </div>
  )
}
