import { Divider } from '../ui/Divider'
import { Link } from 'react-router'
import { nav, site } from '../../data/site'
import { Wordmark } from '../ui/Wordmark'

export function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer>
      <Divider />
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1fr_auto_auto] md:gap-20 md:py-20">
        <div>
          <Link to="/" aria-label="ROZE Group — home" className="inline-block">
            <Wordmark variant="lockup" />
          </Link>
          <p className="mt-6 max-w-xs text-sm text-fg-muted">{site.tagline}</p>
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
