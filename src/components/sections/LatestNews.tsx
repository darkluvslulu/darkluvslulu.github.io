import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { loadNews, newsDate, type NewsPost } from '../../lib/news'

/** The newest posts, about one venture or all of them. Shows nothing when there are none or they can't be loaded. */
export function LatestNews({ venture, title }: { venture?: string; title: string }) {
  const [posts, setPosts] = useState<NewsPost[]>([])
  useEffect(() => {
    const stop = new AbortController()
    loadNews(stop.signal, { limit: 3, ...(venture && { venture }) }).then(setPosts, () => undefined)
    return () => stop.abort()
  }, [venture])
  if (posts.length === 0) return null

  return (
    <section aria-labelledby="latest-news" className="border-t border-line">
      <div className="container-page py-(--spacing-section)">
        <h2 id="latest-news" className="text-title">{title}</h2>
        <ul className="mt-12 divide-y divide-line border-y border-line">
          {posts.map((p) => (
            <li key={p.id} className="grid gap-2 py-7 md:grid-cols-12 md:gap-4">
              <time dateTime={p.created_at} className="text-sm text-fg-muted md:col-span-4">{newsDate(p.created_at)}</time>
              <div className="min-w-0 md:col-span-8">
                <h3 className="text-lg font-medium [overflow-wrap:anywhere]">{p.title}</h3>
                <p className="mt-2 line-clamp-2 max-w-(--container-prose) text-fg-muted [overflow-wrap:anywhere]">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm"><Link to="/news" className="link-underline text-fg">Read all news</Link></p>
      </div>
    </section>
  )
}
