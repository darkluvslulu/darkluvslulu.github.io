import { Link } from 'react-router'
import { Arrow } from '../ui/Button'
import { Reveal } from '../ui/Reveal'

const places = [
  { to: '/team', title: 'Staff', body: 'The people building ROZE, and what each of them looks after.' },
  { to: '/community', title: 'Community', body: 'SORA, where membership is earned rather than given.' },
  { to: '/calls', title: 'Calls', body: 'Private voice, video and screen sharing, made for our own members.' },
] as const

export function Platform() {
  return (
    <section aria-labelledby="platform-title" className="border-t border-line">
      <Reveal className="container-page grid gap-12 py-(--spacing-section) lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <h2 id="platform-title" className="text-title">A place, not just a page.</h2>
          <p className="mt-5 max-w-md text-lead text-fg-muted">Behind the site is a private space where members talk, plan and work together.</p>
        </div>
        <ul>
          {places.map((p) => (
            <li key={p.to}>
              <Link to={p.to} className="group -mx-4 flex items-center gap-6 rounded-card px-4 py-5 transition-colors hover:bg-bg-2">
                <span className="min-w-0 flex-1"><span className="block text-lg font-medium">{p.title}</span><span className="mt-1 block text-fg-muted">{p.body}</span></span>
                <span className="text-fg-muted group-hover:text-accent"><Arrow /></span>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  )
}
