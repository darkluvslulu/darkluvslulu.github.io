import { useDiscord } from './useDiscord'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { Faces } from './CallsPanel'
import { ConnectionMeter } from './ConnectionMeter'
import { EventRow } from './EventsPanel'
import { NoteList } from './InboxPanel'
import { MessageBody } from './MessageBody'
import { channelLabel, explain, preview, roleName, supabase, type Announcement, type Channel, type Message, type Note, type Profile } from './client'
import { ago, dueText, greeting } from './text'
import type { Stream } from './live'
import { StreamCard } from './LiveParts'
import { TwoStepReminder } from './TwoStep'
import { ErrorNote, linkButton, quietButton, selectClass } from './ui'
import type { Events } from './useEvents'
import type { Tasks } from './useTasks'
import type { Page } from './views'

// Drawn with the graphics card, so its code waits until the page is up.
const RoseView = lazy(() => import('./RoseView'))

interface Props {
  me: Profile
  locked: boolean
  channels: Channel[]
  people: ReadonlyMap<string, Profile>
  online: ReadonlySet<string>
  calls: ReadonlyMap<string, string[]>
  current: string | undefined
  notes: Note[]
  streams: ReadonlyMap<string, Stream>
  /** Why the Twitch check can't run, as an HTTP status. */
  twitchProblem: number | undefined
  store: Tasks
  events: Events
  onJoin: (c: Channel) => void
  onOpen: (channelId: string, message?: number) => void
  onPage: (page: Page) => void
}

