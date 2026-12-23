import { useCallback, useEffect, useState } from 'react'
import { explain, supabase, type Report } from './client'

/** What members have reported; admins only. */
export function useReports(isAdmin: boolean) {
  const [reports, setReports] = useState<Report[]>()
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(100)
    setError(failed ? explain(failed) : '')
    if (data) setReports(data)
  }, [])
  useEffect(() => {
    if (!isAdmin) return
    const live = supabase.channel(`reports-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => void load())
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
    reports, error, open: reports?.filter((r) => r.status === 'open').length ?? 0,
    settle: (r: Report) => run(supabase.from('reports').update({ status: r.status === 'open' ? 'closed' : 'open' }).eq('id', r.id)),
    remove: (r: Report) => run(supabase.from('reports').delete().eq('id', r.id)),
  }
}
export type Reports = ReturnType<typeof useReports>
