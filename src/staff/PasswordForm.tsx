import { useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { supabase } from './client'
import { CodeForm } from './TwoStep'

const MIN = 12

export function PasswordForm({ askCurrent, onDone }: { askCurrent: boolean; onDone: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [needsCode, setNeedsCode] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const password = String(form.get('new-password'))
    if (password.length < MIN) return setError(`Use at least ${MIN} characters.`)
    if (password !== form.get('repeat-password')) return setError('The two passwords don’t match.')
    setBusy(true)
    setError('')
    const { error: failed } = await supabase.auth.updateUser(
      askCurrent ? { password, current_password: String(form.get('current-password')) } : { password },
    )
    setBusy(false)
    if (!failed) return onDone()
    if (failed.code === 'insufficient_aal') setNeedsCode(true) // came from a reset link, with two-step login on
    else if (failed.code === 'same_password') setError('Choose a password you aren’t already using.')
    else if (failed.code === 'weak_password') setError('That password is too weak. Try a longer one.')
    else if (failed.code === 'reauthentication_needed') setError('Sign out, sign back in, then try again.')
    else setError('Couldn’t change your password. Check your current password and try again.')
  }

  if (needsCode) return <><p className="mb-6 text-sm text-fg-muted">First, type the code from your authenticator app. Then choose your new password.</p><CodeForm onDone={() => setNeedsCode(false)} /></>
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      {askCurrent && <TextField label="Current password" name="current-password" type="password" autoComplete="current-password" required />}
      <TextField label="New password" name="new-password" type="password" autoComplete="new-password" hint={`At least ${MIN} characters.`} required />
      <TextField label="Repeat new password" name="repeat-password" type="password" autoComplete="new-password" required />
      {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
      <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : 'Save password'}</button>
    </form>
  )
}
