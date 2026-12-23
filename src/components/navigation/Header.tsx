import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { AnimatePresence, m } from 'framer-motion'
import { ChevronDown, Menu, X } from 'lucide-react'
import { nav } from '../../data/site'
import { backend } from '../../data/backend'
import { ventures } from '../../data/ventures'
import { Wordmark } from '../ui/Wordmark'
import { buttonClass } from '../../lib/button'
import { ease } from '../../lib/motion'

const portal = `${import.meta.env.BASE_URL}staff/`

/** Whether this browser holds a portal login. Only changes a label: the portal itself checks the login. */
const signedIn = () => {
  try {
    return localStorage.getItem(`sb-${new URL(backend.url).hostname.split('.')[0]}-auth-token`) !== null
  } catch {
    return false
  }
}
const never = () => () => undefined

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const member = useSyncExternalStore(never, signedIn, () => false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  // Lock scroll, trap focus and close on Escape while the menu is open.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.querySelector<HTMLElement>('a')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const items = [toggleRef.current, ...panelRef.current.querySelectorAll<HTMLElement>('a')].filter(Boolean) as HTMLElement[]
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const account = member ? 'Open portal' : 'Sign in'
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 isolate">
        {/* Scrolled state: an opacity fade of a pre-painted layer (compositor-only). */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 -z-10 border-b border-line bg-bg/90 backdrop-blur-md transition-opacity duration-(--duration-base) ${scrolled || open ? 'opacity-100' : 'opacity-0'}`}
        />
        <div className="container-page flex h-16 items-center gap-8">
          <Link to="/" className="relative z-10 -m-2 p-2 text-base" aria-label="ROZE Group — home"><Wordmark /></Link>

          <nav aria-label="Primary" className="hidden flex-1 lg:block">
            <ul className="flex items-center gap-1">
              {nav.map((item) => (
                <li key={item.to} className="relative flex items-center">
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `relative inline-flex h-16 items-center px-3 text-sm transition-colors duration-(--duration-base) after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent after:transition-transform after:duration-(--duration-base) ${isActive ? 'text-fg' : 'text-fg-muted after:scale-x-0 hover:text-fg'}`
                    }
                  >
                    {item.label}
                  </NavLink>
                  {item.to === '/ventures' && <VentureMenu key={pathname} />}
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <NavLink to="/contact" className={({ isActive }) => `inline-flex h-11 items-center px-3 text-sm transition-colors ${isActive ? 'text-fg' : 'text-fg-muted hover:text-fg'}`}>Contact</NavLink>
            {/* A full page load, not <Link>: the portal has its own security policy. */}
            <a href={portal} className={`${buttonClass('secondary')} !min-h-9 !px-3.5`}>{account}</a>
          </div>

          <button
            ref={toggleRef}
            type="button"
            className="relative z-10 -mr-2 ml-auto inline-flex size-11 items-center justify-center text-fg lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" strokeWidth={1.5} /> : <Menu className="size-5" strokeWidth={1.5} />}
          </button>
        </div>
      </header>

      {/* Rendered outside <header>: its backdrop-filter would otherwise become the containing block of this fixed panel. */}
      <AnimatePresence>
        {open && (
          <m.div
            id="mobile-menu"
            ref={panelRef}
            className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-bg lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease }}
          >
            <nav aria-label="Mobile" className="container-page flex min-h-full flex-col gap-8 pt-6 pb-10">
              <ul>
                {[...nav, { to: '/contact', label: 'Contact' }].map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) => `flex min-h-13 items-center gap-3 text-2xl font-medium tracking-tight ${isActive ? 'text-fg before:h-5 before:w-0.5 before:rounded-full before:bg-accent' : 'text-fg-muted'}`}
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
              <a href={portal} className={`${buttonClass()} mt-auto w-full`}>{account}</a>
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}

/** The six ventures, one click from anywhere. */
function VentureMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      box.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={box} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button type="button" aria-expanded={open} aria-controls="venture-menu" aria-label="List ventures" onClick={() => setOpen(!open)} className="-ml-2.5 grid h-11 w-7 place-items-center text-fg-muted hover:text-fg">
        <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform duration-(--duration-base) ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} />
      </button>
      {open && (
        <ul id="venture-menu" className="pop-in absolute top-14 left-0 grid w-[34rem] grid-cols-2 gap-1 rounded-card border border-edge bg-bg-2 p-2">
          {ventures.map((v) => (
            <li key={v.slug}>
              <Link to={`/ventures/${v.slug}`} className="block rounded-lg p-3 hover:bg-surface">
                <span className="flex items-center gap-2 text-sm font-medium"><span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: v.theme.accent }} />{v.name}</span>
                <span className="mt-1 block text-xs text-fg-muted">{v.category}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
