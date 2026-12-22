import { useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { signInError, supabase } from './client'

export function LoginForm() {
  const [error, setError] = useState(signInError)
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
    // Leaves this page; Google sends the visitor back here signed in.
    const { error: failed } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}staff/`, queryParams: { prompt: 'select_account' } },
    })
    if (!failed) return
    setBusy(false)
    setError('Couldn’t open Google sign-in. Please try again.')
  }

  return (
    <>
    <button type="button" disabled={busy} onClick={() => void google()} className={`${buttonClass()} w-full disabled:opacity-60`}>Continue with Google</button>
    <p className="mt-4 text-xs text-fg-muted">New here? This also requests access. Other members never see your email or Google name.</p>
    <p className="my-8 flex items-center gap-4 text-xs text-fg-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use a password</p>
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      <TextField label="Email" name="email" type="email" autoComplete="username" required />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
      <button type="submit" disabled={busy} className={`${buttonClass('secondary')} w-full disabled:opacity-60`}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    </>
  )
}
