import { useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { explain, supabase } from './client'

/** A new account picks its name once, before anything else. */
export function NameForm({ userId, hint, action, onDone }: { userId: string; hint: string; action: string; onDone: () => void }) {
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
      <TextField label="Display name" name="display-name" maxLength={40} autoComplete="nickname" hint={hint} error={error || undefined} required autoFocus />
      <button type="submit" disabled={busy} className={`${buttonClass()} w-full disabled:opacity-60`}>{busy ? 'Saving…' : action}</button>
    </form>
  )
}
