import { Avatar } from './Avatar'
import { channelLabel, preview, type Channel, type Note, type Profile } from './client'
import { ago } from './text'
import { Pane } from './ui'

const WORDS = { direct: 'sent you a message', reply: 'replied to you', mention: 'mentioned you' }

export function NoteList({ notes, me, channels, people, onOpen }: { notes: Note[]; me: Profile; channels: Channel[]; people: ReadonlyMap<string, Profile>; onOpen: (n: Note) => void }) {
  return (
    <ul className="-mx-3">
      {notes.map((n) => {
        const channel = channels.find((c) => c.id === n.channel_id)
        const author = people.get(n.author_id ?? '')
        return (
          <li key={n.id}>
            <button type="button" onClick={() => onOpen(n)} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface">
              <Avatar profile={author} className="size-9 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm"><span className="font-medium">{author?.display_name ?? 'Former member'}</span> <span className="text-fg-muted">{WORDS[n.kind]}{channel && !channel.dm_a && ` in ${channelLabel(channel, me.id, people)}`}</span></span>
                <span className="mt-0.5 line-clamp-2 text-sm text-fg-muted [overflow-wrap:anywhere]">{preview(n)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-fg-muted">{ago(n.created_at)}{!n.seen && <span className="size-2 rounded-full bg-accent"><span className="sr-only">New</span></span>}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function InboxPanel(props: Parameters<typeof NoteList>[0] & { onReadAll: () => void }) {
  const fresh = props.notes.some((n) => !n.seen)
  return (
    <Pane>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-fg-muted">Direct messages, replies and mentions from the last two weeks.</p>
        {fresh && <button type="button" onClick={props.onReadAll} className="min-h-11 shrink-0 text-sm text-accent hover:text-fg">Mark all as read</button>}
      </div>
      {props.notes.length === 0 ? <p className="text-fg-muted">You’re all caught up.</p> : <NoteList {...props} />}
    </Pane>
  )
}
