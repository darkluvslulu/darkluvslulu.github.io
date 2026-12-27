import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, House, Menu, MessageSquare, Phone, Settings2, UserRound, Users } from 'lucide-react'
import { guidelines } from '../data/site'
import { buttonClass } from '../lib/button'
import { channelLabel, dmPartner, explain, isVoice, mayOpen, preview, supabase, type Channel, type Guest, type Message, type Note, type Profile } from './client'
import { allowPopups, permission, play, popup, resumePopups, ring, saveAlerts, unlockSound, useAlerts } from './alerts'
import { tellOthers } from './backendFunction'
import { onPushClick } from './push'
import { cleanFiles } from './media'
import { AccountPanel } from './Panels'
import { CallsPanel, VoiceLobby } from './CallsPanel'
import { ChannelSettings, NewChannel } from './ChannelSettings'
import { ChannelView } from './ChannelView'
import { DirectoryPanel } from './DirectoryPanel'
import { EventsPanel } from './EventsPanel'
import { HomePanel } from './HomePanel'
import { InboxPanel } from './InboxPanel'
import { MemberRail } from './MemberRail'
import { ReportDialog, ReportsPanel, type ReportAbout } from './Reports'
import { useLockdown } from './useLockdown'
import { useReports } from './useReports'
import { EnquiriesPanel } from './EnquiriesPanel'
import { NewsPanel } from './NewsPanel'
import { useEnquiries } from './useEnquiries'
import { mentions } from './text'
import { SecurityPanel } from './SecurityPanel'
import { SearchPanel } from './SearchPanel'
import { Sidebar } from './Sidebar'
import { TaskBoard } from './TaskBoard'
import { channelTint, ProfileCardContext } from './looks'
import { ProfileCard } from './ProfileCard'
import { Welcome } from './Welcome'
import { LiveContext, useLive } from './live'
import { ErrorNote, linkButton, Pane, quietButton } from './ui'
import { firstReading } from './connection'
import { useOnline } from './useOnline'
import { useTasks } from './useTasks'
import { CeremonyPanel } from './CeremonyPanel'
import { useCeremony } from './useCeremony'
import { useCalls } from './useCalls'
import { useEvents } from './useEvents'
import { useUnread } from './useUnread'
import { isPage, TITLES, type View } from './views'

// The call library is large, so it loads only when someone joins a call.
const Call = lazy(() => import('./Call'))

/** A clicked notification opens the portal at ?channel=…, and a link on the website at ?open=calls. */
function firstView(): View | undefined {
  const ask = new URLSearchParams(window.location.search)
  const [id, page] = [ask.get('channel'), ask.get('open')]
  return id ? { kind: 'channel', id } : isPage(page) ? { kind: page } : undefined
}

