import { backend } from '../data/backend'

// A type, not an interface: the database client only accepts those.
export type NewsPost = { id: string; title: string; body: string; venture: string | null; created_at: string }

/** The newest posts, readable by anyone. Throws when they can't be loaded. */
export async function loadNews(signal: AbortSignal, { venture, limit = 100 }: { venture?: string; limit?: number } = {}): Promise<NewsPost[]> {
  const answer = await fetch(`${backend.url}/rest/v1/news?select=id,title,body,venture,created_at&order=created_at.desc&limit=${limit}${venture ? `&venture=eq.${venture}` : ''}`, {
    headers: { apikey: backend.publishableKey },
    signal,
  })
  if (answer.status === 404) return [] // the database script that adds news hasn't been run yet
  if (!answer.ok) throw new Error(String(answer.status))
  return (await answer.json()) as NewsPost[]
}

export const newsDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
