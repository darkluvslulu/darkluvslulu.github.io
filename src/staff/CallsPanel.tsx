import { Lock, Phone, Volume2 } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { ConnectionMeter } from './ConnectionMeter'
import { isVoice, type Channel, type Profile } from './client'
import { Pane } from './ui'

interface Props {
  channels: Channel[]
  calls: ReadonlyMap<string, string[]>
  people: ReadonlyMap<string, Profile>
  current: string | undefined
  labelOf: (c: Channel) => string
  onOpen: (c: Channel) => void
  onJoin: (c: Channel) => void
}

/** Every place to talk, and who is in each one now. */
export function CallsPanel({ channels, calls, people, current, labelOf, onOpen, onJoin }: Props) {
  const voice = channels.filter(isVoice).sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  const others = channels.filter((c) => !isVoice(c) && calls.has(c.id))
  const card = (c: Channel) => <Room key={c.id} channel={c} label={isVoice(c) ? c.name : labelOf(c)} inside={calls.get(c.id) ?? []} people={people} joined={current === c.id} onOpen={() => onOpen(c)} onJoin={() => onJoin(c)} />
  return (
    <Pane wide>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-md text-fg-muted">Pick a voice channel to drop into. Nobody is rung when you join one.</p>
        <ConnectionMeter place="top-full right-0 mt-2" />
      </div>
      {others.length > 0 && <section className="mb-10"><h2 className="mb-2 text-lg">Calls in chats</h2><ul className="divide-y divide-line">{others.map(card)}</ul></section>}
      {[...new Set(voice.map((c) => c.section || 'Voice channels'))].map((section) => (
        <section key={section} className="mb-10"><h2 className="mb-2 text-lg">{section}</h2><ul className="divide-y divide-line">{voice.filter((c) => (c.section || 'Voice channels') === section).map(card)}</ul></section>
      ))}
      {voice.length === 0 && <p className="max-w-prose text-fg-muted">There are no voice channels yet. You can still start a call in any chat with the call button at the top. Voice channels appear once an admin has run the latest database script.</p>}
    </Pane>
  )
}

interface RoomProps { channel: Channel; label: string; inside: string[]; people: ReadonlyMap<string, Profile>; joined: boolean; onOpen: () => void; onJoin: () => void }

function Room({ channel: c, label, inside, people, joined, onOpen, onJoin }: RoomProps) {
  const full = !!c.max_people && inside.length >= c.max_people
  return (
    <li className="flex items-center gap-4 py-4">
      <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-control bg-surface ${inside.length ? 'text-accent' : 'text-fg-muted'}`}>{c.emoji ?? (isVoice(c) ? <Volume2 className="size-4.5" strokeWidth={1.6} /> : <Phone className="size-4.5" strokeWidth={1.6} />)}</span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="flex max-w-full items-center gap-2 text-left font-medium hover:underline"><span className="truncate">{label}</span>{(c.access === 'admins' || c.access === 'members') && <Lock aria-label="Private" className="size-3.5 shrink-0 text-fg-muted" strokeWidth={1.75} />}</button>
        <p className="truncate text-sm text-fg-muted">{inside.length ? inside.map((id) => people.get(id)?.display_name ?? 'Member').join(', ') : c.description || 'Empty'}</p>
      </div>
      {inside.length > 0 && <Faces ids={inside} people={people} />}
      {c.max_people && <span className="shrink-0 text-xs text-fg-muted tabular-nums">{inside.length}/{c.max_people}</span>}
      {joined ? <span className="shrink-0 text-sm text-accent">You’re in</span> : <button type="button" disabled={full} onClick={onJoin} className={`${buttonClass(inside.length ? 'primary' : 'secondary')} shrink-0 !px-4 disabled:opacity-50`}>{full ? 'Full' : 'Join'}<span className="sr-only"> {label}</span></button>}
    </li>
  )
}

export function Faces({ ids, people }: { ids: string[]; people: ReadonlyMap<string, Profile> }) {
  return <span aria-hidden="true" className="hidden shrink-0 -space-x-2 sm:flex">{ids.slice(0, 5).map((id) => <Avatar key={id} profile={people.get(id)} className="size-8 text-xs ring-2 ring-bg" />)}{ids.length > 5 && <span className="z-1 grid size-8 place-items-center rounded-full bg-surface text-xs ring-2 ring-bg">+{ids.length - 5}</span>}</span>
}

/** The top of a voice channel before joining it. */
export function VoiceLobby({ channel, inside, people, onJoin }: { channel: Channel; inside: string[]; people: ReadonlyMap<string, Profile>; onJoin: () => void }) {
  const full = !!channel.max_people && inside.length >= channel.max_people
  return (
    <section aria-label="Voice" className="flex shrink-0 flex-col items-center gap-5 border-b border-line px-6 py-10 text-center">
      {inside.length > 0
        ? <ul className="flex max-w-xl flex-wrap justify-center gap-5">{inside.map((id) => <li key={id} className="w-16 text-xs text-fg-muted"><Avatar profile={people.get(id)} className="mx-auto mb-2 size-14 text-xl" /><span className="block truncate">{people.get(id)?.display_name ?? 'Member'}</span></li>)}</ul>
        : <p className="text-fg-muted">Nobody’s here yet.</p>}
      <button type="button" disabled={full} onClick={onJoin} className={`${buttonClass()} disabled:opacity-50`}><Phone aria-hidden="true" className="size-4" strokeWidth={1.75} />{full ? `Full, ${inside.length} of ${channel.max_people}` : 'Join voice'}</button>
    </section>
  )
}
