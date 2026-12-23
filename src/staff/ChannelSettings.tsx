import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { askBackend } from './backendFunction'
import { HueSlider } from './LookSettings'
import { cleanFiles } from './media'
import { explain, isVoice, supabase, type Channel, type ChannelRules, type Guest, type Profile } from './client'
import { Dialog, ErrorNote, Pane, selectClass } from './ui'

const IDEAS = ['🌹', '🌙', '📅', '🛡️', '🧪', '🎮', '🎬', '💬', '📣', '💡', '🎨', '🐛']
const ACCESS = { everyone: 'Everyone in the portal', staff: 'Staff and admins', members: 'Only people I choose, and admins', admins: 'Admins only' } as const

/** What both a new and an existing channel can be given. */
function RuleFields({ channel, voice, access, onAccess }: { channel?: Channel; voice: boolean; access: ChannelRules['access']; onAccess: (a: ChannelRules['access']) => void }) {
  return (
    <>
      <label className="block text-sm font-medium">Who can open it<select name="access" value={access} onChange={(e) => onAccess(e.target.value as ChannelRules['access'])} className={`${selectClass} mt-2 min-h-12`}>{Object.entries(ACCESS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Section" name="section" defaultValue={channel?.section ?? ''} maxLength={32} placeholder="Community" autoComplete="off" />
        <TextField label="Place in the list" name="position" type="number" min={0} max={999} defaultValue={String(channel?.position ?? 0)} />
      </div>
      {voice
        ? <TextField label="Most people at once (optional)" name="max_people" type="number" min={2} max={99} defaultValue={channel?.max_people ? String(channel.max_people) : ''} />
        : <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="announce" defaultChecked={channel?.announce ?? false} className="size-5 accent-accent" /> Announcements only: just admins can write here</label>}
    </>
  )
}

const readRules = (form: FormData, voice: boolean): Omit<ChannelRules, 'kind'> => ({
  access: String(form.get('access')) as ChannelRules['access'],
  section: String(form.get('section')).trim(),
  position: Number(form.get('position')) || 0,
  announce: !voice && form.get('announce') !== null,
  max_people: voice && form.get('max_people') ? Number(form.get('max_people')) : null,
})

export function ChannelSettings({ channel, profiles, guests, onClose, onDone }: { channel: Channel; profiles: Profile[]; guests: Guest[]; onClose: () => void; onDone: () => void }) {
  const modern = channel.access !== undefined
  const voice = isVoice(channel)
  const [emoji, setEmoji] = useState(channel.emoji ?? '')
  const [hue, setHue] = useState(channel.hue ?? null)
  const [access, setAccess] = useState(channel.access ?? 'staff')
  const before = guests.filter((g) => g.channel_id === channel.id).map((g) => g.member_id)
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set(before))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (form: FormData): Promise<string> => {
    const icon = emoji.trim()
    if (/[a-z<>&\s]/i.test(icon) || [...icon].length > 12) return 'Use a single emoji.'
    // Let people in before closing the door, so nobody chosen is shut out for a moment.
    if (modern && access === 'members') {
      const added = [...chosen].filter((id) => !before.includes(id))
      if (added.length) { const { error: e } = await supabase.from('channel_members').insert(added.map((member_id) => ({ channel_id: channel.id, member_id }))); if (e) return explain(e) }
      const gone = before.filter((id) => !chosen.has(id))
      if (gone.length) { const { error: e } = await supabase.from('channel_members').delete().eq('channel_id', channel.id).in('member_id', gone); if (e) return explain(e) }
    }
    const { error: failed } = await supabase.from('channels').update({ emoji: icon || null, hue, description: String(form.get('description')).trim(), ...(modern && readRules(form, voice)) }).eq('id', channel.id)
    if (failed) return explain(failed)
    // Whoever may no longer open it also leaves its call.
    if (modern) await askBackend({ action: 'check-call', channel_id: channel.id })
    return ''
  }
  const remove = async () => {
    if (!window.confirm(`Delete #${channel.name} and every message, picture and video in it? This cannot be undone.`)) return
    const { error: failed } = await supabase.from('channels').delete().eq('id', channel.id)
    if (failed) return setError(explain(failed))
    onClose()
    onDone()
    await cleanFiles()
  }

  return (
    <Dialog title={channel.name} onClose={onClose}>
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault()
            setBusy(true)
            void save(new FormData(e.currentTarget)).then((problem) => { setBusy(false); setError(problem); if (!problem) { onDone(); onClose() } })
          }}
          className="space-y-5"
        >
          <TextField label="Description" name="description" defaultValue={channel.description} maxLength={200} />
          {modern && <RuleFields channel={channel} voice={voice} access={access} onAccess={setAccess} />}
          {modern && access === 'members' && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">People</legend>
              <ul className="max-h-48 overflow-y-auto rounded-control border border-edge px-3">
                {profiles.filter((p) => p.active && p.role !== 'admin').map((p) => (
                  <li key={p.id}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={chosen.has(p.id)} onChange={(e) => setChosen((all) => { const next = new Set(all); if (e.target.checked) next.add(p.id); else next.delete(p.id); return next })} className="size-5 accent-accent" /><span className="truncate">{p.display_name}</span></label></li>
                ))}
              </ul>
            </fieldset>
          )}
          <div>
            <TextField label="Emoji" name="channel-emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={16} autoComplete="off" />
            <div className="mt-2 flex flex-wrap gap-1">{IDEAS.map((i) => <button key={i} type="button" aria-label={`Use ${i}`} onClick={() => setEmoji(i)} className="grid size-10 place-items-center rounded-lg text-lg hover:bg-surface">{i}</button>)}</div>
          </div>
          <div>
            <label className="mb-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={hue !== null} onChange={(e) => setHue(e.target.checked ? 258 : null)} className="size-5 accent-accent" /> Give it a colour</label>
            {hue !== null && <HueSlider label="Colour" value={hue} onChange={setHue} />}
          </div>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex items-center justify-between gap-4">
            <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => void remove()} className="flex min-h-11 items-center gap-2 text-sm text-[#f0a3ab] hover:text-fg"><Trash2 aria-hidden="true" className="size-4" strokeWidth={1.6} /> Delete channel</button>
          </div>
        </form>
    </Dialog>
  )
}

