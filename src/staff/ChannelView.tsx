import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { ArrowUp, ChevronDown, Paperclip, Pin, X } from 'lucide-react'
import { explain, isPaused, preview, supabase, type Channel, type Message, type Profile, type Reaction } from './client'
import { tellOthers } from './backendFunction'
import { ACCEPT, problemWith, removeFiles, upload, type Media } from './media'
import { MessageItem } from './MessageItem'
import { MentionBox } from './MentionBox'
import { mentionAt, mentionMatches } from './text'
import { useTyping } from './useTyping'

const PAGE = 50
const MAX = 4000
/** Unsent text per member and channel, kept while the portal is open. */
const drafts = new Map<string, string>()

export interface Target { id: number }

/** Adds or replaces messages by id, keeping them in posting order. */
function merge(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of incoming) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

export function ChannelView({ channel, label, me, locked, profiles, target, onSeen, onReport }: { channel: Channel; label: string; me: Profile; locked: boolean; profiles: Profile[]; target: Target | undefined; onSeen: (channel: string, upto: number) => void; onReport?: ((m: Message) => void) | undefined }) {
  const [messages, setMessages] = useState<Message[]>()
  const [hasOlder, setHasOlder] = useState(false)
  const draftKey = `${me.id}/${channel.id}`
  const [draft, setDraft] = useState(() => drafts.get(draftKey) ?? '')
  const [opened] = useState(() => Date.now())
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [quoted, setQuoted] = useState<ReadonlyMap<number, Message>>(new Map())
  const [pins, setPins] = useState<Message[]>([])
  const [showPins, setShowPins] = useState(false)
  const [replyTo, setReplyTo] = useState<Message>()
  const [jump, setJump] = useState<Target>()
  const [caret, setCaret] = useState(0)
  const [picked, setPicked] = useState(0)
  const [noMentions, setNoMentions] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const { typing, tell } = useTyping(channel.id, me.id)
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

  const loadReactions = useCallback(async (ids: number[], fresh = false) => {
    const { data } = await supabase.from('reactions').select('*').in('message_id', ids)
    if (data) setReactions((all) => [...(fresh ? [] : all.filter((r) => !ids.includes(r.message_id))), ...data])
  }, [])
  const loadPins = useCallback(async () => {
    const { data } = await supabase.from('messages').select('*').eq('channel_id', channel.id).not('pinned_at', 'is', null).order('pinned_at', { ascending: false }).limit(50)
    if (data) setPins(data)
  }, [channel.id])

  // Apart from the messages, so that those stay live even where the database is not up to date yet.
  useEffect(() => {
    const live = supabase
      .channel(`reactions-${crypto.randomUUID()}`)
      .on<Reaction>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reactions' }, ({ new: r }) => setReactions((all) => [...all.filter((x) => x.id !== r.id), r]))
      .on<Reaction>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'reactions' }, ({ old }) => setReactions((all) => all.filter((x) => x.id !== old.id)))
      .subscribe()
    return () => void supabase.removeChannel(live)
  }, [])

  // Replies to messages further back than what is loaded.
  const asked = useRef(new Set<number>())
  useEffect(() => {
    const loaded = new Set(messages?.map((m) => m.id))
    const missing = [...new Set(messages?.flatMap((m) => (m.reply_to && !loaded.has(m.reply_to) && !asked.current.has(m.reply_to) ? [m.reply_to] : [])))]
    if (missing.length === 0) return
    for (const id of missing) asked.current.add(id)
    void supabase.from('messages').select('*').in('id', missing).then(({ data }) => {
      if (data) setQuoted((q) => new Map([...q, ...data.map((m) => [m.id, m] as const)]))
    })
  }, [messages])

  useEffect(() => { if (draft) drafts.set(draftKey, draft); else drafts.delete(draftKey) }, [draftKey, draft])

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
      void loadReactions(data.map((m) => m.id), true)
      void loadPins()
    }
    const upsert = ({ new: m }: { new: Message }) => setMessages((current) => merge(current ?? [], [m]))
    const filter = `channel_id=eq.${channel.id}`
    const changes = supabase
      .channel(`messages-${crypto.randomUUID()}`)
      .on<Message>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, upsert)
      .on<Message>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter }, ({ new: m }) => {
        setMessages((current) => current?.map((x) => (x.id === m.id ? m : x)))
        void loadPins()
      })
      // Deletions can't be filtered by channel; they carry only the message id.
      .on<Message>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old }) => {
        setMessages((current) => current?.filter((x) => x.id !== old.id))
        setPins((current) => current.filter((x) => x.id !== old.id))
      })
      // Also runs after every reconnect.
      .subscribe((status) => { if (status === 'SUBSCRIBED') void loadLatest() })
    void loadLatest()
    return () => { live = false; void supabase.removeChannel(changes) }
  }, [channel.id, page, loadReactions, loadPins])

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
    void loadReactions(data.map((m) => m.id))
  }

  /** Shows a message, loading everything between it and the newest if needed. */
  const jumpTo = useCallback(async (id: number, loaded: boolean) => {
    if (!loaded) {
      const { data, error: failed } = await supabase.from('messages').select('*').eq('channel_id', channel.id).gte('id', id).order('id', { ascending: false }).limit(1000)
      if (failed) return setError(explain(failed))
      if (data.at(-1)?.id !== id) return setError(data.length === 1000 ? 'That message is too far back to jump to.' : 'That message has been deleted.')
      atBottom.current = false
      setMessages((current) => merge(current ?? [], data))
      setHasOlder(true)
      for (let i = 0; i < data.length; i += 200) void loadReactions(data.slice(i, i + 200).map((m) => m.id))
    }
    atBottom.current = false
    setJump({ id })
  }, [channel.id, loadReactions])
  const jumpWithin = (id: number) => { setShowPins(false); void jumpTo(id, messages?.some((m) => m.id === id) ?? false) }

  // Opened from the search results.
  const ready = messages !== undefined
  // Read as soon as it's on screen.
  const newest = messages?.at(-1)?.id
  useEffect(() => {
    if (newest === undefined) return
    const look = () => { if (document.visibilityState === 'visible' && document.hasFocus()) onSeen(channel.id, newest) }
    look()
    window.addEventListener('focus', look)
    return () => window.removeEventListener('focus', look)
  }, [channel.id, newest, onSeen])
  const paused = isPaused(me)
  const closed = locked && me.role !== 'admin' ? 'An admin has locked the portal for now. You can still read.' : channel.announce && me.role !== 'admin' ? 'Only admins write here.' : paused && me.muted_until ? `An admin has paused your messages until ${new Date(me.muted_until).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.` : ''
  useEffect(() => {
    if (!target || !ready) return
    const start = setTimeout(() => void jumpTo(target.id, false))
    return () => clearTimeout(start)
  }, [target, ready, jumpTo])
  useEffect(() => {
    if (!jump) return
    document.getElementById(`message-${jump.id}`)?.scrollIntoView({ block: 'center' })
    const fade = setTimeout(() => setJump(undefined), 2500)
    return () => clearTimeout(fade)
  }, [jump])

  const react = async (m: Message, emoji: string) => {
    const own = reactions.find((x) => x.message_id === m.id && x.user_id === me.id && x.emoji === emoji)
    const { error: failed } = own
      ? await supabase.from('reactions').delete().eq('id', own.id)
      : await supabase.from('reactions').insert({ message_id: m.id, emoji })
    if (failed) return setError(explain(failed))
    setError('')
    await loadReactions([m.id])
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
    const { data, error: failed } = await supabase.from('messages').insert({ channel_id: channel.id, body, ...media, ...(replyTo && { reply_to: replyTo.id }) }).select().single()
    if (failed) { setError(explain(failed)); return false }
    atBottom.current = true
    setMessages((current) => merge(current ?? [], [data]))
    void tellOthers({ message_id: data.id }, channel, profiles) // tells members who aren't here
    setReplyTo(undefined)
    tell(true)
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

  const at = noMentions || channel.dm_a ? undefined : mentionAt(draft, caret)
  const names = at ? mentionMatches(at.query, profiles, me.id) : []
  const active = Math.min(picked, names.length - 1)
  const mention = (name: string) => {
    if (!at) return
    const text = `${draft.slice(0, at.start)}@${name} `
    setDraft(text + draft.slice(caret))
    setCaret(text.length)
    requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(text.length, text.length) })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (names.length > 0 && !e.nativeEvent.isComposing) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
      const name = names[active]
      if (step) { e.preventDefault(); return setPicked((active + step + names.length) % names.length) }
      if ((e.key === 'Enter' || e.key === 'Tab') && name) { e.preventDefault(); return mention(name) }
      if (e.key === 'Escape') return setNoMentions(true)
    } else if (e.key === 'Escape') setReplyTo(undefined)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void send()
    }
  }

  const people = new Map(profiles.map((p) => [p.id, p]))
  const byId = new Map([...quoted, ...(messages ?? []).map((m) => [m.id, m] as const)])
  const nameOf = (id: string | null) => (id && people.get(id)?.display_name) ?? 'Someone'
  const writers = typing.map(nameOf)
  return (
    <>
      {pins.length > 0 && (
        <div className="relative shrink-0 border-b border-line">
          <button type="button" aria-expanded={showPins} onClick={() => setShowPins(!showPins)} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-xs text-fg-muted hover:text-fg md:px-6">
            <Pin aria-hidden="true" className="size-3.5 shrink-0 text-accent" strokeWidth={1.75} />
            <span className="shrink-0">{pins.length} pinned</span>
            {!showPins && pins[0] && <span className="min-w-0 truncate">· {preview(pins[0])}</span>}
            <ChevronDown aria-hidden="true" className={`ml-auto size-4 shrink-0 ${showPins ? 'rotate-180' : ''}`} strokeWidth={1.5} />
          </button>
          {showPins && (
            <ul className="absolute inset-x-0 top-full z-10 max-h-72 overflow-y-auto border-b border-line bg-bg-2 p-2 shadow-card">
              {pins.map((m) => (
                <li key={m.id}><button type="button" onClick={() => jumpWithin(m.id)} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface md:px-4"><span className="block text-xs font-medium text-highlight">{nameOf(m.author_id)}</span><span className="line-clamp-2 [overflow-wrap:anywhere]">{preview(m)}</span></button></li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div
        ref={list}
        onScroll={(e) => { const t = e.currentTarget; atBottom.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80 }}
        className="min-h-0 flex-1 overflow-y-auto px-1 py-4 md:px-3"
      >
        {hasOlder && <button type="button" onClick={() => void loadOlder()} className="mx-auto mb-6 block min-h-11 text-xs text-accent hover:text-fg">Load older messages</button>}
        {messages === undefined && !error && <p role="status" className="text-sm text-fg-muted">Loading messages…</p>}
        {messages?.length === 0 && <p className="px-3 text-sm text-fg-muted">Nothing here yet. Say hello.</p>}
        <ol role="log" aria-label={`Messages in ${label}`}>
          {messages?.map((m, i) => (
            <MessageItem
              key={m.id}
              message={m}
              previous={messages[i - 1]}
              people={people}
              me={me}
              parent={m.reply_to ? byId.get(m.reply_to) : undefined}
              reactions={reactions.filter((x) => x.message_id === m.id)}
              flash={jump?.id === m.id}
              fresh={Date.parse(m.created_at) > opened}
              canDelete={m.author_id === me.id || (me.role === 'admin' && !channel.dm_a)}
              onReply={() => { setReplyTo(m); box.current?.focus() }}
              onJump={jumpWithin}
              onReact={(emoji) => void react(m, emoji)}
              onEdited={(next) => { setMessages((current) => current?.map((x) => (x.id === next.id ? next : x))); void loadPins() }}
              onDeleted={() => setMessages((current) => current?.filter((x) => x.id !== m.id))}
              onError={setError}
              onReport={onReport && (() => onReport(m))}
            />
          ))}
        </ol>
      </div>
      {closed ? <p className="shrink-0 border-t border-line px-6 py-4 text-sm text-fg-muted">{closed}</p> : <form
        onSubmit={(e) => { e.preventDefault(); void send() }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true) } }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className="shrink-0 px-4 pb-2 md:px-6 md:pb-3">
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
        {replyTo && (
          <p className="mb-2 flex items-center gap-2 rounded-lg bg-bg-2 pl-3 text-xs text-fg-muted">
            <span className="min-w-0 flex-1 truncate">Replying to <span className="font-medium text-highlight">{nameOf(replyTo.author_id)}</span> · {preview(replyTo)}</span>
            <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(undefined)} className="grid size-9 shrink-0 place-items-center hover:text-fg"><X aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
          </p>
        )}
        <div className={`relative flex items-end gap-2 rounded-card border bg-bg-2 p-1.5 focus-within:border-accent ${dragging ? 'border-accent' : 'border-edge'}`}>
          {names.length > 0 && <MentionBox names={names} active={active} onPick={mention} />}
          <input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { attach([...(e.target.files ?? [])]); e.target.value = '' }} />
          <button type="button" aria-label="Add pictures or videos" disabled={sending} onClick={() => picker.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-full text-fg-muted hover:text-fg disabled:opacity-40">
            <Paperclip aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </button>
          <label htmlFor="message" className="sr-only">Message {label}</label>
          <textarea
            id="message"
            ref={box}
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setCaret(e.target.selectionStart); setPicked(0); setNoMentions(false); tell(!e.target.value) }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onBlur={() => setNoMentions(true)}
            onFocus={() => setNoMentions(false)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            maxLength={MAX}
            rows={1}
            placeholder={`Message ${label}`}
            aria-autocomplete="list"
            aria-controls={names.length > 0 ? 'mention-list' : undefined}
            aria-activedescendant={names.length > 0 ? `mention-${active}` : undefined}
            className="field-sizing-content max-h-48 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base text-fg placeholder:text-fg-muted/70 focus-visible:outline-none"
          />
          <button type="submit" aria-label="Send" disabled={(!draft.trim() && files.length === 0) || sending} className="grid size-11 shrink-0 place-items-center rounded-full bg-fg text-bg hover:bg-highlight disabled:opacity-30">
            <ArrowUp aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <p role="status" className="mt-1 h-5 truncate px-3 text-xs leading-5 text-fg-muted">{writers.length > 0 && (writers.length > 3 ? 'Several people are typing…' : `${writers.join(', ')} ${writers.length > 1 ? 'are' : 'is'} typing…`)}</p>
      </form>}
    </>
  )
}
