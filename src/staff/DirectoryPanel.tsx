import { useState, type FormEvent } from 'react'
import { MessageCircle, Search, SlidersHorizontal } from 'lucide-react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { TIERS, type Tier } from './tiers'
import { askBackend } from './backendFunction'
import { Avatar } from './Avatar'
import { explain, isPaused, isPlaceholderName, roleName, supabase, type Profile } from './client'
import { LiveBadge } from './LiveParts'
import { useProfileCard } from './looks'
import { ErrorNote, linkButton, Pane, quietButton, selectClass } from './ui'

interface Props { me: Profile; profiles: Profile[]; online: ReadonlySet<string>; onMessage: (member: string) => void; onChange: () => void }

export function DirectoryPanel({ me, profiles, online, onMessage, onChange }: Props) {
  const [find, setFind] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<string>()
  const isAdmin = me.role === 'admin'
  // Before the database script has been run again there are only admins and staff.
  const modern = me.tier !== undefined

  const set = async (p: Profile, role: Profile['role'], active: boolean, question?: string) => {
    if (question && !window.confirm(question)) return
    setBusy(true)
    const { error: failed } = await supabase.rpc('set_member', { member: p.id, new_role: role, new_active: active })
    setError(failed ? explain(failed) : '')
    if (!failed) onChange()
    // Their page leaves a call by itself; this also covers someone who tampers with it.
    const lost = !active || (p.active && role !== 'admin' && role !== p.role)
    if (!failed && lost && !('data' in (await askBackend({ action: 'remove-from-calls', member_id: p.id })))) setError(`${p.display_name}’s access has changed, but the call server couldn’t be reached. If they were in a call, check that they’ve left.`)
    setBusy(false)
  }

  const words = find.trim().toLowerCase()
  const match = (p: Profile) => !words || [p.display_name, p.title, p.department, roleName(p), p.status].some((t) => t?.toLowerCase().includes(words))
  const active = profiles.filter((p) => p.active && match(p))
  const waiting = isAdmin ? profiles.filter((p) => !p.active && match(p)) : []
  const team = active.filter((p) => p.role !== 'member')
  const groups: [string, Profile[]][] = [
    ...(modern ? (Object.keys(TIERS) as Tier[]).map((t): [string, Profile[]] => [TIERS[t], team.filter((p) => (p.tier ?? 'staff') === t)]) : [['Staff', team] as [string, Profile[]]]),
    ['Members', active.filter((p) => p.role === 'member')],
  ]

  return (
    <Pane wide>
      <div className="relative mb-8 max-w-md">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fg-muted" strokeWidth={1.6} />
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find someone" placeholder="Find by name, role or department" className="min-h-11 w-full rounded-control border border-edge bg-bg pr-3 pl-10 text-base focus:border-accent focus-visible:outline-none md:text-sm" />
      </div>
      <ErrorNote className="mb-6">{error}</ErrorNote>
      {waiting.length > 0 && (
        <section className="mb-10 rounded-card border border-edge p-4 md:p-5">
          <h2 className="text-base">Without access</h2>
          <p className="mt-1 text-sm text-fg-muted">People sign up themselves and choose their own names, so check with the person before you let them in.</p>
          <ul className="mt-3 divide-y divide-line">
            {waiting.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <Avatar profile={p} className="size-9 text-sm" />
                <p className="mr-auto min-w-0 truncate text-sm font-medium">{p.display_name}{isPlaceholderName(p.display_name) && <span className="font-normal text-fg-muted"> (hasn’t picked a name yet)</span>}</p>
                {modern && <button type="button" disabled={busy} className={linkButton} onClick={() => void set(p, 'member', true)}>Let in as member</button>}
                <button type="button" disabled={busy} className={linkButton} onClick={() => void set(p, 'staff', true)}>{modern ? 'Let in as staff' : 'Give access'}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.map(([title, people]) => people.length > 0 && (
        <section key={title} className="grid grid-cols-[minmax(0,1fr)] gap-x-10 border-t border-line py-6 first-of-type:border-t-0 lg:grid-cols-[9rem_minmax(0,1fr)]">
          <h2 className="pt-2.5 pb-1 font-sans text-sm font-medium tracking-normal text-fg-muted">{title}</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-8 md:grid-cols-2">
            {people.map((p) => <Person key={p.id} person={p} me={me} online={online.has(p.id)} open={editing === p.id} onEdit={isAdmin && (modern || p.id !== me.id) ? () => setEditing(editing === p.id ? undefined : p.id) : undefined} onMessage={() => onMessage(p.id)}>
              {editing === p.id && <Manage key={p.id} person={p} own={p.id === me.id} modern={modern} busy={busy} onSet={(role, on, q) => void set(p, role, on, q)} onError={setError} onChange={onChange} />}
            </Person>)}
          </ul>
        </section>
      ))}
      {active.length + waiting.length === 0 && <p className="text-fg-muted">Nobody matches “{find}”.</p>}
    </Pane>
  )
}

function Person({ person: p, me, online, open, onEdit, onMessage, children }: { person: Profile; me: Profile; online: boolean; open: boolean; onEdit: (() => void) | undefined; onMessage: () => void; children: React.ReactNode }) {
  const showProfile = useProfileCard()
  const place = [p.title || roleName(p), p.department].filter(Boolean).join(', ')
  const tool = 'grid size-11 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg md:size-9'
  return (
    <li className={open ? 'md:col-span-2' : ''}>
      <div className="flex items-center gap-1 py-1">
        <button type="button" onClick={() => showProfile(p.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 text-left hover:bg-bg-2">
          <Avatar profile={p} online={online} className="size-10 text-sm" />
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{p.display_name}</span>{p.id === me.id && <span className="font-normal text-fg-muted">you</span>}<LiveBadge member={p.id} /></span>
            <span className="block truncate text-sm text-fg-muted">{place}{isPaused(p) && ', paused'}{online && <span className="sr-only">, online</span>}</span>
          </span>
        </button>
        {p.id !== me.id && <button type="button" aria-label={`Message ${p.display_name}`} title="Message" onClick={onMessage} className={tool}><MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.6} /></button>}
        {onEdit && <button type="button" aria-expanded={open} aria-label={`Manage ${p.display_name}`} title="Manage" onClick={onEdit} className={tool}><SlidersHorizontal aria-hidden="true" className="size-4" strokeWidth={1.6} /></button>}
      </div>
      {children}
    </li>
  )
}

interface ManageProps { person: Profile; own: boolean; modern: boolean; busy: boolean; onSet: (role: Profile['role'], active: boolean, question?: string) => void; onError: (e: string) => void; onChange: () => void }

/** For admins. What someone may do is their access; the rest only orders and words the directory. */
function Manage({ person: p, own, modern, busy, onSet, onError, onChange }: ManageProps) {
  const [note, setNote] = useState('')
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const { error } = await supabase.rpc('set_member_place', { member: p.id, new_tier: String(form.get('tier')) as Tier, new_title: String(form.get('title')), new_department: String(form.get('department')) })
    onError(error ? explain(error) : '')
    setNote(error ? '' : 'Saved.')
    if (!error) onChange()
  }
  const pause = async (minutes: number) => {
    const { error } = await supabase.rpc('set_timeout', { member: p.id, minutes })
    onError(error ? explain(error) : '')
    if (error) return
    onChange()
    // Puts them out of a call they're in; they can come back and listen.
    if (minutes) await askBackend({ action: 'remove-from-calls', member_id: p.id })
  }
  const change = (role: Profile['role']) => onSet(role, true, role === 'admin'
    ? `Make ${p.display_name} an admin? They’ll be able to open every channel, delete channels and remove people, including you. They’ll be asked to set up two-step login.`
    : `Change ${p.display_name} from ${roleName(p)} to ${roleName({ ...p, role })}?`)
  return (
    <div className="mb-3 rounded-card border border-edge bg-bg-2 p-4 md:p-5">
      {modern && (
        <form onSubmit={(e) => void save(e)}>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            <TextField label="Role title" name="title" defaultValue={p.title ?? ''} maxLength={60} autoComplete="off" />
            <TextField label="Department" name="department" defaultValue={p.department ?? ''} maxLength={40} autoComplete="off" />
            {p.role !== 'member' && <label className="block text-sm font-medium">Listed under<select name="tier" defaultValue={p.tier ?? 'staff'} className={`${selectClass} mt-2 min-h-12`}>{Object.entries(TIERS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>}
            {p.role === 'member' && <input type="hidden" name="tier" value={p.tier ?? 'staff'} />}
          </div>
          <div className="mt-4 flex items-center gap-4"><button type="submit" className={buttonClass('secondary')}>Save</button><p role="status" className="text-sm text-fg-muted">{note}</p></div>
        </form>
      )}
      {!own && (
        <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 ${modern ? 'mt-5 border-t border-edge pt-3' : ''}`}>
          <label className="flex items-center gap-3 text-sm">Access
            <select value={p.role} disabled={busy} onChange={(e) => change(e.target.value as Profile['role'])} className={`${selectClass} !w-auto`}>
              {modern && <option value="member">Member</option>}<option value="staff">Staff</option><option value="admin">Admin</option>
            </select>
          </label>
          {modern && p.role !== 'admin' && (isPaused(p)
            ? <button type="button" onClick={() => void pause(0)} className={linkButton}>End pause</button>
            : <>{([[10, '10 minutes'], [1440, '1 day']] as const).map(([m, name]) => <button key={m} type="button" onClick={() => void pause(m)} className={quietButton}>Pause {name}</button>)}</>)}
          <button type="button" disabled={busy} onClick={() => onSet(modern ? 'member' : 'staff', false, `Remove ${p.display_name}’s access? You can give it back later.`)} className={`${quietButton} !text-[#f0a3ab]`}>Remove access</button>
        </div>
      )}
      {!own && modern && <p className="mt-3 text-xs text-fg-muted">Members see channels open to everyone. Staff also see staff channels and tasks. Pausing stops someone’s messages and microphone for a while.</p>}
    </div>
  )
}