export function Workspace({ me }: { me: Profile }) {
  const [channels, setChannels] = useState<Channel[]>()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [guests, setGuests] = useState<Guest[]>([])
  const [view, setView] = useState<View | undefined>(firstView)
  const online = useOnline(me.id)
  const isAdmin = me.role === 'admin'
  // The refreshed copy, so a new name or picture shows even without live updates.
  const self = profiles.find((p) => p.id === me.id) ?? me
  const modern = self.tier !== undefined
  const store = useTasks()
  const events = useEvents(me.id)
  const reports = useReports(isAdmin && modern)
  const lockdown = useLockdown()
  const locked = lockdown.since !== null
  const unread = useUnread(self.display_name)
  const [cardId, setCardId] = useState<string>()
  const [reporting, setReporting] = useState<{ about: ReportAbout; name: string }>()
  const [customising, setCustomising] = useState(false)
  const [menu, setMenu] = useState(false)
  const [rail, setRail] = useState(() => window.matchMedia('(min-width: 1280px)').matches)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(true)
  const [callId, setCallId] = useState<string>()
  const [inCall, setInCall] = useState(false)
  const [callNote, setCallNote] = useState('')
  const [bigCall, setBigCall] = useState(false)
  const alerts = useAlerts()
  const [incoming, setIncoming] = useState<{ id: string; by: string }>()
  // Dropping into a voice channel is quiet; a call in a chat rings.
  const calls = useCalls(me.id, inCall ? callId : undefined, (id, by) => { if (channels?.some((c) => c.id === id && !isVoice(c))) setIncoming({ id, by }) })
  const callChannel = channels?.find((c) => c.id === callId)

  const people = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const card = cardId ? people.get(cardId) : undefined
  const labelOf = (c: Channel) => channelLabel(c, me.id, people)

  // Home at the start, and when the open channel is deleted.
  const open: View = view && (view.kind !== 'channel' || !channels || channels.some((c) => c.id === view.id)) ? view : { kind: 'home' }
  const channel = open.kind === 'channel' ? channels?.find((c) => c.id === open.id) : undefined
  const partner = channel?.dm_a ? people.get(dmPartner(channel, me.id) ?? '') : undefined

  const go = (next: View) => {
    setView(next)
    setCustomising(false)
    setMenu(false)
    setBigCall(false)
    if (!window.matchMedia('(min-width: 1280px)').matches) setRail(false)
  }

  const refresh = useCallback(async () => {
    const [c, p, g] = await Promise.all([
      supabase.from('channels').select('*').order('created_at').order('name'),
      supabase.from('profiles').select('*').order('display_name'),
      supabase.from('channel_members').select('*'),
    ])
    const failed = c.error ?? p.error
    setError(failed ? explain(failed) : '')
    if (c.data) setChannels(c.data)
    if (p.data) setProfiles(p.data)
    if (g.data) setGuests(g.data) // absent until the database script has been run again
  }, [])
  const nameOf = (id: string | null) => profiles.find((p) => p.id === id)?.display_name ?? 'Someone'
  const ceremony = useCeremony(me.role !== 'member', me.id, (id) => {
    play('join')
    popup('Someone wants to join SORA', `${nameOf(id)} answered your questions. Click to read and vote.`, `apply-${id}`, () => go({ kind: 'ceremony' }), false)
  })
  const enquiries = useEnquiries(isAdmin && modern, (e) => {
    play('message')
    popup('New message from the website', `${e.name}: ${e.subject}`, `enquiry-${e.id}`, () => go({ kind: 'enquiries' }), false)
  })
  const { streams, problem: twitchProblem } = useLive(me.id, profiles, (s) => {
    play('join')
    popup(`${nameOf(s.member)} is live on Twitch`, s.title || s.game, `live-${s.member}`, () => go({ kind: 'home' }), false)
  })
  const openDm = async (member: string) => {
    const known = channels?.find((c) => dmPartner(c, me.id) === member)
    if (known) return go({ kind: 'channel', id: known.id })
    const { data, error: failed } = await supabase.rpc('open_dm', { other: member })
    if (failed) return setError(explain(failed))
    await refresh()
    go({ kind: 'channel', id: data })
  }
  const onMessage = (m: Message) => {
    const looking = document.visibilityState === 'visible' && document.hasFocus()
    if (m.author_id === me.id) return
    const place = channels?.find((c) => c.id === m.channel_id)
    if (!place) void refresh() // someone's first direct message
    const kind: Note['kind'] | undefined = !place || place.dm_a ? 'direct' : mentions(m.body, self.display_name) ? 'mention' : undefined
    if (m.channel_id === channel?.id && looking) return // the open chat marks it as read
    unread.arrived(m, kind)
    play('message')
    popup(kind === 'direct' ? nameOf(m.author_id) : `${nameOf(m.author_id)} ${kind ? 'mentioned you ' : ''}in #${place?.name ?? ''}`, preview(m), `chat-${m.channel_id}`, () => go({ kind: 'channel', id: m.channel_id }))
  }
  // The live subscription outlasts each render, so it reaches the newest handler through this.
  const latest = useRef({ onMessage })
  useEffect(() => { latest.current = { onMessage } })

  // The whole portal turns red, whatever theme someone picked.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-lockdown', locked)
    return () => document.documentElement.removeAttribute('data-lockdown')
  }, [locked])

  // Once a day, an admin's portal has files left behind by deleted accounts and messages removed.
  useEffect(() => {
    if (!isAdmin) return
    const key = 'roze-cleaned'
    try {
      if (Date.now() - Number(localStorage.getItem(key)) < 24 * 3600_000) return
      localStorage.setItem(key, String(Date.now()))
    } catch { return }
    void cleanFiles()
  }, [isAdmin])
  useEffect(unlockSound, [])
  useEffect(resumePopups, [])
  useEffect(() => onPushClick((id) => { setMenu(false); setBigCall(false); setView({ kind: 'channel', id }) }), [])
  useEffect(() => { if (window.location.search) window.history.replaceState(null, '', window.location.pathname) }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
      setMenu(false)
      if (!window.matchMedia('(min-width: 1280px)').matches) setRail(false)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  // A new call rings until it is joined, put away or over. Someone already in a call only sees it.
  const caller = incoming && calls.has(incoming.id) && callId !== incoming.id ? incoming : undefined
  const callerChannel = caller && channels?.find((c) => c.id === caller.id)
  const callerText = caller && callerChannel ? (callerChannel.dm_a ? `${nameOf(caller.by)} is calling you` : `${nameOf(caller.by)} started a call in #${callerChannel.name}`) : ''
  const busy = callId !== undefined
  const callerId = callerChannel?.id
  useEffect(() => {
    if (!callerId || !callerText) return
    const close = popup(callerText, 'Click to open the portal and join.', `call-${callerId}`, () => setView({ kind: 'channel', id: callerId }))
    const hush = busy ? undefined : ring()
    return () => { close(); hush?.() }
  }, [callerId, callerText, busy])

  useEffect(() => {
    const load = () => void refresh()
    const live = supabase
      .channel(`workspace-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'channels' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, load)
      .on<Message>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, ({ new: m }) => latest.current.onMessage(m))
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') { load(); firstReading() }
      })
    // Don't wait for live updates: the portal still works without them.
    load()
    return () => void supabase.removeChannel(live)
  }, [refresh])
  // On its own, as the table is new: a database without it would refuse the whole subscription above.
  useEffect(() => {
    if (!modern) return
    const live = supabase.channel(`guests-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'channel_members' }, () => void refresh())
      .subscribe()
    return () => void supabase.removeChannel(live)
  }, [modern, refresh])

  const joinCall = (id: string) => {
    if (id === callId) return
    setInCall(false)
    setCallNote('')
    setIncoming(undefined)
    setCallId(id)
  }
  const join = (c: Channel) => { go({ kind: 'channel', id: c.id }); joinCall(c.id) }
  const leaveCall = (note = '') => { setCallId(undefined); setInCall(false); setBigCall(false); setCallNote(note) }

  const guestIds = new Set(guests.filter((g) => g.channel_id === channel?.id).map((g) => g.member_id))
  const railMembers = channel?.dm_a ? [] : profiles.filter((p) => (channel ? mayOpen(p, channel, guestIds) : p.active))
  const hasRail = railMembers.length > 0 && (channel !== undefined || open.kind === 'home')
  const tab = (on: boolean) => `relative grid min-h-14 flex-1 place-items-center content-center gap-1 text-[0.6875rem] ${on ? 'text-fg before:absolute before:top-0 before:h-0.5 before:w-8 before:rounded-full before:bg-accent' : 'text-fg-muted'}`
  const tool = 'grid size-11 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg md:size-9'
  const strip = 'border-b border-line px-4 py-2 md:px-6'

  return (
    <LiveContext value={streams}>
    <ProfileCardContext value={setCardId}>
    <Welcome name={self.display_name} />
    {card && <ProfileCard key={card.id} profile={card} me={me.id} online={online.has(card.id)} onClose={() => setCardId(undefined)} onMessage={() => void openDm(card.id)} onEdit={() => go({ kind: 'account' })} onReport={modern ? () => setReporting({ about: { member: card.id }, name: card.display_name }) : undefined} />}
    {reporting && <ReportDialog about={reporting.about} name={reporting.name} onClose={() => setReporting(undefined)} />}
    {customising && channel && <ChannelSettings key={channel.id} channel={channel} profiles={profiles} guests={guests} onClose={() => setCustomising(false)} onDone={() => void refresh()} />}
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        me={self} view={open} channels={channels} people={people} online={online} calls={calls} counts={unread.counts} waiting={unread.waiting} streams={streams}
        votes={ceremony.mine + (isAdmin ? ceremony.toInvite.length : 0)} pending={isAdmin ? profiles.filter((p) => !p.active && !ceremony.applications.some((a) => a.user_id === p.id)).length : 0} reports={reports.open} enquiries={enquiries.open}
        call={callChannel && { channel: callChannel, label: isVoice(callChannel) ? callChannel.name : labelOf(callChannel), connected: inCall }}
        shown={menu} onClose={() => setMenu(false)} onGo={go} onJoin={join} onLeave={() => leaveCall()} onProfile={setCardId}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-3 md:px-6" style={channelTint(channel?.hue, 0.1)}>
          <button type="button" aria-label="Open menu" aria-expanded={menu} aria-controls="staff-menu" onClick={() => setMenu(true)} className={`${tool} -ml-1 md:hidden`}><Menu aria-hidden="true" className="size-5" strokeWidth={1.5} /></button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-sans text-[0.9375rem] font-medium tracking-normal">
              {channel?.emoji && <span aria-hidden="true" className="mr-2">{channel.emoji}</span>}
              {partner ? <button type="button" onClick={() => setCardId(partner.id)} className="hover:underline">{partner.display_name}</button> : channel ? (isVoice(channel) ? channel.name : labelOf(channel)) : open.kind === 'channel' ? 'Opening…' : TITLES[open.kind]}
            </h1>
            {(partner?.status || channel?.description) && <p className="truncate text-xs text-fg-muted">{partner?.status || channel?.description}</p>}
          </div>
          {channel && !isVoice(channel) && channel.id !== callId && (
            <button type="button" onClick={() => joinCall(channel.id)} className={`${buttonClass(calls.has(channel.id) ? 'primary' : 'secondary')} mr-1 shrink-0 !min-h-9 !px-3`}>
              <Phone aria-hidden="true" className="size-4" strokeWidth={1.6} />
              {calls.has(channel.id) ? `Join call (${calls.get(channel.id)?.length ?? 0})` : <span className="sr-only sm:not-sr-only">Start call</span>}
            </button>
          )}
          {channel && isAdmin && !channel.dm_a && <button type="button" aria-label="Channel settings" title="Channel settings" aria-haspopup="dialog" onClick={() => setCustomising(true)} className={tool}><Settings2 aria-hidden="true" className="size-4" strokeWidth={1.6} /></button>}
          {hasRail && <button type="button" aria-label="People" title="People" aria-expanded={rail} aria-controls="member-rail" onClick={() => setRail(!rail)} className={`${tool} ${rail ? 'xl:text-accent' : ''}`}><Users aria-hidden="true" className="size-4" strokeWidth={1.6} /></button>}
        </header>
        {caller && callerText && (
          <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-edge bg-surface px-4 py-3 md:px-6">
            <Phone aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
            <p className="min-w-0 flex-1 text-sm">{callerText}</p>
            <button type="button" onClick={() => { go({ kind: 'channel', id: caller.id }); joinCall(caller.id) }} className={buttonClass()}>{busy ? 'Switch to it' : 'Join'}</button>
            <button type="button" onClick={() => setIncoming(undefined)} className={quietButton}>Dismiss</button>
          </div>
        )}
        {!alerts.asked && permission() === 'default' && (
          <div className="flex flex-wrap items-center gap-x-4 border-b border-line px-4 py-1 text-sm md:px-6">
            <p className="min-w-0 flex-1 py-2 text-fg-muted">Get notified about calls and messages when you’re away or the portal is closed?</p>
            <button type="button" onClick={() => void allowPopups()} className={linkButton}>Turn on</button>
            <button type="button" onClick={() => saveAlerts({ asked: true })} className={quietButton}>Not now</button>
          </div>
        )}
        {!connected && <p role="status" className={`${strip} text-xs text-fg-muted`}>Connecting to live updates…</p>}
        {error && <ErrorNote className={strip}>{error}</ErrorNote>}
        {locked && (
          <div role="status" className={`${strip} flex flex-wrap items-center gap-x-4 bg-surface text-sm`}>
            <p className="min-w-0 flex-1 py-1"><span className="font-medium">The portal is locked down.</span> <span className="text-fg-muted">{isAdmin ? 'Only admins can write or call.' : 'You can read, but not write or call, until an admin ends it.'}</span></p>
            {isAdmin && open.kind !== 'security' && <button type="button" onClick={() => go({ kind: 'security' })} className={linkButton}>Manage</button>}
          </div>
        )}
        {callNote && <ErrorNote className={strip}>{callNote}</ErrorNote>}
        {/* Stays open while moving between channels. */}
        {callChannel && (
          <Suspense fallback={<p role="status" className={`${strip} bg-bg-2 text-sm text-fg-muted`}>Opening the call…</p>}>
            <Call key={callChannel.id} channel={callChannel} label={isVoice(callChannel) ? callChannel.name : labelOf(callChannel)} me={me.id} profiles={profiles} big={bigCall} onResize={() => setBigCall((b) => !b)} onConnected={() => {
              setInCall(true)
              if (!calls.has(callChannel.id) && !isVoice(callChannel)) void tellOthers({ channel_id: callChannel.id }, callChannel, profiles)
            }} onEnd={leaveCall} />
          </Suspense>
        )}
        {/* Hidden rather than removed, so a half-written message is kept. */}
        <div className={bigCall ? 'hidden' : 'view-in contents'}>
        {channel && isVoice(channel) && channel.id !== callId && <VoiceLobby channel={channel} inside={calls.get(channel.id) ?? []} people={people} onJoin={() => joinCall(channel.id)} />}
        {channel && <ChannelView key={channel.id} channel={channel} label={isVoice(channel) ? channel.name : labelOf(channel)} me={self} locked={locked} profiles={profiles} target={open.kind === 'channel' ? open.target : undefined} onSeen={unread.seen} onReport={modern ? (m) => setReporting({ about: { message: m.id }, name: nameOf(m.author_id) }) : undefined} />}
        {open.kind === 'home' && (
          <HomePanel
            me={self} locked={locked} channels={channels ?? []} people={people} online={online} calls={calls} current={callId} notes={unread.notes} store={store} events={events} streams={streams} twitchProblem={twitchProblem}
            onJoin={join} onOpen={(id, message) => go({ kind: 'channel', id, ...(message && { target: { id: message } }) })} onPage={(kind) => go({ kind })}
          />
        )}
        {open.kind === 'calls' && <CallsPanel channels={channels ?? []} calls={calls} people={people} current={callId} labelOf={labelOf} onOpen={(c) => go({ kind: 'channel', id: c.id })} onJoin={join} />}
        {open.kind === 'inbox' && <InboxPanel notes={unread.notes} me={self} channels={channels ?? []} people={people} onOpen={(n) => go({ kind: 'channel', id: n.channel_id, target: { id: n.id } })} onReadAll={() => { for (const id of new Set(unread.waiting.map((n) => n.channel_id))) unread.seen(id, Math.max(...unread.waiting.filter((n) => n.channel_id === id).map((n) => n.id))) }} />}
        {open.kind === 'tasks' && (me.role === 'member' ? <Pane><p className="text-fg-muted">The task board is for staff.</p></Pane> : <TaskBoard store={store} me={me} profiles={profiles.filter((p) => p.role !== 'member')} />)}
        {open.kind === 'events' && <EventsPanel store={events} me={self} people={people} />}
        {open.kind === 'search' && <SearchPanel me={me} channels={channels ?? []} profiles={profiles} onOpen={(m) => go({ kind: 'channel', id: m.channel_id, target: { id: m.id } })} />}
        {open.kind === 'members' && <DirectoryPanel me={self} profiles={profiles} online={online} onMessage={(id) => void openDm(id)} onChange={() => void refresh()} />}
        {open.kind === 'ceremony' && me.role !== 'member' && <CeremonyPanel store={ceremony} me={self} profiles={profiles} />}
        {open.kind === 'reports' && isAdmin && <ReportsPanel store={reports} people={people} onProfile={setCardId} />}
        {open.kind === 'enquiries' && isAdmin && <EnquiriesPanel store={enquiries} />}
        {open.kind === 'news' && isAdmin && <NewsPanel />}
        {open.kind === 'security' && isAdmin && <SecurityPanel lockdown={lockdown} people={people} />}
        {open.kind === 'account' && <AccountPanel me={self} twoStep={lockdown.known} onChange={() => void refresh()} />}
        {open.kind === 'new-channel' && isAdmin && <NewChannel modern={modern} onDone={async (id) => { await refresh(); go({ kind: 'channel', id }) }} />}
        {open.kind === 'guidelines' && <Pane><dl className="divide-y divide-line">{guidelines.map((g) => <div key={g.title} className="py-5 first:pt-0"><dt className="font-medium">{g.title}</dt><dd className="mt-1.5 text-fg-muted">{g.body}</dd></div>)}</dl></Pane>}
        </div>
        {/* Phones: the main places within thumb's reach. Out of the way while reading or writing in a channel. */}
        {!channel && (
          <nav aria-label="Main places" className="flex shrink-0 border-t border-line bg-bg-2 pb-[env(safe-area-inset-bottom)] md:hidden">
            <button type="button" aria-current={open.kind === 'home' ? 'page' : undefined} onClick={() => go({ kind: 'home' })} className={tab(open.kind === 'home')}><House aria-hidden="true" className="size-5" strokeWidth={1.6} />Home</button>
            <button type="button" onClick={() => setMenu(true)} className={tab(false)}><MessageSquare aria-hidden="true" className="size-5" strokeWidth={1.6} />Chats</button>
            <button type="button" aria-current={open.kind === 'calls' ? 'page' : undefined} onClick={() => go({ kind: 'calls' })} className={tab(open.kind === 'calls')}><Phone aria-hidden="true" className="size-5" strokeWidth={1.6} />Calls</button>
            <button type="button" aria-current={open.kind === 'inbox' ? 'page' : undefined} onClick={() => go({ kind: 'inbox' })} className={tab(open.kind === 'inbox')}><span className="relative"><Bell aria-hidden="true" className="size-5" strokeWidth={1.6} />{unread.waiting.length > 0 && <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-accent"><span className="sr-only">New</span></span>}</span>Alerts</button>
            <button type="button" aria-current={open.kind === 'account' ? 'page' : undefined} onClick={() => go({ kind: 'account' })} className={tab(open.kind === 'account')}><UserRound aria-hidden="true" className="size-5" strokeWidth={1.6} />You</button>
          </nav>
        )}
      </main>
      {rail && hasRail && !bigCall && <MemberRail members={railMembers} inCall={channel ? calls.get(channel.id) ?? [] : []} online={online} onClose={() => setRail(false)} />}
    </div>
    </ProfileCardContext>
    </LiveContext>
  )
}
