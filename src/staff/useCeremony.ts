import { useCallback, useEffect, useRef, useState } from 'react'
import { explain, supabase, type Application, type CeremonyRules, type Vote } from './client'

/** Applications and votes, for staff. `rules` stays undefined until the database script has been run again. */
export function useCeremony(enabled: boolean, me: string, onNew: (applicant: string) => void) {
  const [rules, setRules] = useState<CeremonyRules>()
  const [applications, setApplications] = useState<Application[]>([])
  const [votes, setVotes] = useState<Vote[]>([])
  const known = useRef<Set<string>>(undefined)
  const tell = useRef(onNew)
  useEffect(() => { tell.current = onNew })

  const load = useCallback(async () => {
    const [r, a, v] = await Promise.all([
      supabase.from('ceremony').select('questions, votes_needed').maybeSingle(),
      supabase.from('applications').select('user_id, answers, status, yes, created_at, discord, invited_at').order('created_at'),
      supabase.from('application_votes').select('*'),
    ])
    if (!r.data || !a.data || !v.data) return
    setRules(r.data)
    setApplications(a.data)
    setVotes(v.data)
    const open = new Set(a.data.filter((x) => x.status === 'open').map((x) => x.user_id))
    if (known.current) for (const id of open) if (!known.current.has(id)) tell.current(id)
    known.current = open
  }, [])
  useEffect(() => {
    if (!enabled) return
    const first = setTimeout(() => void load())
    return () => clearTimeout(first)
  }, [enabled, load])
  // Only once the tables are there: a database without them would refuse the subscription.
  const ready = enabled && rules !== undefined
  useEffect(() => {
    if (!ready) return
    const again = () => void load()
    let live = supabase.channel(`ceremony-${crypto.randomUUID()}`)
    for (const table of ['ceremony', 'applications', 'application_votes']) live = live.on('postgres_changes', { event: '*', schema: 'public', table }, again)
    live.subscribe((status) => { if (status === 'SUBSCRIBED') again() })
    return () => void supabase.removeChannel(live)
  }, [ready, load])

  const done = async (error: { code?: string; message: string } | null) => {
    await load()
    // Someone else's vote or an admin's decision can get there first.
    return error ? (error.code === 'P0002' ? 'This one has just been decided.' : explain(error)) : ''
  }
  const open = applications.filter((a) => a.status === 'open')
  return {
    rules, applications, votes, open,
    toInvite: applications.filter((a) => a.status === 'accepted' && !a.invited_at),
    mine: open.filter((a) => !votes.some((v) => v.user_id === a.user_id && v.voter_id === me)).length,
    vote: async (applicant: string, in_favour: boolean | null) => done((await supabase.rpc('vote', { applicant, in_favour })).error),
    accept: async (applicant: string) => done((await supabase.rpc('accept_application', { applicant })).error),
    invited: async (applicant: string) => done((await supabase.rpc('mark_invited', { applicant })).error),
    close: async (applicant: string, try_again: boolean) => done((await supabase.rpc('close_application', { applicant, try_again })).error),
    save: async (new_questions: string[], new_votes: number) => done((await supabase.rpc('set_ceremony', { new_questions, new_votes })).error),
  }
}
export type Ceremony = ReturnType<typeof useCeremony>
