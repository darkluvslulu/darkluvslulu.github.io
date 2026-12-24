import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { CornerUpLeft, Ellipsis, Flag, Pencil, Pin, PinOff, SmilePlus, Trash2 } from 'lucide-react'
import { Avatar } from './Avatar'
import { Attachment } from './Attachment'
import { MessageBody } from './MessageBody'
import { hueOf, useProfileCard } from './looks'
import { LiveBadge } from './LiveParts'
import { cleanFiles, removeFiles } from './media'
import { EMOJI, explain, preview, supabase, type Message, type Profile, type Reaction } from './client'

interface Props {
  message: Message
  previous: Message | undefined
  people: ReadonlyMap<string, Profile>
  me: Profile
  /** The message this one answers; null when it was deleted, undefined when it isn't a reply or is loading. */
  parent: Message | undefined
  reactions: Reaction[]
  flash: boolean
  /** Arrived while the channel was open. */
  fresh: boolean
  canDelete: boolean
  onReply: () => void
  onJump: (id: number) => void
  onReact: (emoji: string) => void
  onEdited: (m: Message) => void
  onDeleted: () => void
  onError: (e: string) => void
  onReport?: (() => void) | undefined
}

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const action = 'min-h-8 text-xs text-fg-muted hover:text-fg'

