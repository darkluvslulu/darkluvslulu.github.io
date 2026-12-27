import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { TextAreaField, TextField } from '../components/ui/Field'
import { getVenture, ventures } from '../data/ventures'
import { buttonClass } from '../lib/button'
import { newsDate, type NewsPost } from '../lib/news'
import { explain, supabase } from './client'
import { ErrorNote, linkButton, Pane, quietButton, selectClass } from './ui'

/** What the public News page shows; admins only. */
export function NewsPanel() {
  const [posts, setPosts] = useState<NewsPost[]>()
  const [editing, setEditing] = useState<NewsPost>()
  const [fresh, setFresh] = useState(0) // a new number empties the form
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('news').select('*').order('created_at', { ascending: false }).limit(100)
    if (failed) setError(explain(failed))
    if (data) setPosts(data)
  }, [])
  useEffect(() => {
    const first = setTimeout(() => void load())
    return () => clearTimeout(first)
  }, [load])

  const reset = () => { setEditing(undefined); setFresh((n) => n + 1) }
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const post = { title: String(form.get('title')).trim(), body: String(form.get('body')).trim(), venture: String(form.get('venture')) || null }
    setDone('')
    if (!post.title || !post.body) return setError('Add a title and some text.')
    setBusy(true)
    const { error: failed } = editing ? await supabase.from('news').update(post).eq('id', editing.id) : await supabase.from('news').insert(post)
    setBusy(false)
    setError(failed ? explain(failed) : '')
    if (failed) return
    setDone(editing ? 'Saved. The website shows the new version.' : 'Published. It’s on the website now.')
    reset()
    await load()
  }
  const remove = async (p: NewsPost) => {
    if (!window.confirm(`Delete “${p.title}” from the website?`)) return
    setDone('')
    const { error: failed } = await supabase.from('news').delete().eq('id', p.id)
    setError(failed ? explain(failed) : '')
    if (editing?.id === p.id) reset()
    await load()
  }

  return (
    <Pane>
      <form key={editing?.id ?? `new-${fresh}`} onSubmit={(e) => void save(e)} className="space-y-5">
        <h2 className="font-sans text-base font-medium tracking-normal">{editing ? 'Edit post' : 'Write a post'}</h2>
        <TextField label="Title" name="title" required maxLength={120} defaultValue={editing?.title} />
        <TextAreaField label="Text" name="body" required maxLength={5000} rows={7} defaultValue={editing?.body} />
        <div>
          <label htmlFor="venture" className="text-sm font-medium">About</label>
          <select id="venture" name="venture" defaultValue={editing?.venture ?? ''} className={`${selectClass} mt-2 min-h-12`}>
            <option value="">ROZE Group</option>
            {ventures.map((v) => <option key={v.slug} value={v.slug}>{v.name}</option>)}
          </select>
        </div>
        <p className="text-sm text-fg-muted">Posts are public: anyone can read them on <a href={`${import.meta.env.BASE_URL}news/`} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-4">the News page<span className="sr-only"> (opens in a new tab)</span></a>. Your name isn’t shown.</p>
        <ErrorNote>{error}</ErrorNote>
        {done && <p role="status" className="text-sm text-accent">{done}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish'}</button>
          {editing && <button type="button" onClick={reset} className={quietButton}>Cancel</button>}
        </div>
      </form>
      {posts && posts.length > 0 && (
        <section aria-labelledby="news-list" className="mt-12">
          <h2 id="news-list" className="font-sans text-base font-medium tracking-normal">On the website</h2>
          <ul className="mt-3 divide-y divide-line">
            {posts.map((p) => (
              <li key={p.id} className="py-4">
                <p className="font-medium [overflow-wrap:anywhere]">{p.title}</p>
                <p className="mt-1 text-xs text-fg-muted">{newsDate(p.created_at)}, {getVenture(p.venture ?? undefined)?.name ?? 'ROZE Group'}</p>
                <div className="mt-1 flex gap-4">
                  <button type="button" aria-label={`Edit ${p.title}`} onClick={(e) => { setDone(''); setError(''); setEditing(p); e.currentTarget.closest('.overflow-y-auto')?.scrollTo({ top: 0 }) }} className={linkButton}>Edit</button>
                  <button type="button" aria-label={`Delete ${p.title}`} onClick={() => void remove(p)} className={quietButton}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Pane>
  )
}
