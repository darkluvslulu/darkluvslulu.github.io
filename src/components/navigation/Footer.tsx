import { Link, useLocation } from 'react-router'
import { nav, site } from '../../data/site'
import { Wordmark } from '../ui/Wordmark'

export function Footer() {
  const year = new Date().getFullYear()
  const isHome = useLocation().pathname === '/'
  return (
    <footer className="border-t border-line bg-bg-2">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1fr_auto_auto] md:gap-20 md:py-20">
        <div>
          <Link to="/" aria-label="ROZE Group — home" className="inline-block">
            <Wordmark variant="lockup" />
          </Link>
          <p className="mt-6 max-w-xs text-sm text-fg-muted">{site.tagline}</p>
          {isHome && (
            <a
              href={site.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="ROZE Group on YouTube (opens in a new tab)"
              className="mt-3 -ml-3 inline-flex size-11 items-center justify-center text-fg-muted hover:text-fg"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <path fillRule="evenodd" d="M5 4.5h14a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4Zm4.75 4v7l6-3.5-6-3.5Z" />
              </svg>
            </a>
          )}
        </div>
        <nav aria-label="Footer">
          <p className="eyebrow mb-5 text-rose">Company</p>
          <ul className="space-y-3 text-sm">
            {nav.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="link-underline text-fg-muted hover:text-fg">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <p className="eyebrow mb-5 text-rose">Legal</p>
          <ul className="space-y-3 text-sm">
            <li><Link to="/privacy" className="link-underline text-fg-muted hover:text-fg">Privacy</Link></li>
            <li><Link to="/terms" className="link-underline text-fg-muted hover:text-fg">Terms of use</Link></li>
            {/* A full page load, not <Link>: the staff portal has its own security policy. */}
            <li><a href={`${import.meta.env.BASE_URL}staff/`} className="link-underline text-fg-muted hover:text-fg">Staff login</a></li>
          </ul>
        </nav>
      </div>
      <div className="container-page flex flex-col gap-2 border-t border-line py-6 text-xs text-fg-muted sm:flex-row sm:justify-between">
        <p>© {year} ROZE Group. All rights reserved.</p>
        <p>Independent ventures in technology, security and entertainment.</p>
      </div>
    </footer>
  )
}
