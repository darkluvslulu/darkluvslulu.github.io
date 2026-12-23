import { useRef, useState } from 'react'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Profile } from './client'
import { allowPopups, permission, play, saveAlerts, stopPopups, useAlerts } from './alerts'
import { Avatar } from './Avatar'
import { removeFiles, uploadAvatar } from './media'
import { ProfileEditor, ThemePicker } from './LookSettings'
import { VoiceSettings } from './VoiceSettings'
import { TwoStepSettings } from './TwoStep'
import { PasswordForm } from './PasswordForm'

export function AccountPanel({ me, twoStep, onChange }: { me: Profile; twoStep: boolean; onChange: () => void }) {
  const [passwordNote, setPasswordNote] = useState(false)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-10">
      <div className="max-w-3xl">
        <AvatarForm me={me} onChange={onChange} />
        <ProfileEditor me={me} onChange={onChange} />
        <ThemePicker />
      </div>
      <div className="max-w-md">
        <AlertSettings />
        <h2 className="mt-14 mb-5 text-xl">Calls on this device</h2>
        <VoiceSettings />
        {twoStep && <TwoStepSettings me={me} />}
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
  const box = 'size-5 shrink-0 accent-accent'
  return (
    <fieldset>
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
