import { useRef, useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Profile } from './client'
import { allowPopups, permission, play, saveAlerts, stopPopups, useAlerts } from './alerts'
import { Avatar } from './Avatar'
import { removeFiles, uploadAvatar } from './media'
import { VoiceSettings } from './VoiceSettings'
import { PasswordForm } from './PasswordForm'

export function MembersPanel({ me, profiles, online, onMessage, onChange }: { me: Profile; profiles: Profile[]; online: ReadonlySet<string>; onMessage: (member: string) => void; onChange: () => void }) {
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
          <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <Avatar profile={p} online={p.active && online.has(p.id)} />
            <div className="mr-auto min-w-0">
              <p className="truncate text-sm font-medium">{p.display_name}{p.id === me.id && <span className="text-fg-muted"> (you)</span>}</p>
              <p className="text-xs text-fg-muted">{!p.active ? 'No access' : p.role === 'admin' ? 'Admin' : 'Staff'}{p.active && online.has(p.id) && ' · Online'}</p>
            </div>
            {p.active && p.id !== me.id && <button type="button" className={`${button} text-rose`} onClick={() => onMessage(p.id)}>Message</button>}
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

export function AccountPanel({ me, onChange }: { me: Profile; onChange: () => void }) {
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
    if (failed) return
    setNote('Name saved.')
    onChange()
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-md">
        <AvatarForm me={me} onChange={onChange} />
        <form onSubmit={(e) => void rename(e)} className="space-y-5">
          <TextField label="Display name" name="display-name" defaultValue={me.display_name} maxLength={40} autoComplete="nickname" error={error || undefined} required />
          <div className="flex items-center gap-4">
            <button type="submit" className={buttonClass()}>Save name</button>
            <p role="status" className="text-sm text-fg-muted">{note}</p>
          </div>
        </form>
        <AlertSettings />
        <h2 className="mt-14 mb-5 text-xl">Calls on this device</h2>
        <VoiceSettings />
        <h2 className="mt-14 mb-5 text-xl">Change password</h2>
        {passwordNote
          ? <p role="status" className="text-sm text-fg-muted">Your password has been changed.</p>
          : <PasswordForm askCurrent onDone={() => setPasswordNote(true)} />}
      </div>
    </div>
  )
}

function AvatarForm({ me, onChange }: { me: Profile; onChange: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  const save = async (path: string | null): Promise<boolean> => {
    const { error: failed } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', me.id)
    if (failed) { setError(explain(failed)); return false }
    if (me.avatar_path) await removeFiles([me.avatar_path])
    onChange()
    return true
  }
  const change = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    const sent = await uploadAvatar(file, me.id)
    if ('error' in sent) setError(sent.error)
    else if (!(await save(sent.path))) await removeFiles([sent.path])
    setBusy(false)
  }
  const remove = async () => {
    setBusy(true)
    setError('')
    await save(null)
    setBusy(false)
  }

  return (
    <div className="mb-12">
      <div className="flex items-center gap-5">
        <Avatar profile={me} className="size-20 text-2xl" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { void change(e.target.files?.[0]); e.target.value = '' }} />
          <button type="button" disabled={busy} onClick={() => picker.current?.click()} className={`${buttonClass('secondary')} disabled:opacity-60`}>
            {busy ? 'Saving…' : me.avatar_path ? 'Change picture' : 'Add a picture'}
          </button>
          {me.avatar_path && <button type="button" disabled={busy} onClick={() => void remove()} className="min-h-11 text-sm text-fg-muted hover:text-fg disabled:opacity-50">Remove</button>}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-[#e8b4b4]">{error}</p>}
    </div>
  )
}

/** Kept in this browser, so each device has its own. */
function AlertSettings() {
  const { sound, popups } = useAlerts()
  const allowed = permission()
  const row = 'flex min-h-11 items-center gap-3 text-sm'
  const box = 'size-5 shrink-0 accent-rose'
  return (
    <fieldset className="mt-14">
      <legend className="mb-3 text-xl">Alerts on this device</legend>
      <label className={row}>
        <input type="checkbox" checked={sound} onChange={(e) => { saveAlerts({ sound: e.target.checked }); play('message') }} className={box} />
        Sounds for calls and messages
      </label>
      <label className={row}>
        <input type="checkbox" disabled={allowed === 'denied' || allowed === 'unsupported'} checked={popups && allowed === 'granted'} onChange={(e) => { if (e.target.checked) void allowPopups(); else stopPopups() }} className={box} />
        Notifications when you’re away or the portal is closed
      </label>
      {allowed === 'denied' && <p className="text-sm text-fg-muted">Your browser is blocking these. Allow notifications for this site in its settings, then refresh.</p>}
      {allowed === 'unsupported' && <p className="text-sm text-fg-muted">This browser doesn’t support notifications here. On an iPhone or iPad, tap Share, then Add to Home Screen, and open ROZE from there.</p>}
      <p className="mt-2 text-xs text-fg-muted">Sounds need the portal open. Notifications also arrive when it’s closed, until you sign out.</p>
    </fieldset>
  )
}
