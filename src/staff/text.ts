import type { Profile } from './client'

/** Finds @names, longest first so that "@Ann Lee" wins over "@Ann". */
export function mentionPattern(names: string[]): RegExp {
  const safe = [...names, 'everyone'].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`(@(?:${safe.join('|')})(?![\\p{L}\\p{N}_]))`, 'giu')
}

export const mentions = (body: string, name: string) => mentionPattern([name]).test(body)

/** What is being typed after an @ at the caret, if anything. */
export const mentionAt = (text: string, caret: number): { start: number; query: string } | undefined => {
  const m = /(?:^|\s)@([^\s@][^@\n]{0,39})?$/.exec(text.slice(0, caret))
  return m ? { start: caret - (m[1]?.length ?? 0) - 1, query: (m[1] ?? '').toLowerCase() } : undefined
}

export const mentionMatches = (query: string, profiles: Profile[], me: string): string[] =>
  [...profiles.filter((p) => p.active && p.id !== me).map((p) => p.display_name), 'everyone'].filter((n) => n.toLowerCase().startsWith(query)).slice(0, 6)

const shortDay = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })

export function dueText(due: string): { text: string; late: boolean } {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return { text: due === today ? 'Today' : shortDay.format(new Date(`${due}T12:00`)), late: due < today }
}

export const greeting = () => {
  const hour = new Date().getHours()
  return hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening'
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'narrow' })
export function ago(iso: string): string {
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60_000)
  if (minutes > -1) return 'now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour')
  return relative.format(Math.round(minutes / 1440), 'day')
}
