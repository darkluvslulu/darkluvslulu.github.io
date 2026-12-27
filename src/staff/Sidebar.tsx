import type { ReactNode } from 'react'
import { Bell, CalendarDays, Flag, Flower2, Hash, House, Lock, LogOut, Mail, Megaphone, Newspaper, Phone, PhoneOff, Plus, Search, Settings, ShieldCheck, SquareCheckBig, Users, Volume2, X } from 'lucide-react'
import { Wordmark } from '../components/ui/Wordmark'
import { Avatar } from './Avatar'
import { ConnectionMeter } from './ConnectionMeter'
import { LiveBadge } from './LiveParts'
import { channelTint } from './looks'
import { dmPartner, isVoice, type Channel, type Note, type Profile } from './client'
import type { Stream } from './live'
import { signOut } from './push'
import type { Page, View } from './views'

interface Props {
  me: Profile
  view: View
  channels: Channel[] | undefined
  people: ReadonlyMap<string, Profile>
  online: ReadonlySet<string>
  calls: ReadonlyMap<string, string[]>
  counts: ReadonlyMap<string, number>
  waiting: Note[]
  /** Applicants this member hasn't voted on, and for admins, invites to send. */
  votes: number
  streams: ReadonlyMap<string, Stream>
  /** Accounts waiting for approval and open reports; admins only. */
  pending: number
  reports: number
  /** Unanswered messages from the website; admins only. */
  enquiries: number
  call: { channel: Channel; label: string; connected: boolean } | undefined
  shown: boolean
  onClose: () => void
  onGo: (view: View) => void
  onJoin: (channel: Channel) => void
  onLeave: () => void
  onProfile: (id: string) => void
}

const icon = { 'aria-hidden': true, className: 'size-4 shrink-0', strokeWidth: 1.6 } as const
const row = (on: boolean) => `flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors md:min-h-8.5 ${on ? 'bg-surface text-fg' : 'text-fg-muted hover:bg-surface/60 hover:text-fg'}`

/** Channels by their section, in the admins' order. Those without one come first. */
function sections(channels: Channel[]): [string, Channel[]][] {
  const groups = new Map<string, Channel[]>()
  for (const c of [...channels].sort((a, b) => Number(!!a.section) - Number(!!b.section) || (a.position ?? 0) - (b.position ?? 0))) {
    const name = c.section || 'Channels'
    groups.set(name, [...(groups.get(name) ?? []), c])
  }
  return [...groups]
}

