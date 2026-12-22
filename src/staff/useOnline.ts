import { useEffect, useState } from 'react'
import { supabase } from './client'

/** Members who have the portal open right now. */
export function useOnline(me: string): ReadonlySet<string> {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set([me]))
  useEffect(() => {
    const presence = supabase.channel('online', { config: { private: true, presence: { key: me } } })
    presence
      .on('presence', { event: 'sync' }, () => setOnline(new Set([me, ...Object.keys(presence.presenceState())])))
      .subscribe((status) => { if (status === 'SUBSCRIBED') void presence.track({}) })
    return () => void supabase.removeChannel(presence)
  }, [me])
  return online
}
