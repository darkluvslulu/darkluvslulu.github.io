import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Phone } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { MessageBody } from './MessageBody'
import { explain, supabase, type Announcement, type Profile } from './client'
import { dueText, greeting } from './text'
import { useProfileCard } from './looks'
import type { Stream } from './live'
import { LiveBadge, StreamCard } from './LiveParts'
import type { Tasks } from './useTasks'

interface Props {
  me: Profile
  profiles: Profile[]
  online: ReadonlySet<string>
  calls: { id: string; label: string; members: string[]; joined: boolean }[]
  streams: ReadonlyMap<string, Stream>
  /** Why the Twitch check can't run, as an HTTP status. */
  twitchProblem: number | undefined
  store: Tasks
  onJoin: (channelId: string) => void
  onTasks: () => void
}

const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export function HomePanel({ me, profiles, online, calls, streams, twitchProblem, store, onJoin, onTasks }: Props) {
  const showProfile = useProfileCard()
  const people = new Map(profiles.map((p) => [p.id, p]))
  const here = profiles.filter((p) => p.active && online.has(p.id) && p.id !== me.id)
  const todo = (store.tasks ?? []).filter((t) => t.assignee_id === me.id && t.status !== 'done')
    .sort((a, b) => (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999'))

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 md:px-10 md:py-12">
      <div className="relative mx-auto max-w-5xl">
        <img src={`${import.meta.env.BASE_URL}brand/rose.webp`} alt="" className="pointer-events-none absolute -top-10 right-0 hidden h-44 w-auto opacity-25 md:block" />
        <h2 className="text-3xl md:text-4xl">{greeting()}, {me.display_name}.</h2>
        <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2">
          {calls.map((c) => (
            <div key={c.id} className="flex items-center gap-4 rounded-2xl border border-accent-2 bg-accent/10 p-5 md:col-span-2">
              <Phone aria-hidden="true" className="size-5 shrink-0 text-accent" strokeWidth={1.75} />
              <p className="min-w-0 flex-1 text-sm"><span className="font-medium">Call in {c.label}</span><span className="block truncate text-fg-muted">{c.members.map((id) => people.get(id)?.display_name ?? 'Member').join(', ')}</span></p>
              {c.joined ? <span className="text-sm text-fg-muted">You’re in it</span> : <button type="button" onClick={() => onJoin(c.id)} className={buttonClass()}>Join</button>}
            </div>
          ))}
          {[...streams.values()].map((s) => {
            const profile = people.get(s.member)
            return profile && <StreamCard key={s.id + s.member} stream={s} profile={profile} wide={streams.size === 1} />
          })}
          {twitchProblem && me.role === 'admin' && (
            <p className="text-sm text-fg-muted md:col-span-2">LIVE badges aren’t running yet: {twitchProblem === 503 ? 'the Twitch client ID or secret in Supabase is missing or was refused.' : 'the super-api function in Supabase needs its latest code.'} Only admins see this.</p>
          )}
          <Announcements me={me} people={people} />
          <Card title="Your tasks" extra={<button type="button" onClick={onTasks} className="min-h-11 text-sm text-accent hover:text-fg">Open board</button>}>
            {todo.length === 0 && <p className="text-sm text-fg-muted">{store.error || (store.tasks ? 'Nothing assigned to you right now.' : 'Loading…')}</p>}
            <ul className="divide-y divide-line">
              {todo.slice(0, 6).map((t) => {
                const due = t.due_on ? dueText(t.due_on) : undefined
                return (
                  <li key={t.id} className="flex min-h-11 items-center gap-3 py-1 text-sm">
                    <input type="checkbox" checked={false} aria-label={`Mark “${t.title}” done`} onChange={() => void store.change(t.id, { status: 'done' })} className="size-5 shrink-0 accent-accent" />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    {due && <span className={`shrink-0 text-xs ${due.late ? 'text-[#f0a3ab]' : 'text-fg-muted'}`}>{due.late && 'Late · '}{due.text}</span>}
                  </li>
                )
              })}
            </ul>
            {todo.length > 6 && <p className="pt-2 text-xs text-fg-muted">and {todo.length - 6} more</p>}
          </Card>
          <Card title={`Online now${here.length ? ` · ${here.length}` : ''}`}>
            {here.length === 0 && <p className="text-sm text-fg-muted">Just you at the moment.</p>}
            <ul className="space-y-1">
              {here.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => showProfile(p.id)} className="-mx-2 flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-surface">
                    <Avatar profile={p} online className="size-8 text-xs" /><span className="min-w-0 flex-1 truncate">{p.display_name}</span><LiveBadge member={p.id} /><span className="max-w-[50%] truncate text-xs text-fg-muted">{p.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Card({ title, extra, wide, children }: { title: string; extra?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`relative rounded-2xl border border-line bg-bg-2 p-5 md:p-6 ${wide ? 'md:col-span-2' : ''}`}>
      <div className="mb-3 flex min-h-11 items-center justify-between"><h3 className="text-base">{title}</h3>{extra}</div>
      {children}
    </section>
  )
}

function Announcements({ me, people }: { me: Profile; people: ReadonlyMap<string, Profile> }) {
  const [list, setList] = useState<Announcement[]>()
  const [error, setError] = useState('')
  const [writing, setWriting] = useState(false)
  const isAdmin = me.role === 'admin'

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5)
    setError(failed ? explain(failed) : '')
    if (data) setList(data)
  }, [])
  useEffect(() => {
    const live = supabase
      .channel(`announcements-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    const first = setTimeout(() => void load())
    return () => { clearTimeout(first); void supabase.removeChannel(live) }
  }, [load])

  const publish = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const body = String(new FormData(e.currentTarget).get('announcement')).trim()
    if (!body) return
    const { error: failed } = await supabase.from('announcements').insert({ body })
    if (failed) return setError(explain(failed))
    setWriting(false)
    await load()
  }
  const remove = async (id: string) => {
    if (!window.confirm('Delete this announcement?')) return
    const { error: failed } = await supabase.from('announcements').delete().eq('id', id)
    if (failed) setError(explain(failed))
    else await load()
  }

  return (
    <Card wide title="Announcements" extra={isAdmin && !writing && <button type="button" onClick={() => setWriting(true)} className="min-h-11 text-sm text-accent hover:text-fg">Write one</button>}>
      {error && <p role="alert" className="mb-3 text-sm text-[#e8b4b4]">{error}</p>}
      {writing && (
        <form onSubmit={(e) => void publish(e)} className="mb-5">
          <textarea name="announcement" aria-label="Announcement" autoFocus required maxLength={2000} rows={3} className="block w-full resize-y rounded-xl border border-line bg-bg p-3 text-base focus:border-accent focus-visible:outline-none" />
          <div className="mt-3 flex gap-4"><button type="submit" className={buttonClass()}>Post</button><button type="button" onClick={() => setWriting(false)} className="min-h-11 text-sm text-fg-muted hover:text-fg">Cancel</button></div>
        </form>
      )}
      {list?.length === 0 && !writing && <p className="text-sm text-fg-muted">No announcements yet.</p>}
      <ul className="divide-y divide-line">
        {list?.map((a) => (
          <li key={a.id} className="py-4 first:pt-0 last:pb-0">
            <div className="text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"><MessageBody text={a.body} names={[]} me={me.display_name} /></div>
            <p className="mt-2 flex items-center gap-3 text-xs text-fg-muted">{(a.author_id && people.get(a.author_id)?.display_name) ?? 'Former member'} · {when.format(new Date(a.created_at))}
              {isAdmin && <button type="button" onClick={() => void remove(a.id)} className="min-h-8 hover:text-fg">Delete</button>}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