const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export function HomePanel({ me, locked, channels, people, online, calls, current, notes, streams, twitchProblem, store, events, onJoin, onOpen, onPage }: Props) {
  const staff = me.role !== 'member'
  const active = channels.filter((c) => calls.has(c.id))
  const waiting = notes.filter((n) => !n.seen)
  const members = useMemo(() => [...people.values()].filter((p) => p.active), [people])
  const here = [...online].filter((id) => people.get(id)?.active).length
  const todo = (store.tasks ?? []).filter((t) => t.assignee_id === me.id && t.status !== 'done')
    .sort((a, b) => (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999'))
  const label = (c: Channel) => (c.kind === 'voice' ? c.name : channelLabel(c, me.id, people))

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-7 md:px-8 md:py-10">
        <div className="items-center gap-8 lg:flex">
        <div className="min-w-0 flex-1">
        <h2 className="text-2xl md:text-3xl">{greeting()}, {me.display_name}.</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
          <span>{[me.title || roleName(me), me.department].filter(Boolean).join(', ')}</span>
          <span>{here} of {members.length} online</span>
          <span className="-ml-2"><ConnectionMeter place="top-full left-0 mt-1 max-sm:left-auto max-sm:right-0" /></span>
        </div>
        <p className="mt-6 max-w-xs text-sm text-fg-muted max-lg:hidden">{locked ? 'The rose has closed. It opens again when an admin ends the lockdown.' : 'Every petal is a member. It glows while they’re here.'}</p>
        </div>
        <div className="-mx-4 h-72 sm:mx-0 md:h-88 lg:h-104 lg:w-[56%] lg:shrink-0"><Suspense fallback={null}><RoseView members={members} online={online} locked={locked} /></Suspense></div>
        </div>

        {me.role === 'admin' && <TwoStepReminder onOpen={() => onPage('account')} />}
        {active.length > 0 && (
          <ul className="mt-7 divide-y divide-edge rounded-card border border-edge bg-bg-2 px-4 md:px-5">
            {active.map((c) => (
              <li key={c.id} className="flex items-center gap-4 py-3">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                <p className="min-w-0 flex-1 text-sm"><span className="font-medium">{label(c)}</span><span className="block truncate text-fg-muted">{calls.get(c.id)?.map((id) => people.get(id)?.display_name ?? 'Member').join(', ')}</span></p>
                <Faces ids={calls.get(c.id) ?? []} people={people} />
                {current === c.id ? <span className="text-sm text-accent">You’re in</span> : <button type="button" onClick={() => onJoin(c)} className={`${buttonClass()} !px-4`}>Join<span className="sr-only"> {label(c)}</span></button>}
              </li>
            ))}
          </ul>
        )}
        {(streams.size > 0 || (twitchProblem && me.role === 'admin')) && (
          <div className="mt-7 grid gap-4 md:grid-cols-2">
            {[...streams.values()].map((s) => {
              const profile = people.get(s.member)
              return profile && <StreamCard key={s.id + s.member} stream={s} profile={profile} wide={streams.size === 1} />
            })}
            {twitchProblem && me.role === 'admin' && (
              <p className="text-sm text-fg-muted md:col-span-2">LIVE badges aren’t running yet: {twitchProblem === 503 ? 'the Twitch client ID or secret in Supabase is missing or was refused.' : 'the super-api function in Supabase needs its latest code.'} Only admins see this.</p>
            )}
          </div>
        )}

        <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-10">
            <Announcements me={me} people={people} />
            <Recent me={me} channels={channels} people={people} onOpen={onOpen} />
          </div>
          <div className="space-y-10">
            <Block title="For you" action={<button type="button" onClick={() => onPage('inbox')} className={linkButton}>See all</button>}>
              {waiting.length === 0 ? <p className="text-sm text-fg-muted">Nothing new.</p> : <NoteList notes={waiting.slice(0, 4)} me={me} channels={channels} people={people} onOpen={(n) => onOpen(n.channel_id, n.id)} />}
            </Block>
            <Block title="Coming up" action={<button type="button" onClick={() => onPage('events')} className={linkButton}>All events</button>}>
              {!events.events?.length && <p className="text-sm text-fg-muted">{events.error || 'Nothing planned yet.'}</p>}
              <ul className="-my-3 divide-y divide-line">{events.events?.slice(0, 2).map((e) => <EventRow key={e.id} event={e} store={events} me={me} people={people} />)}</ul>
            </Block>
            {staff && <OnDiscord admin={me.role === 'admin'} />}
            {staff && (
              <Block title="Your tasks" action={<button type="button" onClick={() => onPage('tasks')} className={linkButton}>Open board</button>}>
                {todo.length === 0 && <p className="text-sm text-fg-muted">{store.error || (store.tasks ? 'Nothing assigned to you right now.' : 'Loading…')}</p>}
                <ul>
                  {todo.slice(0, 5).map((t) => {
                    const due = t.due_on ? dueText(t.due_on) : undefined
                    return (
                      <li key={t.id} className="flex min-h-11 items-center gap-3 text-sm">
                        <input type="checkbox" checked={false} aria-label={`Mark “${t.title}” done`} onChange={() => void store.change(t.id, { status: 'done' })} className="size-5 shrink-0 accent-accent" />
                        <span className="min-w-0 flex-1 truncate">{t.title}</span>
                        {due && <span className={`shrink-0 text-xs ${due.late ? 'text-[#f0a3ab]' : 'text-fg-muted'}`}>{due.late && 'Late · '}{due.text}</span>}
                      </li>
                    )
                  })}
                </ul>
                {todo.length > 5 && <p className="pt-1 text-xs text-fg-muted">and {todo.length - 5} more</p>}
              </Block>
            )}
          </div>
        </div>
        <button type="button" onClick={() => onPage('guidelines')} className={`${quietButton} mt-12`}>Community guidelines</button>
      </div>
    </div>
  )
}

const DOT: Record<string, string> = { online: 'bg-[#7fd6a4]', idle: 'bg-[#e9c46a]', dnd: 'bg-[#e58a94]' }
const SHOWN = 6

function OnDiscord({ admin }: { admin: boolean }) {
  const discord = useDiscord()
  const [all, setAll] = useState(false)
  if (!discord || (discord.state !== 'ok' && !admin)) return null
  if (discord.state !== 'ok') {
    return (
      <Block title="On Discord">
        <p className="text-sm text-fg-muted">{discord.state === 'off' ? 'Turn on the widget in your Discord server’s settings to show who’s online.' : discord.state === 'missing' ? 'No Discord server has the ID this site was given.' : 'Discord isn’t answering right now.'} Only admins see this.</p>
      </Block>
    )
  }
  // People in voice first.
  const members = [...discord.members].sort((a, b) => Number(b.voice !== '') - Number(a.voice !== ''))
  return (
    <Block title="On Discord" action={<span className="text-sm text-fg-muted">{discord.online.toLocaleString()} online</span>}>
      <p className="truncate text-xs text-fg-muted">{discord.name}</p>
      <ul>
        {(all ? members : members.slice(0, SHOWN)).map((m) => (
          <li key={m.id} className="flex min-h-12 items-center gap-3">
            <span className="relative shrink-0">
              <img src={m.avatar} alt="" width={32} height={32} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-8 rounded-full bg-surface object-cover" />
              <span aria-hidden="true" className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-bg ${DOT[m.status] ?? 'bg-fg-muted'}`} />
            </span>
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate">{m.name}<span className="sr-only">, {m.status === 'dnd' ? 'do not disturb' : m.status}</span></span>
              {(m.voice || m.doing) && <span className="block truncate text-xs text-fg-muted">{m.voice ? `In voice: ${m.voice}` : m.doing}</span>}
            </span>
          </li>
        ))}
      </ul>
      {members.length > SHOWN && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={linkButton}>{all ? 'Show fewer' : `Show ${members.length - SHOWN} more`}</button>}
    </Block>
  )
}

function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-4 border-b border-line md:min-h-10"><h3 className="text-base">{title}</h3>{action}</div>
      <div className="pt-2">{children}</div>
    </section>
  )
}

/** The newest message of each channel this member can open. */
function Recent({ me, channels, people, onOpen }: { me: Profile; channels: Channel[]; people: ReadonlyMap<string, Profile>; onOpen: (channelId: string) => void }) {
  const [messages, setMessages] = useState<Message[]>()
  useEffect(() => {
    let live = true
    void supabase.from('messages').select('*').order('id', { ascending: false }).limit(80).then(({ data }) => { if (live) setMessages(data ?? []) })
    return () => { live = false }
  }, [])
  const newest = messages?.filter((m, i) => messages.findIndex((x) => x.channel_id === m.channel_id) === i).slice(0, 6)
  return (
    <Block title="Recent conversations">
      {newest?.length === 0 && <p className="text-sm text-fg-muted">No messages yet. Pick a channel and say hello.</p>}
      <ul className="-mx-3">
        {newest?.map((m) => {
          const c = channels.find((x) => x.id === m.channel_id)
          return c && (
            <li key={m.id}>
              <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface">
                <Avatar profile={people.get(m.author_id ?? '')} className="size-9 text-sm" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{channelLabel(c, me.id, people)}</span><span className="block truncate text-sm text-fg-muted">{!c.dm_a && `${(m.author_id && people.get(m.author_id)?.display_name) ?? 'Former member'}: `}{preview(m)}</span></span>
                <span className="shrink-0 text-xs text-fg-muted">{ago(m.created_at)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

function Announcements({ me, people }: { me: Profile; people: ReadonlyMap<string, Profile> }) {
  const [list, setList] = useState<Announcement[]>()
  const [error, setError] = useState('')
  const [writing, setWriting] = useState(false)
  const isAdmin = me.role === 'admin'
  const modern = me.tier !== undefined

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(4)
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
    const form = new FormData(e.currentTarget)
    const body = String(form.get('announcement')).trim()
    if (!body) return
    const { error: failed } = await supabase.from('announcements').insert({ body, ...(modern && { audience: form.get('audience') === 'everyone' ? 'everyone' as const : 'staff' as const }) })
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
    <Block title="Announcements" action={isAdmin && !writing && <button type="button" onClick={() => setWriting(true)} className={linkButton}>Write one</button>}>
      <ErrorNote className="mb-3">{error}</ErrorNote>
      {writing && (
        <form onSubmit={(e) => void publish(e)} className="mb-6">
          <textarea name="announcement" aria-label="Announcement" autoFocus required maxLength={2000} rows={3} className="block w-full resize-y rounded-control border border-edge bg-bg-2 p-3 text-base focus:border-accent focus-visible:outline-none" />
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {modern && <select name="audience" aria-label="Who can see it" className={`${selectClass} !w-auto`}><option value="staff">Staff only</option><option value="everyone">Everyone</option></select>}
            <button type="submit" className={buttonClass()}>Post</button><button type="button" onClick={() => setWriting(false)} className={quietButton}>Cancel</button>
          </div>
        </form>
      )}
      {list?.length === 0 && !writing && <p className="text-sm text-fg-muted">No announcements yet.</p>}
      <ul className="space-y-6">
        {list?.map((a) => (
          <li key={a.id}>
            <div className="text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"><MessageBody text={a.body} names={[]} me={me.display_name} /></div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-fg-muted">{(a.author_id && people.get(a.author_id)?.display_name) ?? 'Former member'}, {when.format(new Date(a.created_at))}{modern && isAdmin && <span>{a.audience === 'everyone' ? 'Everyone' : 'Staff only'}</span>}
              {isAdmin && <button type="button" onClick={() => void remove(a.id)} className="min-h-8 hover:text-fg">Delete</button>}
            </p>
          </li>
        ))}
      </ul>
    </Block>
  )
}
