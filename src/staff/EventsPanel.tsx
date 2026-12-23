import { useState, type FormEvent } from 'react'
import { TextAreaField, TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import type { Happening, Profile } from './client'
import type { Events } from './useEvents'
import { ErrorNote, linkButton, Pane, quietButton, selectClass } from './ui'

const when = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const month = new Intl.DateTimeFormat(undefined, { month: 'short' })

export function EventRow({ event, store, me, people }: { event: Happening; store: Events; me: Profile; people: ReadonlyMap<string, Profile> }) {
  const going = store.going.filter((g) => g.event_id === event.id).map((g) => g.user_id)
  const mine = going.includes(me.id)
  const at = new Date(event.starts_at)
  return (
    <li className="flex gap-4 py-4">
      <span aria-hidden="true" className="grid size-12 shrink-0 content-center rounded-control bg-surface text-center text-xs leading-tight text-fg-muted">{month.format(at)}<span className="block text-base font-medium text-fg tabular-nums">{at.getDate()}</span></span>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-sm font-medium tracking-normal [overflow-wrap:anywhere]">{event.title}</h3>
        <p className="text-sm text-fg-muted"><time dateTime={event.starts_at}>{when.format(at)}</time>{going.length > 0 && <span title={going.map((id) => people.get(id)?.display_name ?? 'Member').join(', ')}> · {going.length} going</span>}</p>
        {event.details && <p className="mt-1.5 text-sm text-fg-muted [overflow-wrap:anywhere] whitespace-pre-line">{event.details}</p>}
        <div className="flex gap-4">
          <button type="button" aria-pressed={mine} onClick={() => void store.attend(event.id, !mine)} className={linkButton}>{mine ? 'Going ✓' : 'I’m going'}</button>
          {(me.role === 'admin' || event.created_by === me.id) && <button type="button" onClick={() => { if (window.confirm(`Delete “${event.title}”?`)) void store.remove(event.id) }} className={quietButton}>Delete</button>}
        </div>
      </div>
    </li>
  )
}

export function EventsPanel({ store, me, people }: { store: Events; me: Profile; people: ReadonlyMap<string, Profile> }) {
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const at = new Date(String(form.get('event-start')))
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now()) return setProblem('Pick a time in the future.')
    setProblem('')
    if (await store.add({ title: String(form.get('event-title')).trim(), details: String(form.get('event-details')).trim(), starts_at: at.toISOString(), audience: form.get('event-audience') === 'everyone' ? 'everyone' : 'staff' })) setAdding(false)
  }
  return (
    <Pane>
      <ErrorNote className="mb-4">{store.error}</ErrorNote>
      {me.role !== 'member' && !adding && <button type="button" onClick={() => setAdding(true)} className={`${buttonClass('secondary')} mb-6`}>Add an event</button>}
      {adding && (
        <form onSubmit={(e) => void submit(e)} className="mb-10 space-y-5 border-b border-line pb-8">
          <TextField label="Name" name="event-title" maxLength={120} required autoFocus />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Starts" name="event-start" type="datetime-local" required error={problem || undefined} />
            <label className="block text-sm font-medium">Who can see it<select name="event-audience" className={`${selectClass} mt-2 min-h-12`}><option value="everyone">Everyone</option><option value="staff">Staff only</option></select></label>
          </div>
          <TextAreaField label="Details (optional)" name="event-details" maxLength={2000} rows={3} />
          <div className="flex gap-4"><button type="submit" className={buttonClass()}>Add event</button><button type="button" onClick={() => setAdding(false)} className={quietButton}>Cancel</button></div>
        </form>
      )}
      {store.events?.length === 0 && <p className="text-fg-muted">Nothing planned yet.</p>}
      <ul className="divide-y divide-line">{store.events?.map((e) => <EventRow key={e.id} event={e} store={store} me={me} people={people} />)}</ul>
    </Pane>
  )
}
