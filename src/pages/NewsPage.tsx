import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { getVenture } from '../data/ventures'
import { buttonClass } from '../lib/button'
import { loadNews, newsDate, type NewsPost } from '../lib/news'

export default function NewsPage() {
  const [posts, setPosts] = useState<NewsPost[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const stop = new AbortController()
    loadNews(stop.signal).then(setPosts, () => { if (!stop.signal.aborted) setFailed(true) })
    return () => stop.abort()
  }, [attempt])

  return (
    <Page>
      <PageHero title="News." intro="Updates from ROZE and its ventures, straight from the people building them." />
      <section aria-label="Posts" className="container-page min-h-[40svh] pb-(--spacing-section)">
        {!posts && !failed && <p role="status" className="text-fg-muted">Loading news…</p>}
        {!posts && failed && (
          <div role="alert">
            <p className="text-fg-muted">The news couldn’t be loaded. Check your connection and try again.</p>
            <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1) }} className={`${buttonClass('secondary')} mt-6`}>Try again</button>
          </div>
        )}
        {posts?.length === 0 && <p className="text-fg-muted">No news yet. When there’s something worth sharing, you’ll find it here.</p>}
        {posts?.map((p) => {
          const venture = getVenture(p.venture ?? undefined)
          return (
            <article key={p.id} aria-labelledby={`news-${p.id}`} className="grid gap-4 border-t border-line py-10 md:grid-cols-12 md:py-14">
              <p className="text-sm text-fg-muted md:col-span-4">
                <time dateTime={p.created_at}>{newsDate(p.created_at)}</time>
                {venture && <Link to={`/ventures/${venture.slug}`} className="mt-1 flex min-h-8 w-fit items-center font-medium text-accent hover:text-fg">{venture.name}</Link>}
              </p>
              <div className="min-w-0 md:col-span-8">
                <h2 id={`news-${p.id}`} className="text-2xl font-medium [overflow-wrap:anywhere]">{p.title}</h2>
                <p className="mt-4 max-w-(--container-prose) text-fg-muted [overflow-wrap:anywhere] whitespace-pre-line">{p.body}</p>
              </div>
            </article>
          )
        })}
      </section>
    </Page>
  )
}
