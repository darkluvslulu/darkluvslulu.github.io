import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Hash, LogOut, Menu, Phone, Plus, Users, X } from 'lucide-react'
import { TextField } from '../components/ui/Field'
import { Wordmark } from '../components/ui/Wordmark'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Channel, type Message, type Profile } from './client'
import { allowPopups, permission, play, popup, resumePopups, ring, saveAlerts, unlockSound, useAlerts } from './alerts'
import { askBackend } from './backendFunction'
import { onPushClick, signOut } from './push'
import { removeFiles } from './media'
import { Avatar } from './Avatar'
import { AccountPanel, MembersPanel } from './Panels'
import { ChannelView } from './ChannelView'
import { useCalls } from './useCalls'

// The call library is large, so it loads only when someone joins a call.
const Call = lazy(() => import('./Call'))

type View = { kind: 'channel'; id: string } | { kind: 'members' } | { kind: 'account' } | { kind: 'new-channel' }

const item = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm'

export function Workspace({ me }: { me: Profile }) {
  const [channels, setChannels] = useState<Channel[]>()
  const [profiles, setProfiles] = useState<Profile[]>([])
  // A notification clicked while the portal was closed opens it at ?channel=…
  const [view, setView] = useState<View | undefined>(() => {
    const id = new URLSearchParams(window.location.search).get('channel')
    return id ? { kind: 'channel', id } : undefined
  })
  const [unread, setUnread] = useState<ReadonlySet<string>>(new Set())
  const [menu, setMenu] = useState(false)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(true)
  const [callId, setCallId] = useState<string>()
  const [inCall, setInCall] = useState(false)
  const [callNote, setCallNote] = useState('')
  const [bigCall, setBigCall] = useState(false)
  const alerts = useAlerts()
  const [incoming, setIncoming] = useState<{ id: string; by: string }>()
  const calls = useCalls(me.id, inCall ? callId : undefined, (id, by) => setIncoming({ id, by }))
  const callChannel = channels?.find((c) => c.id === callId)
  const isAdmin = me.role === 'admin'
  // The refreshed copy, so a new name or picture shows even without live updates.
  const self = profiles.find((p) => p.id === me.id) ?? me

  // Falls back to the first channel at the start, or when the open one is deleted.
  const open: View | undefined =
    view && (view.kind !== 'channel' || channels?.some((c) => c.id === view.id))
      ? view
      : channels?.[0] && { kind: 'channel', id: channels[0].id }
  const channel = open?.kind === 'channel' ? channels?.find((c) => c.id === open.id) : undefined

  const go = (next: View) => {
    setView(next)
    setMenu(false)
    setBigCall(false)
    if (next.kind === 'channel') {
      setUnread((s) => { const n = new Set(s); n.delete(next.id); return n })
    }
  }
  const nameOf = (id: string | null) => profiles.find((p) => p.id === id)?.display_name ?? 'Someone'
  const onMessage = (m: Message) => {
    const looking = document.visibilityState === 'visible' && document.hasFocus()
    if (m.channel_id !== channel?.id) setUnread((s) => new Set(s).add(m.channel_id))
    else if (looking) return
    if (m.author_id === me.id) return
    play('message')
    const text = m.body || (m.media_type?.startsWith('video/') ? 'Sent a video' : 'Sent a picture')
    popup(`${nameOf(m.author_id)} in #${channels?.find((c) => c.id === m.channel_id)?.name ?? 'chat'}`, text.slice(0, 140), `chat-${m.channel_id}`, () => go({ kind: 'channel', id: m.channel_id }))
  }
  // The live subscription outlasts each render, so it reaches the newest handler through this.
  const latest = useRef({ onMessage })
  useEffect(() => { latest.current = { onMessage } })

  useEffect(unlockSound, [])
  useEffect(resumePopups, [])
  useEffect(() => onPushClick((id) => { setMenu(false); setBigCall(false); setView({ kind: 'channel', id }) }), [])
  useEffect(() => { if (window.location.search) window.history.replaceState(null, '', window.location.pathname) }, [])

  // A new call rings until it is joined, put away or over. Someone already in a call only sees it.
  const caller = incoming && calls.has(incoming.id) && callId !== incoming.id ? incoming : undefined
  const callerChannel = caller && channels?.find((c) => c.id === caller.id)
  const callerText = caller && callerChannel ? `${nameOf(caller.by)} started a call in #${callerChannel.name}` : ''
  const busy = callId !== undefined
  const callerId = callerChannel?.id
  useEffect(() => {
    if (!callerId || !callerText) return
    const close = popup(callerText, 'Click to open the portal and join.', `call-${callerId}`, () => setView({ kind: 'channel', id: callerId }))
    const hush = busy ? undefined : ring()
    return () => { close(); hush?.() }
  }, [callerId, callerText, busy])

  const refresh = useCallback(async () => {
    const [c, p] = await Promise.all([
      supabase.from('channels').select('*').order('created_at').order('name'),
      supabase.from('profiles').select('*').order('display_name'),
    ])
    const failed = c.error ?? p.error
    setError(failed ? explain(failed) : '')
    if (c.data) setChannels(c.data)
    if (p.data) setProfiles(p.data)
  }, [])

  useEffect(() => {
    const load = () => void refresh()
    const live = supabase
      .channel(`workspace-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'channels' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, load)
      .on<Message>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, ({ new: m }) => latest.current.onMessage(m))
      .subscribe((status) => {
        setOnline(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') load()
      })
    // Don't wait for live updates: the portal still works without them.
    load()
    return () => void supabase.removeChannel(live)
  }, [refresh])

  const joinCall = (id: string) => {
    setInCall(false)
    setCallNote('')
    setIncoming(undefined)
    setCallId(id)
  }
  const navClass = (on: boolean) => `${item} ${on ? 'bg-surface text-fg' : 'text-fg-muted hover:bg-surface/60 hover:text-fg'}`
  const waiting = isAdmin ? profiles.filter((p) => !p.active).length : 0

  return (
    <div className="flex h-dvh">
      <aside
        id="staff-menu"
        className={`${menu ? 'flex' : 'hidden'} fixed inset-0 z-20 w-full flex-col bg-bg-2 p-3 md:static md:flex md:w-64 md:shrink-0 md:border-r md:border-line`}
      >
        <div className="flex h-12 items-center justify-between px-3">
          <a href={import.meta.env.BASE_URL} aria-label="ROZE Group — home"><Wordmark /></a>
          <button type="button" aria-label="Close menu" onClick={() => setMenu(false)} className="grid size-11 place-items-center md:hidden"><X className="size-5" strokeWidth={1.5} /></button>
        </div>
        <nav aria-label="Channels" className="mt-4 flex-1 overflow-y-auto">
          <p className="eyebrow mb-3 px-3">Channels</p>
          <ul className="space-y-1">
            {channels?.map((c) => (
              <li key={c.id}>
                <button type="button" aria-current={channel?.id === c.id ? 'page' : undefined} onClick={() => go({ kind: 'channel', id: c.id })} className={navClass(channel?.id === c.id)}>
                  <Hash aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{c.name}</span>
                  {calls.has(c.id) && <span className="flex shrink-0 items-center gap-1 text-xs text-rose"><Phone aria-hidden="true" className="size-3.5" strokeWidth={1.75} />{calls.get(c.id)?.length}<span className="sr-only"> in a call</span></span>}
                  {unread.has(c.id) && channel?.id !== c.id && <span className="ml-auto size-2 shrink-0 rounded-full bg-rose"><span className="sr-only">New messages</span></span>}
                </button>
              </li>
            ))}
            {isAdmin && (
              <li>
                <button type="button" onClick={() => go({ kind: 'new-channel' })} className={navClass(open?.kind === 'new-channel')}>
                  <Plus aria-hidden="true" className="size-4" strokeWidth={1.5} /> Add channel
                </button>
              </li>
            )}
          </ul>
        </nav>
        <div className="mt-3 space-y-1 border-t border-line pt-3">
          <button type="button" onClick={() => go({ kind: 'members' })} className={navClass(open?.kind === 'members')}>
            <Users aria-hidden="true" className="size-4" strokeWidth={1.5} /> Members
            {waiting > 0 && <span className="ml-auto text-xs text-rose">{waiting} without access</span>}
          </button>
          <button type="button" onClick={() => go({ kind: 'account' })} className={navClass(open?.kind === 'account')}>
            <Avatar profile={self} className="-ml-1 size-6 text-xs" /> <span className="-ml-1 truncate">{self.display_name}</span><span className="sr-only">, your account</span>
          </button>
          <button type="button" onClick={() => void signOut()} className={navClass(false)}>
            <LogOut aria-hidden="true" className="size-4" strokeWidth={1.5} /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 md:px-6">
          <button type="button" aria-label="Open menu" aria-expanded={menu} aria-controls="staff-menu" onClick={() => setMenu(true)} className="-ml-2 grid size-11 shrink-0 place-items-center md:hidden"><Menu className="size-5" strokeWidth={1.5} /></button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base">
              {channel ? `#${channel.name}` : open?.kind === 'members' ? 'Members' : open?.kind === 'account' ? 'Your account' : open?.kind === 'new-channel' ? 'Add a channel' : 'Staff'}
            </h1>
            {channel?.description && <p className="truncate text-xs text-fg-muted">{channel.description}</p>}
          </div>
          {channel && channel.id !== callId && (
            <button type="button" onClick={() => joinCall(channel.id)} className={`${buttonClass(calls.has(channel.id) ? 'primary' : 'secondary')} ml-auto shrink-0 !px-4`}>
              <Phone aria-hidden="true" className="size-4" strokeWidth={1.5} />
              {calls.has(channel.id) ? `Join call (${calls.get(channel.id)?.length ?? 0})` : <><span className="sr-only sm:not-sr-only">Start call</span></>}
            </button>
          )}
          {channel && isAdmin && <DeleteChannel key={channel.id} channel={channel} onError={setError} onDone={() => void refresh()} />}
        </header>
        {caller && callerText && (
          <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-3 md:px-6">
            <Phone aria-hidden="true" className="size-4 shrink-0 text-rose" strokeWidth={1.75} />
            <p className="min-w-0 flex-1 text-sm">{callerText}</p>
            <button type="button" onClick={() => { go({ kind: 'channel', id: caller.id }); joinCall(caller.id) }} className={buttonClass()}>{busy ? 'Switch to it' : 'Join'}</button>
            <button type="button" onClick={() => setIncoming(undefined)} className="min-h-11 text-sm text-fg-muted hover:text-fg">Dismiss</button>
          </div>
        )}
        {!alerts.asked && permission() === 'default' && (
          <div className="flex flex-wrap items-center gap-x-4 border-b border-line px-4 py-1 text-sm md:px-6">
            <p className="min-w-0 flex-1 py-2 text-fg-muted">Get notified about calls and messages when you’re away or the portal is closed?</p>
            <button type="button" onClick={() => void allowPopups()} className="min-h-11 text-rose hover:text-fg">Turn on</button>
            <button type="button" onClick={() => saveAlerts({ asked: true })} className="min-h-11 text-fg-muted hover:text-fg">Not now</button>
          </div>
        )}
        {!online && <p role="status" className="border-b border-line px-6 py-2 text-xs text-fg-muted">Connecting to live updates…</p>}
        {error && <p role="alert" className="border-b border-line px-6 py-2 text-sm text-[#e8b4b4]">{error}</p>}
        {callNote && <p role="alert" className="border-b border-line px-6 py-2 text-sm text-[#e8b4b4]">{callNote}</p>}
        {/* Stays open while moving between channels. */}
        {callChannel && (
          <Suspense fallback={<p role="status" className="border-b border-line bg-bg-2 px-6 py-4 text-sm text-fg-muted">Opening the call…</p>}>
            <Call key={callChannel.id} channel={callChannel} profiles={profiles} big={bigCall} onResize={() => setBigCall((b) => !b)} onConnected={() => {
              setInCall(true)
              if (!calls.has(callChannel.id)) void askBackend({ action: 'call-started', channel_id: callChannel.id })
            }} onEnd={(note) => { setCallId(undefined); setInCall(false); setBigCall(false); setCallNote(note) }} />
          </Suspense>
        )}
        {/* Hidden rather than removed, so a half-written message is kept. */}
        <div className={bigCall ? 'hidden' : 'contents'}>
        {channel && <ChannelView key={channel.id} channel={channel} me={me} profiles={profiles} />}
        {open?.kind === 'members' && <MembersPanel me={me} profiles={profiles} onChange={() => void refresh()} />}
        {open?.kind === 'account' && <AccountPanel me={self} onChange={() => void refresh()} />}
        {open?.kind === 'new-channel' && isAdmin && <NewChannel onDone={async (id) => { await refresh(); go({ kind: 'channel', id }) }} />}
        </div>
        {channels?.length === 0 && !open && <p className="p-6 text-sm text-fg-muted">There are no channels yet.{isAdmin ? ' Add one from the menu.' : ''}</p>}
      </main>
    </div>
  )
}

function DeleteChannel({ channel, onDone, onError }: { channel: Channel; onDone: () => void; onError: (e: string) => void }) {
  const remove = async () => {
    if (!window.confirm(`Delete #${channel.name} and every message, picture and video in it? This cannot be undone.`)) return
    // Note the channel's files first; deleting the channel deletes its messages.
    const files: string[] = []
    for (let from = 0, more = true; more; from += 1000) {
      const { data, error } = await supabase.from('messages').select('media_path').eq('channel_id', channel.id).not('media_path', 'is', null).order('id').range(from, from + 999)
      if (error) return onError(explain(error))
      files.push(...data.flatMap((m) => m.media_path ?? []))
      more = data.length === 1000
    }
    const { error } = await supabase.from('channels').delete().eq('id', channel.id)
    if (error) return onError(explain(error))
    onDone()
    await removeFiles(files)
  }
  return <button type="button" onClick={() => void remove()} className="min-h-11 shrink-0 text-xs text-fg-muted first-of-type:ml-auto hover:text-fg">Delete<span className="sr-only sm:not-sr-only"> channel</span></button>
}

function NewChannel({ onDone }: { onDone: (id: string) => Promise<void> }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const name = String(form.get('channel-name')).trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-')
    if (!/^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$/.test(name)) return setError('Use up to 32 letters, numbers and dashes.')
    setBusy(true)
    const { data, error: failed } = await supabase.from('channels').insert({ name, description: String(form.get('channel-description')).trim() }).select('id').single()
    setBusy(false)
    if (failed) setError(explain(failed))
    else await onDone(data.id)
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="w-full max-w-md space-y-5 overflow-y-auto p-6">
      <TextField label="Name" name="channel-name" maxLength={33} placeholder="sora" error={error || undefined} required autoFocus />
      <TextField label="Description (optional)" name="channel-description" maxLength={200} />
      <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Adding…' : 'Add channel'}</button>
    </form>
  )
}
