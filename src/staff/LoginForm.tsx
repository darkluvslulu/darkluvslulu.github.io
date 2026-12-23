import { useState, type FormEvent } from 'react'
import { Lock } from 'lucide-react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { supabase } from './client'
import { startGoogleSignIn } from './google'

export function LoginForm({ initialError }: { initialError: string }) {
  const [error, setError] = useState(initialError)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error: failed } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
    })
    setBusy(false)
    if (!failed) return
    // Never say which half was wrong.
    if (failed.code === 'invalid_credentials') setError('Email or password is incorrect.')
    else if (failed.status === 429) setError('Too many attempts. Wait a few minutes and try again.')
    else setError('Couldn’t sign you in. Check your connection and try again.')
  }

  const google = async () => {
    setBusy(true)
    setError('')
    try {
      await startGoogleSignIn()
    } catch {
      setBusy(false)
      setError('Couldn’t open Google sign-in. Please try again.')
    }
  }

  return (
    <>
    <button type="button" disabled={busy} onClick={() => void google()} className={`${buttonClass()} w-full disabled:opacity-60`}>Continue with Google</button>
    <p className="mt-4 text-xs text-fg-muted">For the ROZE team. Here for SORA? <a href={`${import.meta.env.BASE_URL}apply/`} className="text-accent underline underline-offset-2 hover:text-fg">Apply here</a>.</p>
    <p className="my-8 flex items-center gap-4 text-xs text-fg-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use a password</p>
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      <TextField label="Email" name="email" type="email" autoComplete="username" required />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
      <button type="submit" disabled={busy} className={`${buttonClass('secondary')} w-full disabled:opacity-60`}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    {/* Keep this accurate: admins can see emails and messages in Supabase, so never claim otherwise. */}
    <div className="mt-10 flex gap-3 border-t border-line pt-6 text-xs leading-relaxed text-fg-muted">
      <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.5} />
      <p>
        <span className="font-medium text-fg">Your privacy.</span> The only personal detail we ask for is your email, so you can sign in. Other members never see it, and ROZE never sees your password. Your connection is encrypted, and there are no ads or trackers here.{' '}
        <a href={`${import.meta.env.BASE_URL}privacy/`} className="text-accent underline underline-offset-2 hover:text-fg">Privacy policy</a>
      </p>
    </div>
    </>
  )
}
