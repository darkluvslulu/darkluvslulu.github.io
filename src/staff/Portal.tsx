import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { TextField } from '../components/ui/Field'
import { Wordmark } from '../components/ui/Wordmark'
import { buttonClass } from '../lib/button'
import { arrivedByEmailLink, explain, isPlaceholderName, supabase, type Profile } from './client'
import { googleReply } from './google'
import { LoginForm } from './LoginForm'
import { signOut, stopPush } from './push'
import { PasswordForm } from './PasswordForm'
import { currentTheme, paintTheme } from './looks'
import { Workspace } from './Workspace'

/** Decides what a visitor sees: login, set password, waiting for approval, or the workspace. */
export default function Portal() {
  const [session, setSession] = useState<Session | null>()
  const [needsPassword, setNeedsPassword] = useState(arrivedByEmailLink)

  const [finishing, setFinishing] = useState(googleReply !== undefined)
  const [googleError, setGoogleError] = useState('')

  useEffect(() => {
    paintTheme(currentTheme())
    return () => paintTheme(null) // the public site keeps its own colours
  }, [])

  useEffect(() => {
    void googleReply?.then((message) => {
      setGoogleError(message)
      setFinishing(false)
    })
  }, [])

  useEffect(() => {
    // Fires once immediately with the stored session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'SIGNED_OUT') void stopPush() // e.g. the login ran out
      if (event === 'PASSWORD_RECOVERY') setNeedsPassword(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined || (finishing && !session)) return <Card title="Staff"><p role="status" className="text-sm text-fg-muted">Loading…</p></Card>
  if (!session) return <Card title="Staff login"><LoginForm initialError={googleError} /></Card>
  if (needsPassword) {
    return <Card title="Choose a password"><PasswordForm askCurrent={false} onDone={() => setNeedsPassword(false)} /></Card>
  }
  return <Member key={session.user.id} userId={session.user.id} />
}

function Member({ userId }: { userId: string }) {
  const [me, setMe] = useState<Profile | null>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    const load = async () => {
      const { data, error: failed } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (!live) return
      setError(failed ? explain(failed) : '')
      if (!failed) setMe(data)
    }
    const changes = supabase
      .channel(`me-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    void load()
    return () => { live = false; void supabase.removeChannel(changes) }
  }, [userId, attempt])

  if (me?.active) return <Workspace me={me} />
  if (me === undefined && !error) return <Card title="Staff"><p role="status" className="text-sm text-fg-muted">Loading…</p></Card>
  if (me && !error && isPlaceholderName(me.display_name)) {
    return <Card title="Pick a name"><NameForm userId={userId} onDone={() => setAttempt((n) => n + 1)} /></Card>
  }
  return (
    <Card title={error ? 'Can’t load your account' : 'Waiting for approval'}>
      <p role={error ? 'alert' : undefined} className="text-sm text-fg-muted">
        {error || `You’re signed up${me ? ` as ${me.display_name}` : ''}. An admin needs to approve you, so let them know the name you picked. This page opens by itself once they do.`}
      </p>
      <div className="mt-8 flex gap-3">
        {error && <button type="button" className={buttonClass()} onClick={() => setAttempt((n) => n + 1)}>Try again</button>}
        <button type="button" className={buttonClass('secondary')} onClick={() => void signOut()}>Sign out</button>
      </div>
    </Card>
  )
}

function NameForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const display_name = String(new FormData(e.currentTarget).get('display-name')).trim()
    if (!display_name) return setError('Enter a name.')
    setBusy(true)
    const { error: failed } = await supabase.from('profiles').update({ display_name }).eq('id', userId)
    setBusy(false)
    if (failed) setError(explain(failed))
    else onDone()
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      <TextField label="Display name" name="display-name" maxLength={40} autoComplete="nickname" hint="Use your Discord name so an admin recognises you. This is what other members see." error={error || undefined} required autoFocus />
      <button type="submit" disabled={busy} className={`${buttonClass()} w-full disabled:opacity-60`}>{busy ? 'Saving…' : 'Request access'}</button>
    </form>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-(--spacing-gutter) py-12">
      <div className="w-full max-w-sm">
        {/* A full page load, so the public site gets its own security policy. */}
        <a href={import.meta.env.BASE_URL} aria-label="ROZE Group — home" className="inline-block text-lg"><Wordmark /></a>
        <h1 className="mt-10 mb-8 text-3xl tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  )
}
