import { useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Profile } from './client'
import { PasswordForm } from './PasswordForm'

export function MembersPanel({ me, profiles, onChange }: { me: Profile; profiles: Profile[]; onChange: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isAdmin = me.role === 'admin'

  const set = async (p: Profile, role: Profile['role'], active: boolean, question?: string) => {
    if (question && !window.confirm(question)) return
    setBusy(true)
    const { error: failed } = await supabase.rpc('set_member', { member: p.id, new_role: role, new_active: active })
    setBusy(false)
    setError(failed ? explain(failed) : '')
    if (!failed) onChange()
  }
  const button = 'min-h-11 text-sm text-fg-muted hover:text-fg disabled:opacity-50'

  return (
    <div className="flex-1 overflow-y-auto p-6">
      {error && <p role="alert" className="mb-4 text-sm text-[#e8b4b4]">{error}</p>}
      <ul className="max-w-2xl divide-y divide-line border-y border-line">
        {profiles.filter((p) => isAdmin || p.active).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
            <div className="mr-auto min-w-0">
              <p className="truncate text-sm font-medium">{p.display_name}{p.id === me.id && <span className="text-fg-muted"> (you)</span>}</p>
              <p className="text-xs text-fg-muted">{!p.active ? 'No access' : p.role === 'admin' ? 'Admin' : 'Staff'}</p>
            </div>
            {isAdmin && p.id !== me.id && (p.active ? (
              <>
                {p.role === 'staff'
                  ? <button type="button" disabled={busy} className={button} onClick={() => void set(p, 'admin', true, `Make ${p.display_name} an admin? They will be able to delete channels and remove people, including you.`)}>Make admin</button>
                  : <button type="button" disabled={busy} className={button} onClick={() => void set(p, 'staff', true)}>Make staff</button>}
                <button type="button" disabled={busy} className={button} onClick={() => void set(p, 'staff', false, `Remove ${p.display_name}’s access? You can give it back later.`)}>Remove access</button>
              </>
            ) : (
              <button type="button" disabled={busy} className={`${button} text-rose`} onClick={() => void set(p, 'staff', true)}>Give access</button>
            ))}
          </li>
        ))}
      </ul>
      {isAdmin && <p className="mt-6 max-w-prose text-xs text-fg-muted">New people sign up themselves and appear here without access. Names are self-chosen, so check with the person before you approve them.</p>}
    </div>
  )
}

export function AccountPanel({ me }: { me: Profile }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [passwordNote, setPasswordNote] = useState(false)

  const rename = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const display_name = String(new FormData(e.currentTarget).get('display-name')).trim()
    setNote('')
    if (!display_name) return setError('Enter a name.')
    const { error: failed } = await supabase.from('profiles').update({ display_name }).eq('id', me.id)
    setError(failed ? explain(failed) : '')
    if (!failed) setNote('Name saved.')
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-md">
        <form onSubmit={(e) => void rename(e)} className="space-y-5">
          <TextField label="Display name" name="display-name" defaultValue={me.display_name} maxLength={40} autoComplete="nickname" error={error || undefined} required />
          <div className="flex items-center gap-4">
            <button type="submit" className={buttonClass()}>Save name</button>
            <p role="status" className="text-sm text-fg-muted">{note}</p>
          </div>
        </form>
        <h2 className="mt-14 mb-5 text-xl">Change password</h2>
        {passwordNote
          ? <p role="status" className="text-sm text-fg-muted">Your password has been changed.</p>
          : <PasswordForm askCurrent onDone={() => setPasswordNote(true)} />}
      </div>
    </div>
  )
}
