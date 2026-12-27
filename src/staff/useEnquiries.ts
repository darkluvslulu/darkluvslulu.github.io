import { useCallback, useEffect, useRef, useState } from 'react'
import { explain, supabase, type Enquiry } from './client'

/** Messages from the website's contact form; admins only. */
export function useEnquiries(isAdmin: boolean, onNew: (e: Enquiry) => void) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>()
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('enquiries').select('*').order('created_at', { ascending: false }).limit(200)
    setError(failed ? explain(failed) : '')
    if (data) setEnquiries(data)
  }, [])
  // The subscription outlasts each render, so it reaches the newest handler through this.
  const latest = useRef(onNew)
  useEffect(() => { latest.current = onNew })
  useEffect(() => {
    if (!isAdmin) return
    const live = supabase.channel(`enquiries-${crypto.randomUUID()}`)
      .on<Enquiry>('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, (change) => {
        if (change.eventType === 'INSERT') latest.current(change.new)
        void load()
      })
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    const first = setTimeout(() => void load())
    return () => { clearTimeout(first); void supabase.removeChannel(live) }
  }, [isAdmin, load])
  const run = async (work: PromiseLike<{ error: { code?: string; message: string } | null }>) => {
    const { error: failed } = await work
    if (failed) setError(explain(failed))
    else await load()
  }
  return {
    enquiries, error, open: enquiries?.filter((e) => e.status === 'open').length ?? 0,
    settle: (e: Enquiry) => run(supabase.from('enquiries').update({ status: e.status === 'open' ? 'closed' : 'open' }).eq('id', e.id)),
    remove: (e: Enquiry) => run(supabase.from('enquiries').delete().eq('id', e.id)),
  }
}
export type Enquiries = ReturnType<typeof useEnquiries>
