import { useState, type FormEvent } from 'react'
import { TextAreaField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { explain, supabase, type Profile } from './client'
import { ago } from './text'
import type { Reports } from './useReports'
import { Dialog, ErrorNote, linkButton, Pane, quietButton } from './ui'

export type ReportAbout = { member: string } | { message: number }

export function ReportDialog({ about, name, onClose }: { about: ReportAbout; name: string; onClose: () => void }) {
  const [error, setError] = useState('')
  const [state, setState] = useState<'busy' | 'sent'>()
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const why = String(new FormData(e.currentTarget).get('reason')).trim()
    if (!why) return setError('Say briefly what’s wrong.')
    setState('busy')
    const { error: failed } = await supabase.rpc('report', { about_member: 'member' in about ? about.member : null, about_message: 'message' in about ? about.message : null, why })
    setError(failed ? explain(failed) : '')
    setState(failed ? undefined : 'sent')
  }
  return (
    <Dialog title={'message' in about ? `Report ${name}’s message` : `Report ${name}`} onClose={onClose}>
      {state === 'sent'
        ? <><p role="status" className="text-fg-muted">Sent. An admin will look at it.</p><button type="button" onClick={onClose} className={`${buttonClass()} mt-6`}>Done</button></>
        : (
          <form onSubmit={(e) => void send(e)} className="space-y-5">
            <p className="text-sm text-fg-muted">Admins will see your name and what you write{'message' in about && ', with a copy of the message'}. {name} won’t be told.</p>
            <TextAreaField label="What’s wrong?" name="reason" maxLength={500} rows={4} required autoFocus />
            <ErrorNote>{error}</ErrorNote>
            <button type="submit" disabled={state === 'busy'} className={`${buttonClass()} disabled:opacity-60`}>{state === 'busy' ? 'Sending…' : 'Send report'}</button>
          </form>
        )}
    </Dialog>
  )
}

export function ReportsPanel({ store, people, onProfile }: { store: Reports; people: ReadonlyMap<string, Profile>; onProfile: (id: string) => void }) {
  const name = (id: string | null) => (id && people.get(id)?.display_name) ?? 'Former member'
  return (
    <Pane>
      <ErrorNote className="mb-4">{store.error}</ErrorNote>
      {store.reports?.length === 0 && <p className="text-fg-muted">No reports. When a member reports someone, it appears here for admins only.</p>}
      <ul className="divide-y divide-line">
        {store.reports?.map((r) => (
          <li key={r.id} className={`py-5 ${r.status === 'closed' ? 'opacity-60' : ''}`}>
            <p className="text-sm"><span className="font-medium">{name(r.reporter_id)}</span> <span className="text-fg-muted">reported</span> <span className="font-medium">{name(r.member_id)}</span> <span className="text-xs text-fg-muted">{ago(r.created_at)}{r.status === 'closed' && ', closed'}</span></p>
            <p className="mt-2 text-sm [overflow-wrap:anywhere] whitespace-pre-line">{r.reason}</p>
            {r.excerpt && <blockquote className="mt-3 rounded-control bg-surface px-3.5 py-2.5 text-sm text-fg-muted [overflow-wrap:anywhere] whitespace-pre-line">{r.excerpt}</blockquote>}
            <div className="mt-1 flex gap-4">
              <button type="button" onClick={() => void store.settle(r)} className={linkButton}>{r.status === 'open' ? 'Close report' : 'Reopen'}</button>
              {r.member_id && <button type="button" onClick={() => r.member_id && onProfile(r.member_id)} className={quietButton}>View profile</button>}
              <button type="button" onClick={() => { if (window.confirm('Delete this report?')) void store.remove(r) }} className={quietButton}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </Pane>
  )
}
