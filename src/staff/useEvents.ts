import { useCallback, useEffect, useState } from 'react'
import { explain, supabase, type Going, type Happening } from './client'

/** Events that haven't finished: up to three hours after they start. */
export function useEvents(me: string) {
  const [events, setEvents] = useState<Happening[]>()
  const [going, setGoing] = useState<Going[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('events').select('*').gte('starts_at', new Date(Date.now() - 3 * 3600_000).toISOString()).order('starts_at').limit(50)
    setError(failed ? explain(failed) : '')
    if (!data) return
    setEvents(data)
    if (data.length === 0) return
    const people = await supabase.from('event_going').select('*').in('event_id', data.map((e) => e.id))
    if (people.data) setGoing(people.data)
  }, [])
  useEffect(() => {
    const live = supabase.channel(`events-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_going' }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    const first = setTimeout(() => void load())
    return () => { clearTimeout(first); void supabase.removeChannel(live) }
  }, [load])

  const run = async (work: PromiseLike<{ error: { code?: string; message: string } | null }>) => {
    const { error: failed } = await work
    if (failed) setError(explain(failed))
    else await load()
    return !failed
  }
  return {
    events, going, error,
    add: (e: Pick<Happening, 'title' | 'details' | 'starts_at' | 'audience'>) => run(supabase.from('events').insert(e)),
    remove: (id: string) => run(supabase.from('events').delete().eq('id', id)),
    attend: (id: string, yes: boolean) => run(yes ? supabase.from('event_going').insert({ event_id: id }) : supabase.from('event_going').delete().eq('event_id', id).eq('user_id', me)),
  }
}
export type Events = ReturnType<typeof useEvents>
