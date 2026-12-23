import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Message, type Note } from './client'
import { mentions } from './text'

/**
 * What this member hasn't read yet, and the messages meant for them. Kept in the database, so it survives closing the
 * portal and follows them to other devices. Before the database script has been run again it lasts until a refresh.
 */
export function useUnread(name: string) {
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map())
  const [notes, setNotes] = useState<Note[]>([])
  const marked = useRef(new Map<string, number>())

  const load = useCallback(async () => {
    const [unread, inbox] = await Promise.all([supabase.rpc('unread', {}), supabase.rpc('inbox', {})])
    if (unread.data) setCounts(new Map(unread.data.map((u) => [u.channel_id, u.unread])))
    if (inbox.data) setNotes(inbox.data)
  }, [])
  useEffect(() => {
    const first = setTimeout(() => void load())
    const back = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', back)
    return () => { clearTimeout(first); document.removeEventListener('visibilitychange', back) }
  }, [load])

  /** A message arrived in a channel that isn't being read. */
  const arrived = useCallback((m: Message, kind: Note['kind'] | undefined) => {
    setCounts((all) => new Map(all).set(m.channel_id, (all.get(m.channel_id) ?? 0) + 1))
    if (kind) setNotes((all) => [{ id: m.id, channel_id: m.channel_id, author_id: m.author_id, body: m.body, media_type: m.media_type ?? null, created_at: m.created_at, kind, seen: false }, ...all.filter((n) => n.id !== m.id)].slice(0, 40))
  }, [])

  const seen = useCallback((channel: string, upto: number) => {
    setCounts((all) => { if (!all.has(channel)) return all; const next = new Map(all); next.delete(channel); return next })
    setNotes((all) => (all.some((n) => n.channel_id === channel && n.id <= upto && !n.seen) ? all.map((n) => (n.channel_id === channel && n.id <= upto ? { ...n, seen: true } : n)) : all))
    if ((marked.current.get(channel) ?? 0) >= upto) return
    marked.current.set(channel, upto)
    void supabase.rpc('mark_read', { channel, upto }).then(({ error }) => { if (error) marked.current.delete(channel) })
  }, [])

  // The database looks for "@name" loosely; this is the same exact check used to highlight it.
  const mine = notes.filter((n) => n.kind !== 'mention' || mentions(n.body, name))
  return { counts, notes: mine, waiting: mine.filter((n) => !n.seen), arrived, seen }
}
