import { Link, useLocation } from 'react-router'
import { nav, site } from '../../data/site'
import { ventures } from '../../data/ventures'
import { Wordmark } from '../ui/Wordmark'

const link = 'inline-flex min-h-8 items-center text-fg-muted transition-colors hover:text-fg'

export function Footer() {
  const year = new Date().getFullYear()
  const isHome = useLocation().pathname === '/'
  return (
    <footer className="border-t border-line">
      <div className="container-page grid grid-cols-2 gap-x-8 gap-y-12 py-14 text-sm md:grid-cols-[1fr_repeat(3,9rem)] md:py-16">
        <div className="col-span-2 md:col-span-1">
          <Link to="/" aria-label="ROZE Group — home" className="inline-block"><Wordmark variant="lockup" /></Link>
          <p className="mt-5 text-fg-muted">{site.tagline}</p>
          {isHome && (
            <a href={site.youtube} target="_blank" rel="noopener noreferrer" aria-label="ROZE Group on YouTube (opens in a new tab)" className="mt-2 -ml-3 inline-flex size-11 items-center justify-center text-fg-muted hover:text-fg">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <path fillRule="evenodd" d="M5 4.5h14a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4Zm4.75 4v7l6-3.5-6-3.5Z" />
              </svg>
            </a>
          )}
        </div>
        <nav aria-label="Footer">
          <p className="mb-3 font-medium">ROZE</p>
          <ul>
            {[...nav.slice(1), { to: '/news', label: 'News' }, { to: '/contact', label: 'Contact' }].map((item) => <li key={item.to}><Link to={item.to} className={link}>{item.label}</Link></li>)}
            <li><a href={`${import.meta.env.BASE_URL}apply/`} className={link}>Apply to SORA</a></li>
          </ul>
        </nav>
        <nav aria-label="Ventures">
          <p className="mb-3 font-medium">Ventures</p>
          <ul>{ventures.map((v) => <li key={v.slug}><Link to={`/ventures/${v.slug}`} className={link}>{v.name}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Legal and sign in">
          <p className="mb-3 font-medium">More</p>
          <ul>
            <li><Link to="/privacy" className={link}>Privacy</Link></li>
            <li><Link to="/terms" className={link}>Terms of use</Link></li>
            {/* A full page load, not <Link>: the staff portal has its own security policy. */}
            <li><a href={`${import.meta.env.BASE_URL}staff/`} className={link}>Sign in</a></li>
          </ul>
        </nav>
      </div>
      <p className="container-page pb-10 text-xs text-fg-muted">© {year} ROZE Group. All rights reserved.</p>
    </footer>
  )
}
