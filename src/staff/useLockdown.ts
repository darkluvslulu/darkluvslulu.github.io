import { useCallback, useEffect, useState } from 'react'
import { supabase } from './client'

/** Whether an admin has locked the portal. `known` is false until the database script has been run again. */
export function useLockdown() {
  const [state, setState] = useState<{ since: string | null; by: string | null }>()
  const load = useCallback(async () => {
    const { data } = await supabase.from('site_state').select('*').maybeSingle()
    if (data) setState({ since: data.locked_at, by: data.locked_by })
  }, [])
  const known = state !== undefined
  useEffect(() => { const first = setTimeout(() => void load()); return () => clearTimeout(first) }, [load])
  useEffect(() => {
    if (!known) return
    const live = supabase.channel(`lockdown-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'site_state' }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    return () => void supabase.removeChannel(live)
  }, [known, load])
  return { known, since: state?.since ?? null, by: state?.by ?? null, load }
}
export type Lockdown = ReturnType<typeof useLockdown>
