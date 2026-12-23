import { useState, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { channelLabel, explain, supabase, type Channel, type Message, type Profile } from './client'

const LIMIT = 50
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function SearchPanel({ me, channels, profiles, onOpen }: { me: Profile; channels: Channel[]; profiles: Profile[]; onOpen: (m: Message) => void }) {
  const [results, setResults] = useState<Message[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const people = new Map(profiles.map((p) => [p.id, p]))

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const words = String(form.get('words')).trim()
    const from = String(form.get('from'))
    if (!words && !from) return
    setBusy(true)
    let q = supabase.from('messages').select('*').order('id', { ascending: false }).limit(LIMIT)
    // Every word must appear; % and _ are ordinary characters here.
    for (const word of words.split(/\s+/).filter(Boolean).slice(0, 8)) q = q.ilike('body', `%${word.replace(/[\\%_]/g, '\\$&')}%`)
    if (from) q = q.eq('author_id', from)
    const { data, error: failed } = await q
    setBusy(false)
    setError(failed ? explain(failed) : '')
    setResults(data ?? undefined)
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6">
      <form role="search" onSubmit={(e) => void submit(e)} className="flex max-w-3xl flex-wrap gap-3">
        <input name="words" type="search" aria-label="Words to find" placeholder="Search messages" autoFocus maxLength={100} className="min-h-12 min-w-48 flex-1 rounded-xl border border-line bg-bg px-4 text-base focus:border-accent focus-visible:outline-none" />
        <select name="from" aria-label="From" className="min-h-12 rounded-xl border border-line bg-bg px-3 text-sm"><option value="">From anyone</option>{profiles.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
        <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}><Search aria-hidden="true" className="size-4" strokeWidth={1.75} /> Search</button>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-[#e8b4b4]">{error}</p>}
      <p role="status" className="mt-5 text-xs text-fg-muted">{busy ? 'Searching…' : results && (results.length === 0 ? 'Nothing found.' : results.length === LIMIT ? `The newest ${LIMIT} matches` : `${results.length} found`)}</p>
      <ul className="mt-2 max-w-3xl divide-y divide-line">
        {results?.map((m) => {
          const author = m.author_id ? people.get(m.author_id) : undefined
          const channel = channels.find((c) => c.id === m.channel_id)
          return (
            <li key={m.id}>
              <button type="button" onClick={() => onOpen(m)} className="flex w-full gap-3 rounded-lg px-2 py-3 text-left hover:bg-bg-2">
                <Avatar profile={author} className="size-9 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-fg-muted"><span className="font-medium text-highlight">{author?.display_name ?? 'Former member'}</span> in {channel ? channelLabel(channel, me.id, people) : 'a channel'} · {when.format(new Date(m.created_at))}</span>
                  <span className="mt-0.5 line-clamp-3 text-sm [overflow-wrap:anywhere]">{m.body || 'Picture or video'}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
