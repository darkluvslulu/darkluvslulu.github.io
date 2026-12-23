import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { TextAreaField, TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import type { Profile, Task, TaskFields } from './client'
import { dueText } from './text'
import type { Tasks } from './useTasks'

const COLUMNS = [['todo', 'To do'], ['doing', 'Doing'], ['done', 'Done']] as const
const select = 'min-h-10 rounded-lg border border-line bg-bg px-2 text-sm text-fg'

export function TaskBoard({ store, me, profiles }: { store: Tasks; me: Profile; profiles: Profile[] }) {
  const { tasks, error, change } = store
  const [project, setProject] = useState('')
  const [mine, setMine] = useState(false)
  const [editing, setEditing] = useState<Task | 'new'>()
  const [over, setOver] = useState('')
  const people = new Map(profiles.map((p) => [p.id, p]))
  const projects = [...new Set((tasks ?? []).map((t) => t.project).filter(Boolean))].sort()
  const shown = (tasks ?? []).filter((t) => (!project || t.project === project) && (!mine || t.assignee_id === me.id))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 md:px-6">
        <button type="button" onClick={() => setEditing('new')} className={buttonClass()}><Plus aria-hidden="true" className="size-4" strokeWidth={1.75} /> New task</button>
        {projects.length > 0 && (
          <select aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)} className={select}>
            <option value="">All projects</option>
            {projects.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-5 accent-accent" /> Only mine</label>
      </div>
      {error && <p role="alert" className="px-4 pb-3 text-sm text-[#e8b4b4] md:px-6">{error}</p>}
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 pb-6 md:grid-cols-3 md:content-stretch md:overflow-hidden md:px-6">
        {COLUMNS.map(([status, title]) => {
          const list = shown.filter((t) => t.status === status)
          return (
            <section
              key={status}
              aria-label={title}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('text/roze-task')) { e.preventDefault(); setOver(status) } }}
              onDragLeave={() => setOver('')}
              onDrop={(e) => { e.preventDefault(); setOver(''); const id = e.dataTransfer.getData('text/roze-task'); if (id) void change(id, { status }) }}
              className={`flex min-h-0 flex-col rounded-2xl border bg-bg-2 p-3 ${over === status ? 'border-accent' : 'border-line'}`}
            >
              <h2 className="flex items-center gap-2 px-1 pb-3 text-sm font-medium">{title} <span className="text-xs font-normal text-fg-muted">{list.length}</span></h2>
              <ul className="space-y-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
                {list.map((t) => {
                  const due = t.due_on ? dueText(t.due_on) : undefined
                  const who = t.assignee_id ? people.get(t.assignee_id) : undefined
                  return (
                    <li key={t.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/roze-task', t.id); e.dataTransfer.effectAllowed = 'move' }} className="rounded-xl border border-line bg-surface hover:border-accent-2">
                      <button type="button" onClick={() => setEditing(t)} className="block w-full p-3 pb-2 text-left">
                        <span className={`block text-sm [overflow-wrap:anywhere] ${status === 'done' ? 'text-fg-muted line-through' : ''}`}>{t.title}</span>
                        <span className="mt-2 flex items-center gap-2 text-xs text-fg-muted">
                          {t.project && <span className="truncate rounded-full bg-accent/15 px-2 py-0.5 text-accent">{t.project}</span>}
                          {due && <span className={`flex shrink-0 items-center gap-1 ${due.late && status !== 'done' ? 'text-[#f0a3ab]' : ''}`}><CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={1.5} />{due.text}{due.late && status !== 'done' && <span className="sr-only"> (late)</span>}</span>}
                          {who && <span className="ml-auto flex min-w-0 items-center gap-1.5"><span className="truncate">{who.display_name}</span><Avatar profile={who} className="size-6 text-xs" /></span>}
                        </span>
                      </button>
                      {/* Dragging needs a mouse; this works everywhere. */}
                      <select aria-label={`Move “${t.title}”`} value={t.status} onChange={(e) => void change(t.id, { status: e.target.value as Task['status'] })} className="mx-2 mb-2 min-h-8 rounded-md bg-transparent px-1 text-xs text-fg-muted hover:text-fg">
                        {COLUMNS.map(([s, name]) => <option key={s} value={s} className="bg-surface">{name}</option>)}
                      </select>
                    </li>
                  )
                })}
                {tasks && list.length === 0 && <li className="px-1 py-2 text-xs text-fg-muted">Nothing here.</li>}
              </ul>
            </section>
          )
        })}
      </div>
      {editing && <TaskDialog key={editing === 'new' ? 'new' : editing.id} task={editing === 'new' ? undefined : editing} preset={project} projects={projects} store={store} me={me} profiles={profiles} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

function TaskDialog({ task, preset, projects, store, me, profiles, onClose }: { task: Task | undefined; preset: string; projects: string[]; store: Tasks; me: Profile; profiles: Profile[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current?.showModal() }, [])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const fields: TaskFields = {
      title: text('task-title'), details: text('task-details'), project: text('task-project'),
      status: text('task-status') as Task['status'], assignee_id: text('task-assignee') || null, due_on: text('task-due') || null,
    }
    if (!fields.title) return
    setBusy(true)
    const ok = task ? await store.change(task.id, fields) : await store.add(fields)
    setBusy(false)
    if (ok) onClose()
  }
  const remove = async () => {
    if (task && window.confirm('Delete this task? This cannot be undone.') && await store.remove(task.id)) onClose()
  }
  const wide = `${select} mt-2 block min-h-12 w-full`

  return (
    <dialog ref={dialog} aria-label={task ? 'Edit task' : 'New task'} onClose={onClose} className="staff-dialog m-auto max-h-[92dvh] w-[min(34rem,94vw)] overflow-y-auto rounded-2xl border border-line bg-bg-2 p-6 text-fg backdrop:bg-black/70">
      <form onSubmit={(e) => void submit(e)} className="space-y-5">
        <TextField label="Task" name="task-title" defaultValue={task?.title} maxLength={200} required autoFocus />
        <TextAreaField label="Details (optional)" name="task-details" defaultValue={task?.details} maxLength={4000} rows={4} />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <TextField label="Project" name="task-project" defaultValue={task?.project ?? preset} maxLength={32} list="task-projects" placeholder="TEMPO" />
            <datalist id="task-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
          </div>
          <TextField label="Due" name="task-due" type="date" defaultValue={task?.due_on ?? ''} />
          <label className="text-sm font-medium">Who
            <select name="task-assignee" defaultValue={task ? task.assignee_id ?? '' : me.id} className={wide}>
              <option value="">Nobody yet</option>
              {profiles.filter((p) => p.active || p.id === task?.assignee_id).map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Status
            <select name="task-status" defaultValue={task?.status ?? 'todo'} className={wide}>
              {COLUMNS.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
            </select>
          </label>
        </div>
        {store.error && <p role="alert" className="text-sm text-[#e8b4b4]">{store.error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : task ? 'Save' : 'Add task'}</button>
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 text-sm text-fg-muted hover:text-fg">Cancel</button>
          {task && (task.created_by === me.id || me.role === 'admin') && <button type="button" onClick={() => void remove()} className="ml-auto min-h-11 text-sm text-[#f0a3ab] hover:text-fg">Delete</button>}
        </div>
      </form>
    </dialog>
  )
}