export function Sidebar({ me, view, channels, people, online, calls, counts, waiting, votes, streams, pending, reports, enquiries, call, shown, onClose, onGo, onJoin, onLeave, onProfile }: Props) {
  const isAdmin = me.role === 'admin'
  const link = (page: Page, label: string, picture: ReactNode, count = 0) => (
    <li><button type="button" aria-current={view.kind === page ? 'page' : undefined} onClick={() => onGo({ kind: page })} className={row(view.kind === page)}>{picture}<span className="flex-1">{label}</span>{count > 0 && <Count n={count} loud />}</button></li>
  )
  const channelRow = (c: Channel) => {
    const other = c.dm_a ? people.get(dmPartner(c, me.id) ?? '') : undefined
    const on = view.kind === 'channel' && view.id === c.id
    const unread = on ? 0 : counts.get(c.id) ?? 0
    const loud = !!c.dm_a || waiting.some((n) => n.channel_id === c.id)
    const inside = calls.get(c.id) ?? []
    const Mark = c.announce ? Megaphone : isVoice(c) ? Volume2 : Hash
    return (
      <li key={c.id}>
        <div className="group relative">
          <button type="button" aria-current={on ? 'page' : undefined} onClick={() => onGo({ kind: 'channel', id: c.id })} className={`${row(on)} ${unread ? '!text-fg' : ''}`} style={on ? channelTint(c.hue, 0.2) : undefined}>
            {c.dm_a ? <Avatar profile={other} online={!!other && online.has(other.id)} className="size-6 text-xs" /> : c.emoji ? <span aria-hidden="true" className="w-4 shrink-0 text-center text-sm leading-none">{c.emoji}</span> : <Mark {...icon} />}
            <span className={`min-w-0 flex-1 truncate ${unread ? 'font-medium' : ''}`}>{c.dm_a ? other?.display_name ?? 'Former member' : c.name}</span>
            {isVoice(c) && <span className="sr-only">, voice channel</span>}
            {other && <LiveBadge member={other.id} />}
            {(c.access === 'admins' || c.access === 'members') && <Lock aria-label="Private" className="size-3 shrink-0 opacity-70" strokeWidth={2} />}
            {inside.length > 0 && <span className="flex shrink-0 items-center gap-1 text-xs text-accent tabular-nums">{!isVoice(c) && <Phone aria-hidden="true" className="size-3" strokeWidth={2} />}{inside.length}{c.max_people ? `/${c.max_people}` : ''}<span className="sr-only"> in the call</span></span>}
            {unread > 0 && <Count n={unread} loud={loud} />}
          </button>
          {isVoice(c) && call?.channel.id !== c.id && <button type="button" onClick={() => onJoin(c)} aria-label={`Join ${c.name}`} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md bg-accent px-2 py-1 text-xs font-medium text-black opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden">Join</button>}
        </div>
        {isVoice(c) && inside.length > 0 && (
          <ul className="mb-1 ml-6.5">
            {inside.map((id) => (
              <li key={id}><button type="button" onClick={() => onProfile(id)} className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-xs text-fg-muted hover:text-fg md:min-h-7"><Avatar profile={people.get(id)} className="size-5 text-[0.625rem]" /><span className="truncate">{people.get(id)?.display_name ?? 'Member'}</span></button></li>
            ))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <>
      {shown && <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-20 bg-black/70 md:hidden" />}
      <aside id="staff-menu" aria-label="Navigation" className={`${shown ? 'flex' : 'hidden'} staff-menu fixed inset-y-0 left-0 z-30 w-[min(20rem,88vw)] flex-col border-r border-line bg-bg-2 md:static md:flex md:w-64 md:shrink-0`}>
        <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5">
          <a href={import.meta.env.BASE_URL} aria-label="ROZE Group website" className="-my-2 py-2 text-sm"><Wordmark /></a>
          <button type="button" aria-label="Close menu" onClick={onClose} className="grid size-11 place-items-center text-fg-muted md:hidden"><X aria-hidden="true" className="size-5" strokeWidth={1.5} /></button>
        </div>
        <nav aria-label="Portal" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
          <ul className="space-y-px">
            {link('home', 'Home', <House {...icon} />)}
            {link('calls', 'Calls', <Phone {...icon} />)}
            {link('inbox', 'Notifications', <Bell {...icon} />, waiting.length)}
            {link('search', 'Search', <Search {...icon} />)}
            {me.role !== 'member' && link('tasks', 'Tasks', <SquareCheckBig {...icon} />)}
            {link('events', 'Events', <CalendarDays {...icon} />)}
            {link('members', 'Directory', <Users {...icon} />, pending)}
            {me.role !== 'member' && link('ceremony', 'Ceremony', <Flower2 {...icon} />, votes)}
            {isAdmin && link('enquiries', 'Website messages', <Mail {...icon} />, enquiries)}
            {isAdmin && link('news', 'Website news', <Newspaper {...icon} />)}
            {isAdmin && link('reports', 'Reports', <Flag {...icon} />, reports)}
            {isAdmin && link('security', 'Security', <ShieldCheck {...icon} />)}
          </ul>
          {streams.size > 0 && (
            <Section title="Live on Twitch">
              {[...streams.values()].map((s) => (
                <li key={s.member}><button type="button" onClick={() => onProfile(s.member)} className={`${row(false)} py-1`}><Avatar profile={people.get(s.member)} className="size-6 text-xs" /><span className="min-w-0 flex-1"><span className="block truncate text-fg">{people.get(s.member)?.display_name}</span>{s.game && <span className="block truncate text-xs">{s.game}</span>}</span><LiveBadge member={s.member} /></button></li>
              ))}
            </Section>
          )}
          {sections(channels?.filter((c) => !c.dm_a) ?? []).map(([title, list]) => <Section key={title} title={title}>{list.map(channelRow)}</Section>)}
          {isAdmin && <button type="button" onClick={() => onGo({ kind: 'new-channel' })} className={`${row(view.kind === 'new-channel')} mt-1`}><Plus {...icon} /> New channel</button>}
          <Section title="Direct messages">
            {channels?.filter((c) => c.dm_a).map(channelRow)}
            <li><button type="button" onClick={() => onGo({ kind: 'members' })} className={row(false)}><Plus {...icon} /> New message</button></li>
          </Section>
        </nav>
        {call && (
          <div className="flex shrink-0 items-center gap-2 border-t border-line px-3 py-1.5">
            <button type="button" onClick={() => onGo({ kind: 'channel', id: call.channel.id })} className="min-h-11 min-w-0 flex-1 px-1.5 text-left text-xs"><span className={`block font-medium ${call.connected ? 'text-accent' : 'text-fg-muted'}`}>{call.connected ? 'In a call' : 'Joining…'}</span><span className="block truncate text-fg-muted">{call.label}</span></button>
            <ConnectionMeter voice place="bottom-full left-0 mb-2 -translate-x-1/3" />
            <button type="button" onClick={onLeave} aria-label="Leave call" title="Leave" className="grid size-11 shrink-0 place-items-center rounded-lg text-[#f0a3ab] hover:bg-surface md:size-8"><PhoneOff {...icon} /></button>
          </div>
        )}
        <div className="shrink-0 border-t border-line px-2.5 py-2">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onProfile(me.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left hover:bg-surface">
              <Avatar profile={me} online className="size-8 text-xs" /><span className="min-w-0"><span className="block truncate text-sm font-medium">{me.display_name}</span><span className="block truncate text-xs text-fg-muted">{me.status || 'Online'}</span></span>
            </button>
            <button type="button" onClick={() => onGo({ kind: 'account' })} aria-label="Settings" title="Settings" className="grid size-11 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg md:size-8"><Settings {...icon} /></button>
            <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out" className="grid size-11 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg md:size-8"><LogOut {...icon} /></button>
          </div>
          <ConnectionMeter place="bottom-full left-0 mb-2" />
        </div>
      </aside>
    </>
  )
}

const Count = ({ n, loud }: { n: number; loud: boolean }) => (
  <span className={`shrink-0 rounded-full px-1.5 text-xs leading-5 font-medium tabular-nums ${loud ? 'bg-accent text-black' : 'bg-line text-fg'}`}>{n > 99 ? '99+' : n}<span className="sr-only"> new</span></span>
)

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-5"><h2 className="mb-1 px-2.5 font-sans text-xs font-medium tracking-normal text-fg-muted">{title}</h2><ul className="space-y-px">{children}</ul></section>
}
