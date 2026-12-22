import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Wordmark } from '../components/ui/Wordmark'
import { buttonClass } from '../lib/button'
import { arrivedByEmailLink, explain, supabase, type Profile } from './client'
import { LoginForm } from './LoginForm'
import { PasswordForm } from './PasswordForm'
import { Workspace } from './Workspace'

/** Decides what a visitor sees: login, set password, waiting for approval, or the workspace. */
export default function Portal() {
  const [session, setSession] = useState<Session | null>()
  const [needsPassword, setNeedsPassword] = useState(arrivedByEmailLink)

  useEffect(() => {
    // Fires once immediately with the stored session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setNeedsPassword(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <Card title="Staff"><p role="status" className="text-sm text-fg-muted">Loading…</p></Card>
  if (!session) return <Card title="Staff login"><LoginForm /></Card>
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
  return (
    <Card title={error ? 'Can’t load your account' : 'No access yet'}>
      <p role={error ? 'alert' : undefined} className="text-sm text-fg-muted">
        {error || 'Your account needs to be approved by an admin. This page opens by itself once that happens.'}
      </p>
      <div className="mt-8 flex gap-3">
        {error && <button type="button" className={buttonClass()} onClick={() => setAttempt((n) => n + 1)}>Try again</button>}
        <button type="button" className={buttonClass('secondary')} onClick={() => void supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
      </div>
    </Card>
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
