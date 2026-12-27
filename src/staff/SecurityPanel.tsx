import { useCallback, useEffect, useRef, useState } from 'react'
import { buttonClass } from '../lib/button'
import { askBackend } from './backendFunction'
import { explain, supabase, type LogLine, type Profile } from './client'
import type { Lockdown } from './useLockdown'
import { Dialog, ErrorNote, linkButton, Pane, quietButton } from './ui'

/** For admins: the lockdown switch, and what admins have done. */
export function SecurityPanel({ lockdown, people }: { lockdown: Lockdown; people: ReadonlyMap<string, Profile> }) {
  return (
    <Pane>
      {lockdown.known ? <><LockdownSwitch lockdown={lockdown} people={people} /><AdminLog /></> : <p className="text-fg-muted">This needs the latest database script. Run it in Supabase, then refresh.</p>}
    </Pane>
  )
}

function LockdownSwitch({ lockdown, people }: { lockdown: Lockdown; people: ReadonlyMap<string, Profile> }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const on = lockdown.since !== null

  const emptyCalls = async () => {
    const answer = await askBackend({ action: 'empty-calls' })
    setError('data' in answer ? '' : answer.status === 400 ? 'The lockdown is on, but people already in a call are still there. The server function in Supabase needs updating.' : 'The lockdown is on, but the call server couldn’t be reached, so people may still be in calls.')
  }
  const set = async (locked: boolean) => {
    setBusy(true)
    const { error: failed } = await supabase.rpc('set_lockdown', { locked })
    if (failed) setError(explain(failed))
    else if (locked) await emptyCalls()
    else setError('')
    await lockdown.load()
    setBusy(false)
    setAsking(false)
  }
  return (
    <section>
      <h2 className="mb-3 text-xl">Lockdown</h2>
      <p className="max-w-prose text-sm text-fg-muted">
        {on
          ? `On since ${new Date(lockdown.since ?? 0).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}${lockdown.by && people.has(lockdown.by) ? `, turned on by ${people.get(lockdown.by)?.display_name}` : ''}. Only admins can write, call or change anything.`
          : 'For a raid or a stolen account. Everyone except admins can only read until you turn it off.'}
      </p>
      <ErrorNote className="mt-4">{error}</ErrorNote>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        {on
          ? <button type="button" disabled={busy} onClick={() => void set(false)} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'One moment…' : 'End lockdown'}</button>
          : <button type="button" onClick={() => setAsking(true)} aria-haspopup="dialog" className={buttonClass('secondary')}>Lock everything down</button>}
        {on && error && <button type="button" disabled={busy} onClick={() => void emptyCalls()} className={linkButton}>Try emptying the calls again</button>}
      </div>
      {asking && (
        <Dialog title="Lock everything down?" onClose={() => setAsking(false)}>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg-muted">
            <li>Nobody but admins can send messages, react, upload or start calls.</li>
            <li>Everyone except admins is taken out of calls.</li>
            <li>New people can’t create an account.</li>
            <li>People can still read, and still report a problem.</li>
          </ul>
          <div className="mt-6 flex items-center gap-5">
            <button type="button" disabled={busy} onClick={() => void set(true)} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Locking…' : 'Lock it down'}</button>
            <button type="button" onClick={() => setAsking(false)} className={quietButton}>Cancel</button>
          </div>
        </Dialog>
      )}
    </section>
  )
}

const PAGE = 50
/** What happened, in words. The names of actions come from supabase/setup.sql. */
function words({ action, target, detail }: LogLine): string {
  const more = detail && ` (${detail})`
  switch (action) {
    case 'access-given': return `gave ${target} access as ${detail}`
    case 'voted-in': return `cast the vote that accepted ${target} into SORA (${detail})`
    case 'accepted': return `accepted ${target} into SORA`
    case 'invited': return `sent ${target} a SORA invite`
    case 'turned-down': return `turned ${target} down`
    case 'try-again': return `let ${target} apply again`
    case 'ceremony': return `changed the ceremony: ${detail}`
    case 'access-removed': return `removed ${target}’s access`
    case 'role': return `changed ${target}’s access: ${detail}`
    case 'paused': return `paused ${target} for ${detail}`
    case 'pause-ended': return `ended ${target}’s pause`
    case 'place': return `changed ${target}’s place in the directory${more}`
    case 'account-deleted': return `deleted ${target}’s account`
    case 'channel-added': return `added #${target}, open to ${detail}`
    case 'channel-deleted': return `deleted #${target}`
    case 'channel-access': return `changed who can open #${target}: ${detail}`
    case 'channel-changed': return `edited #${target}${more}`
    case 'let-in': return `let ${target} into #${detail}`
    case 'taken-out': return `took ${target} out of #${detail}`
    case 'message-deleted': return `deleted a message by ${target} in #${detail}`
    case 'announced': return `posted an announcement: ${target}`
    case 'announcement-deleted': return `deleted an announcement: ${target}`
    case 'news-posted': return `posted on the website: ${target}`
    case 'news-changed': return `edited website news: ${target}`
    case 'news-deleted': return `deleted website news: ${target}`
    case 'enquiry-deleted': return 'deleted a website message'
    case 'report-closed': return `closed a report about ${target}${more}`
    case 'report-reopened': return `reopened a report about ${target}${more}`
    case 'report-deleted': return `deleted a report about ${target}${more}`
    case 'lockdown-on': return 'turned on the lockdown'
    case 'lockdown-off': return 'ended the lockdown'
    default: return `${action} ${target}${more}`
  }
}

function AdminLog() {
  const [lines, setLines] = useState<LogLine[]>()
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const size = useRef(PAGE)
  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('admin_log').select('*').order('id', { ascending: false }).limit(size.current)
    setError(failed ? explain(failed) : '')
    if (data) { setLines(data); setMore(data.length === size.current) }
  }, [])
  useEffect(() => {
    const live = supabase.channel(`log-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_log' }, () => void load())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    const first = setTimeout(() => void load())
    return () => { clearTimeout(first); void supabase.removeChannel(live) }
  }, [load])
  return (
    <section className="mt-14">
      <h2 className="mb-3 text-xl">Admin log</h2>
      <p className="mb-5 max-w-prose text-sm text-fg-muted">What admins have done. Nobody can edit or delete it here, admins included.</p>
      <ErrorNote className="mb-4">{error}</ErrorNote>
      {lines?.length === 0 && <p className="text-sm text-fg-muted">Nothing yet.</p>}
      <ol className="divide-y divide-line">
        {lines?.map((l) => (
          <li key={l.id} className="flex flex-col gap-x-6 gap-y-0.5 py-3 text-sm sm:flex-row sm:items-baseline">
            <p className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="font-medium">{l.actor}</span> <span className="text-fg-muted">{words(l)}</span></p>
            <time dateTime={l.created_at} className="shrink-0 text-xs text-fg-muted tabular-nums">{new Date(l.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
          </li>
        ))}
      </ol>
      {more && <button type="button" onClick={() => { size.current += PAGE; void load() }} className={`${linkButton} mt-3`}>Show older</button>}
    </section>
  )
}