export function MessageItem({ message, previous, people, me, parent, reactions, flash, fresh, canDelete, onReply, onJump, onReact, onEdited, onDeleted, onError, onReport }: Props) {
  const showProfile = useProfileCard()
  const [draft, setDraft] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [tools, setTools] = useState(false)
  const [picking, setPicking] = useState(false)
  const nameOf = (id: string | null) => (id ? people.get(id)?.display_name ?? 'Unknown member' : 'Former member')
  const profile = message.author_id ? people.get(message.author_id) : undefined
  const author = nameOf(message.author_id)
  const mine = message.author_id === me.id
  const at = new Date(message.created_at)
  const before = previous && new Date(previous.created_at)
  const newDay = before?.toDateString() !== at.toDateString()
  const grouped = !newDay && !message.reply_to && previous?.author_id === message.author_id && before !== undefined && at.getTime() - before.getTime() < 5 * 60_000
  const names = [...people.values()].map((p) => p.display_name)
  const counts = EMOJI.flatMap((emoji) => {
    const who = reactions.filter((r) => r.emoji === emoji)
    return who.length ? [{ emoji, who }] : []
  })

  const save = async () => {
    const body = draft?.trim()
    if (body === undefined || (!body && !message.media_path) || busy) return
    if (body === message.body) return setDraft(undefined)
    setBusy(true)
    const { data, error } = await supabase.from('messages').update({ body }).eq('id', message.id).select().single()
    setBusy(false)
    if (error) return onError(explain(error))
    onError('')
    onEdited(data)
    setDraft(undefined)
  }
  const remove = async () => {
    if (!window.confirm('Delete this message? This cannot be undone.')) return
    const { error } = await supabase.from('messages').delete().eq('id', message.id)
    if (error) return onError(explain(error))
    onDeleted()
    if (message.media_path) await (mine ? removeFiles([message.media_path]) : cleanFiles())
  }
  const pin = async () => {
    const pinned = !message.pinned_at
    const { error } = await supabase.rpc('pin_message', { message: message.id, pinned })
    if (error) return onError(explain(error))
    onEdited({ ...message, pinned_at: pinned ? new Date().toISOString() : null })
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setDraft(undefined)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void save()
    }
  }
  const done = (run: () => void) => () => { setTools(false); setPicking(false); run() }
  const tool = (label: string, icon: ReactNode, run: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={run} className="grid size-10 place-items-center rounded-lg text-fg-muted hover:bg-line hover:text-fg pointer-fine:size-8">{icon}</button>
  )
  const icon = { 'aria-hidden': true, className: 'size-4', strokeWidth: 1.5 } as const

  return (
    <li id={`message-${message.id}`} className={fresh ? 'message-in' : undefined}>
      {newDay && <p className="my-6 text-center text-xs text-fg-muted first:mt-0">{day.format(at)}</p>}
      <div className={`group relative flex gap-3 rounded-lg px-3 py-0.5 hover:bg-bg-2 ${flash ? 'bg-accent/15' : ''} ${grouped ? '' : 'mt-3'}`}>
        {grouped ? <span className="w-9 shrink-0" /> : profile
          // The name beside it is the same button for keyboards and screen readers.
          ? <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => showProfile(profile.id)} className="mt-0.5 self-start rounded-full"><Avatar profile={profile} className="size-9 text-sm" /></button>
          : <Avatar profile={profile} className="mt-0.5 size-9 text-sm" />}
        <div className="min-w-0 flex-1">
          {message.reply_to && (
            <button type="button" disabled={!parent} onClick={() => parent && onJump(parent.id)} className="mb-0.5 flex max-w-full items-center gap-1.5 text-left text-xs text-fg-muted enabled:hover:text-fg">
              <CornerUpLeft aria-hidden="true" className="size-3 shrink-0" strokeWidth={1.75} />
              <span className="sr-only">Reply to </span>
              {parent ? <><span className="shrink-0 font-medium text-highlight">{nameOf(parent.author_id)}</span><span className="truncate">{preview(parent)}</span></> : <span>a message</span>}
            </button>
          )}
          {!grouped && (
            <p className="flex items-baseline gap-2">
              {profile
                ? <button type="button" onClick={() => showProfile(profile.id)} className="text-sm font-medium hover:underline" style={{ color: `hsl(${hueOf(profile)} 55% 82%)` }}>{author}</button>
                : <span className="text-sm font-medium text-highlight">{author}</span>}
              <LiveBadge member={profile?.id} />
              <time dateTime={message.created_at} className="text-xs text-fg-muted">{time.format(at)}</time>
              {message.pinned_at && <Pin aria-label="Pinned" className="size-3 self-center text-accent" strokeWidth={1.75} />}
            </p>
          )}
          {message.media_path && message.media_type && message.media_width && message.media_height && (
            <Attachment path={message.media_path} type={message.media_type} width={message.media_width} height={message.media_height} wave={message.media_wave ?? undefined} author={author} />
          )}
          {draft === undefined ? (message.body || message.edited_at) && (
            <div className="text-[0.9375rem] leading-normal [overflow-wrap:anywhere] whitespace-pre-wrap">
              <MessageBody text={message.body} names={names} me={me.display_name} />
              {message.edited_at && <span className="ml-2 text-xs text-fg-muted">(edited)</span>}
            </div>
          ) : (
            <div className="py-1">
              <textarea aria-label="Edit message" autoFocus value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} className="field-sizing-content block max-h-60 w-full resize-none rounded-lg border border-line bg-bg p-3 text-base focus:border-accent focus-visible:outline-none" />
              <div className="mt-1 flex gap-4">
                <button type="button" disabled={busy || (!draft.trim() && !message.media_path)} onClick={() => void save()} className={`${action} text-accent disabled:opacity-50`}>Save</button>
                <button type="button" onClick={() => setDraft(undefined)} className={action}>Cancel</button>
              </div>
            </div>
          )}
          {counts.length > 0 && (
            <ul aria-label="Reactions" className="mt-1 mb-1 flex flex-wrap gap-1.5">
              {counts.map(({ emoji, who }) => {
                const own = who.some((r) => r.user_id === me.id)
                const list = who.map((r) => nameOf(r.user_id)).join(', ')
                return (
                  <li key={emoji}>
                    <button type="button" aria-pressed={own} aria-label={`${emoji} from ${list}`} title={list} onClick={() => onReact(emoji)} className={`flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-sm ${own ? 'border-accent bg-accent/15' : 'border-line bg-bg-2 hover:border-accent-2'}`}>
                      <span className="reaction-pop">{emoji}</span><span className="text-xs text-fg-muted tabular-nums">{who.length}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        {draft === undefined && (
          <>
            {/* Touch screens have no hover, so there the tools open with a button. */}
            <button type="button" aria-label="Message options" aria-expanded={tools} onClick={() => { setTools(!tools); setPicking(false) }} className="-mr-2 grid size-10 shrink-0 place-items-center self-start text-fg-muted pointer-fine:hidden"><Ellipsis {...icon} /></button>
            <div className={`absolute -top-5 right-3 z-1 rounded-lg border border-edge bg-surface p-0.5 pointer-coarse:right-11 ${tools || picking ? '' : 'pointer-coarse:hidden pointer-fine:pointer-events-none pointer-fine:opacity-0 pointer-fine:group-focus-within:pointer-events-auto pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:pointer-events-auto pointer-fine:group-hover:opacity-100'}`}>
              {picking ? (
                <div className="grid grid-cols-4 sm:flex">
                  {EMOJI.map((e) => <button key={e} type="button" autoFocus={e === EMOJI[0]} aria-label={`React with ${e}`} onClick={done(() => onReact(e))} onKeyDown={(k) => { if (k.key === 'Escape') setPicking(false) }} className="grid size-10 place-items-center rounded-lg text-lg hover:bg-line pointer-fine:size-8">{e}</button>)}
                </div>
              ) : (
                <div className="flex">
                  {tool('Add reaction', <SmilePlus {...icon} />, () => setPicking(true))}
                  {tool('Reply', <CornerUpLeft {...icon} />, done(onReply))}
                  {tool(message.pinned_at ? 'Unpin' : 'Pin', message.pinned_at ? <PinOff {...icon} /> : <Pin {...icon} />, done(() => void pin()))}
                  {mine && tool('Edit', <Pencil {...icon} />, done(() => setDraft(message.body)))}
                  {!mine && onReport && tool('Report', <Flag {...icon} />, done(onReport))}
                  {canDelete && tool('Delete', <Trash2 {...icon} />, done(() => void remove()))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  )
}
