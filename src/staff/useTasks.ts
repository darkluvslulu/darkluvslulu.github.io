import { useCallback, useEffect, useState } from 'react'
import { explain, supabase, type Task, type TaskFields } from './client'

/** The team's tasks, newest first and kept live. */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>()
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('tasks').select('*').order('created_at', { ascending: false }).limit(500)
    setError(failed ? explain(failed) : '')
    if (data) setTasks(data)
  }, [])

  useEffect(() => {
    const again = () => void load()
    const live = supabase
      .channel(`tasks-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, again)
      .subscribe((status) => { if (status === 'SUBSCRIBED') again() })
    again()
    return () => void supabase.removeChannel(live)
  }, [load])

  const run = async (work: PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<boolean> => {
    const { error: failed } = await work
    if (failed) setError(explain(failed))
    else await load()
    return !failed
  }
  return {
    tasks,
    error,
    add: (task: TaskFields) => run(supabase.from('tasks').insert(task)),
    change: (id: string, change: Partial<TaskFields>) => {
      setTasks((all) => all?.map((t) => (t.id === id ? { ...t, ...change } : t))) // shown at once, then confirmed
      return run(supabase.from('tasks').update(change).eq('id', id)).then((ok) => { if (!ok) void supabase.from('tasks').select('*').order('created_at', { ascending: false }).limit(500).then(({ data }) => { if (data) setTasks(data) }); return ok })
    },
    remove: (id: string) => run(supabase.from('tasks').delete().eq('id', id)),
  }
}
export type Tasks = ReturnType<typeof useTasks>
