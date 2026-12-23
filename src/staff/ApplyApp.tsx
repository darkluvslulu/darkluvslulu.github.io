import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ApplyIntro } from '../components/sections/ApplyIntro'
import { setApplicant } from '../lib/account'
import { buttonClass } from '../lib/button'
import { explain, isPlaceholderName, supabase, type Profile } from './client'
import { startGoogleSignIn, takeApplyError } from './google'
import { NameForm } from './NameForm'
import { signOut } from './push'
import { BudRing, SealedRoom } from './SealedRoom'
import { ErrorNote, quietButton } from './ui'

// Read once per page load, so React rendering twice can't lose it.
const signInError = takeApplyError()

/** The public way into SORA. Signing in here gives no access to the staff portal. */
export default function ApplyApp() {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, next) => {
      setSession(next)
      if (!next) setApplicant(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return session ? <Applicant key={session.user.id} userId={session.user.id} /> : <SignIn ready={session === null} />
}

function SignIn({ ready }: { ready: boolean }) {
  const [error, setError] = useState(signInError)
  const [busy, setBusy] = useState(false)
  const google = async () => {
    setBusy(true)
    setError('')
    try {
      await startGoogleSignIn('apply')
    } catch {
      setBusy(false)
      setError('Couldn’t open Google sign-in. Please try again.')
    }
  }
  return (
    <ApplyIntro bud={<BudRing hue={270} yes={0} needed={1} />}>
      <button type="button" disabled={!ready || busy} onClick={() => void google()} className={`${buttonClass()} disabled:opacity-60`}>Continue with Google</button>
      <ErrorNote className="mt-4">{error}</ErrorNote>
      <p className="mt-4 max-w-md text-sm text-fg-muted">We only ask Google for your email address, so you can come back to your application. <a href={`${import.meta.env.BASE_URL}privacy/`} className="text-accent underline underline-offset-2 hover:text-fg">Privacy policy</a></p>
    </ApplyIntro>
  )
}

function Applicant({ userId }: { userId: string }) {
  const [me, setMe] = useState<Profile | null>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    void supabase.from('profiles').select('*').eq('id', userId).maybeSingle().then(({ data, error: failed }) => {
      if (!current) return
      setError(failed ? explain(failed) : '')
      if (failed) return
      setMe(data)
      setApplicant(data?.active === false)
    })
    return () => { current = false }
  }, [userId, attempt])
  const again = () => setAttempt((n) => n + 1)

  let body
  if (error) body = <Note title="Can’t load your account"><p role="alert">{error}</p><button type="button" onClick={again} className={`${buttonClass()} mt-6`}>Try again</button></Note>
  else if (me === undefined) body = <p role="status" className="text-center text-sm text-fg-muted">Loading…</p>
  // Admins who haven't typed their code yet can't read their profile, so they land here too.
  else if (!me || me.active) body = <Note title="You’re already in."><p>This account belongs to the ROZE portal, so there’s nothing to apply for.</p><a href={`${import.meta.env.BASE_URL}staff/`} className={`${buttonClass()} mt-6`}>Open the portal</a></Note>
  else if (isPlaceholderName(me.display_name)) body = <div className="mx-auto max-w-sm"><h1 className="mb-8 text-3xl tracking-tight">First, your name</h1><NameForm userId={userId} hint="What should we call you? The team sees this next to your answers." action="Continue" onDone={again} /></div>
  else body = <SealedRoom me={me} />
  return <>{body}<p className="mt-14 text-center"><button type="button" className={quietButton} onClick={() => void signOut()}>Sign out</button></p></>
}

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mx-auto max-w-md text-center text-fg-muted"><h1 className="mb-4 text-2xl text-fg md:text-3xl">{title}</h1>{children}</div>
}
