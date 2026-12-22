import { useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { supabase } from './client'

export function LoginForm() {
  const [error, setError] = useState('')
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

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      <TextField label="Email" name="email" type="email" autoComplete="username" required autoFocus />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
      <button type="submit" disabled={busy} className={`${buttonClass()} w-full disabled:opacity-60`}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="text-xs text-fg-muted">Accounts are created by a ROZE admin. Forgotten your password? Ask an admin.</p>
    </form>
  )
}
