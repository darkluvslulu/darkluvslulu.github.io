import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { ArrowUp, Paperclip, X } from 'lucide-react'
import { explain, supabase, type Channel, type Message, type Profile } from './client'
import { askBackend } from './backendFunction'
import { ACCEPT, problemWith, removeFiles, upload, type Media } from './media'
import { MessageItem } from './MessageItem'

const PAGE = 50
const MAX = 4000

/** Adds or replaces messages by id, keeping them in posting order. */
function merge(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of incoming) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

export function ChannelView({ channel, me, profiles }: { channel: Channel; me: Profile; profiles: Profile[] }) {
  const [messages, setMessages] = useState<Message[]>()
  const [hasOlder, setHasOlder] = useState(false)
  const [draft, setDraft] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  // Set before older messages are added, so the view doesn't jump.
  const heightBefore = useRef<number>(undefined)

  const page = useCallback((before?: number) => {
    const q = supabase.from('messages').select('*').eq('channel_id', channel.id)
    return (before === undefined ? q : q.lt('id', before)).order('id', { ascending: false }).limit(PAGE)
  }, [channel.id])

  useEffect(() => {
    let live = true
    const loadLatest = async () => {
      const { data, error: failed } = await page()
      if (!live) return
      if (failed) return setError(explain(failed))
      setError('')
      const newest = data[0]?.id ?? 0
      // Start again from the server's copy (edits and deletions may have been missed while
      // offline), keeping only what arrived live after this page was read.
      setMessages((current) => merge(data, (current ?? []).filter((m) => m.id > newest)))
      setHasOlder(data.length === PAGE)
    }
    const upsert = ({ new: m }: { new: Message }) => setMessages((current) => merge(current ?? [], [m]))
    const filter = `channel_id=eq.${channel.id}`
    const changes = supabase
      .channel(`messages-${crypto.randomUUID()}`)
      .on<Message>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, upsert)
      .on<Message>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter }, ({ new: m }) =>
        setMessages((current) => current?.map((x) => (x.id === m.id ? m : x))))
      // Deletions can't be filtered by channel; they carry only the message id.
      .on<Message>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old }) =>
        setMessages((current) => current?.filter((x) => x.id !== old.id)))
      // Also runs after every reconnect.
      .subscribe((status) => { if (status === 'SUBSCRIBED') void loadLatest() })
    void loadLatest()
    return () => { live = false; void supabase.removeChannel(changes) }
  }, [channel.id, page])

  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    if (heightBefore.current !== undefined) {
      el.scrollTop += el.scrollHeight - heightBefore.current
      heightBefore.current = undefined
    } else if (atBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  // Stay at the newest message when the list shrinks, e.g. when a phone keyboard opens.
  useEffect(() => {
    const el = list.current
    if (!el) return
    const observer = new ResizeObserver(() => { if (atBottom.current) el.scrollTop = el.scrollHeight })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const loadOlder = async () => {
    const { data, error: failed } = await page(messages?.[0]?.id)
    if (failed) return setError(explain(failed))
    heightBefore.current = list.current?.scrollHeight
    setMessages((current) => merge(current ?? [], data))
    setHasOlder(data.length === PAGE)
  }

  const send = async () => {
    const body = draft.trim()
    if ((!body && files.length === 0) || sending) return
    setSending(true)
    setError('')
    // Each file is its own message; the text goes with the first. Whatever fails stays in the box.
    if (files.length === 0) await post(body)
    for (const [i, file] of files.entries()) {
      const sent = await upload(file, me.id)
      if ('error' in sent) { setError(sent.error); break }
      if (!(await post(i === 0 ? body : '', sent.media))) { await removeFiles([sent.media.media_path ?? '']); break }
      setFiles((current) => current.filter((f) => f !== file))
    }
    setSending(false)
  }

  const post = async (body: string, media?: Media): Promise<boolean> => {
    const { data, error: failed } = await supabase.from('messages').insert({ channel_id: channel.id, body, ...media }).select().single()
    if (failed) { setError(explain(failed)); return false }
    atBottom.current = true
    setMessages((current) => merge(current ?? [], [data]))
    void askBackend({ action: 'message', message_id: data.id }) // tells members who aren't here
    if (body) setDraft((d) => (d.trim() === body ? '' : d))
    return true
  }

  const attach = (incoming: File[]) => {
    const problems = incoming.map(problemWith).filter(Boolean)
    setError(problems[0] ?? '')
    setFiles((current) => [...current, ...incoming.filter((f) => !problemWith(f))].slice(0, 10))
  }
  const onPaste = (e: ClipboardEvent) => {
    const pasted = [...e.clipboardData.files]
    if (pasted.length === 0) return
    e.preventDefault()
    attach(pasted)
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    attach([...e.dataTransfer.files])
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void send()
    }
  }

  const people = new Map(profiles.map((p) => [p.id, p]))
  return (
    <>
      <div
        ref={list}
        onScroll={(e) => { const t = e.currentTarget; atBottom.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80 }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6"
      >
        {hasOlder && <button type="button" onClick={() => void loadOlder()} className="mx-auto mb-6 block min-h-11 text-xs text-rose hover:text-fg">Load older messages</button>}
        {messages === undefined && !error && <p role="status" className="text-sm text-fg-muted">Loading messages…</p>}
        {messages?.length === 0 && <p className="text-sm text-fg-muted">Nothing here yet. Say hello.</p>}
        <ol role="log" aria-label={`Messages in ${channel.name}`}>
          {messages?.map((m, i) => (
            <MessageItem
              key={m.id}
              message={m}
              previous={messages[i - 1]}
              profile={m.author_id ? people.get(m.author_id) : undefined}
              mine={m.author_id === me.id}
              isAdmin={me.role === 'admin'}
              onEdited={(next) => setMessages((current) => current?.map((x) => (x.id === next.id ? next : x)))}
              onDeleted={() => setMessages((current) => current?.filter((x) => x.id !== m.id))}
              onError={setError}
            />
          ))}
        </ol>
      </div>
      <form
        onSubmit={(e) => { e.preventDefault(); void send() }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true) } }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className="shrink-0 px-4 pb-4 md:px-6 md:pb-6">
        {error && <p role="alert" className="mb-3 text-sm text-[#e8b4b4]">{error}</p>}
        {files.length > 0 && (
          <ul aria-label="Files to send" className="mb-3 flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.lastModified}-${i}`} className="flex max-w-full items-center gap-2 rounded-lg border border-line bg-bg-2 pl-3 text-xs">
                <span className="truncate">{f.name}</span>
                <span className="shrink-0 text-fg-muted">{f.size < 1e6 ? `${Math.ceil(f.size / 1e3)} KB` : `${(f.size / 1e6).toFixed(1)} MB`}</span>
                <button type="button" disabled={sending} aria-label={`Remove ${f.name}`} onClick={() => setFiles((current) => current.filter((x) => x !== f))} className="grid size-9 shrink-0 place-items-center text-fg-muted hover:text-fg disabled:opacity-40"><X aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
              </li>
            ))}
          </ul>
        )}
        {sending && files.length > 0 && <p role="status" className="mb-3 text-xs text-fg-muted">Uploading… keep this page open.</p>}
        <div className={`flex items-end gap-2 rounded-card border bg-bg-2 p-2 focus-within:border-rose-2 ${dragging ? 'border-rose' : 'border-line'}`}>
          <input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { attach([...(e.target.files ?? [])]); e.target.value = '' }} />
          <button type="button" aria-label="Add pictures or videos" disabled={sending} onClick={() => picker.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-full text-fg-muted hover:text-fg disabled:opacity-40">
            <Paperclip aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </button>
          <label htmlFor="message" className="sr-only">Message #{channel.name}</label>
          <textarea
            id="message"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            maxLength={MAX}
            rows={1}
            placeholder={`Message #${channel.name}`}
            className="field-sizing-content max-h-48 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base text-fg placeholder:text-fg-muted/70 focus-visible:outline-none"
          />
          <button type="submit" aria-label="Send" disabled={(!draft.trim() && files.length === 0) || sending} className="grid size-11 shrink-0 place-items-center rounded-full bg-fg text-bg hover:bg-highlight disabled:opacity-30">
            <ArrowUp aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </button>
        </div>
      </form>
    </>
  )
}
