import { useState, type KeyboardEvent } from 'react'
import { Avatar } from './Avatar'
import { Attachment } from './Attachment'
import { removeFiles } from './media'
import { explain, supabase, type Message, type Profile } from './client'

interface Props {
  message: Message
  previous: Message | undefined
  profile: Profile | undefined
  mine: boolean
  isAdmin: boolean
  onEdited: (m: Message) => void
  onDeleted: () => void
  onError: (e: string) => void
}

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const action = 'min-h-8 text-xs text-fg-muted hover:text-fg'

/** Plain text with clickable web links. React escapes everything else. */
function Body({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g).map((part, i) =>
    i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-rose underline underline-offset-2 hover:text-fg">{part}</a> : part)
}

export function MessageItem({ message, previous, profile, mine, isAdmin, onEdited, onDeleted, onError }: Props) {
  const [draft, setDraft] = useState<string>()
  const [busy, setBusy] = useState(false)
  const author = profile?.display_name ?? (message.author_id ? 'Unknown member' : 'Former member')
  const at = new Date(message.created_at)
  const before = previous && new Date(previous.created_at)
  const newDay = before?.toDateString() !== at.toDateString()
  const grouped = !newDay && previous?.author_id === message.author_id && before !== undefined && at.getTime() - before.getTime() < 5 * 60_000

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
    if (message.media_path) await removeFiles([message.media_path])
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setDraft(undefined)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void save()
    }
  }

  return (
    <li>
      {newDay && <p className="my-6 text-center text-xs text-fg-muted first:mt-0">{day.format(at)}</p>}
      <div className={`group relative flex gap-3 rounded-lg px-3 py-1 hover:bg-bg-2 ${grouped ? '' : 'mt-3'}`}>
        {grouped ? <span className="w-9 shrink-0" /> : <Avatar profile={profile} className="mt-0.5 size-9 text-sm" />}
        <div className="min-w-0 flex-1">
        {!grouped && (
          <p className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-highlight">{author}</span>
            <time dateTime={message.created_at} className="text-xs text-fg-muted">{time.format(at)}</time>
          </p>
        )}
        {message.media_path && message.media_type && message.media_width && message.media_height && (
          <Attachment path={message.media_path} type={message.media_type} width={message.media_width} height={message.media_height} author={author} />
        )}
        {draft === undefined ? (message.body || message.edited_at) && (
          <p className="text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">
            <Body text={message.body} />
            {message.edited_at && <span className="ml-2 text-xs text-fg-muted">(edited)</span>}
          </p>
        ) : (
          <div className="py-1">
            <textarea aria-label="Edit message" autoFocus value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} className="field-sizing-content block max-h-60 w-full resize-none rounded-lg border border-line bg-bg p-3 text-base focus:border-rose focus-visible:outline-none" />
            <div className="mt-1 flex gap-4">
              <button type="button" disabled={busy || (!draft.trim() && !message.media_path)} onClick={() => void save()} className={`${action} text-rose disabled:opacity-50`}>Save</button>
              <button type="button" onClick={() => setDraft(undefined)} className={action}>Cancel</button>
            </div>
          </div>
        )}
        {draft === undefined && (mine || isAdmin) && (
          // Always visible on touch screens; on hover or keyboard focus elsewhere.
          <div className="flex gap-4 pointer-fine:absolute pointer-fine:-top-4 pointer-fine:right-3 pointer-fine:rounded-lg pointer-fine:border pointer-fine:border-line pointer-fine:bg-surface pointer-fine:px-3 pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
            {mine && <button type="button" onClick={() => setDraft(message.body)} className={action}>Edit</button>}
            <button type="button" onClick={() => void remove()} className={action}>Delete</button>
          </div>
        )}
        </div>
      </div>
    </li>
  )
}