export function NewChannel({ modern, onDone }: { modern: boolean; onDone: (id: string) => Promise<void> }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [voice, setVoice] = useState(false)
  const [access, setAccess] = useState<ChannelRules['access']>('staff')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const name = String(form.get('channel-name')).trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-')
    if (!/^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$/.test(name)) return setError('Use up to 32 letters, numbers and dashes.')
    setBusy(true)
    const { data, error: failed } = await supabase.from('channels').insert({ name, description: String(form.get('channel-description')).trim(), ...(modern && { kind: voice ? 'voice' as const : 'text' as const, ...readRules(form, voice) }) }).select('id').single()
    setBusy(false)
    if (failed) setError(explain(failed))
    else await onDone(data.id)
  }
  return (
    <Pane>
      <form onSubmit={(e) => void submit(e)} className="max-w-md space-y-5">
        {modern && (
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="mb-2 text-sm font-medium">Kind</legend>
            {[false, true].map((v) => <label key={String(v)} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-edge px-3.5 text-sm has-checked:border-accent"><input type="radio" name="kind" checked={voice === v} onChange={() => setVoice(v)} className="size-4 accent-accent" />{v ? 'Voice' : 'Text'}</label>)}
          </fieldset>
        )}
        <TextField label="Name" name="channel-name" maxLength={33} placeholder={voice ? 'movie-night' : 'ideas'} error={error || undefined} required autoFocus />
        <TextField label="Description (optional)" name="channel-description" maxLength={200} />
        {modern && <RuleFields voice={voice} access={access} onAccess={setAccess} />}
        {modern && access === 'members' && <p className="text-sm text-fg-muted">Choose the people in the channel’s settings once it’s made. Until then only admins see it.</p>}
        <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Adding…' : 'Add channel'}</button>
      </form>
    </Pane>
  )
}
