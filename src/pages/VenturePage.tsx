import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { m } from 'framer-motion'
import { isFirstPaint } from '../lib/firstPaint'
import { Page } from '../components/layout/Page'
import { VentureMark } from '../components/ventures/VentureMark'
import { VentureCard } from '../components/ventures/VentureCard'
import { Arrow } from '../components/ui/Button'
import { buttonClass } from '../lib/button'
import { Reveal } from '../components/ui/Reveal'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getVenture, ventures } from '../data/ventures'
import { fadeUp, stagger } from '../lib/motion'
import { VentureProgressSection } from '../components/ventures/VentureProgressSection'
import { LatestNews } from '../components/sections/LatestNews'
import NotFoundPage from './NotFoundPage'

/** Single layout for every venture, rendered in that venture's own palette. */
export default function VenturePage() {
  const { slug } = useParams()
  const v = getVenture(slug)
  if (!v) return <NotFoundPage />
  const t = v.theme
  const related = v.related.map((s) => getVenture(s)).filter((x) => x !== undefined)

  return (
    <Page>
      <article style={{ background: t.bg, color: t.fg }}>
        <header className="relative overflow-hidden">
          <VentureMark theme={t} className="pointer-events-none absolute inset-0 size-full opacity-60" />
          <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom, ${t.bg}66, ${t.bg})` }} />
          <m.div className="container-page relative pt-32 pb-20 md:pt-44 md:pb-28" variants={stagger} initial={isFirstPaint() ? false : 'hidden'} animate="show">
            <m.div variants={fadeUp}>
              <Link to="/ventures" className="group inline-flex min-h-11 items-center gap-2 text-sm" style={{ color: t.muted }}>
                <ArrowLeft aria-hidden="true" className="size-4 transition-transform group-hover:-translate-x-1" strokeWidth={1.5} />
                All ventures
              </Link>
            </m.div>
            <m.p variants={fadeUp} className="mt-10 text-xs font-medium uppercase tracking-[0.08em]" style={{ color: t.accent }}>
              {v.category}
            </m.p>
            <m.h1 variants={fadeUp} className="mt-5 font-display text-display font-semibold" style={{ color: t.fg }}>
              {v.name}
            </m.h1>
            <m.p variants={fadeUp} className="mt-6 max-w-2xl text-lead" style={{ color: t.muted }}>
              {v.positioning}
            </m.p>
            {v.takesApplications && (
              <m.div variants={fadeUp} className="mt-10"><a href={`${import.meta.env.BASE_URL}apply/`} className={buttonClass()}>Apply to join<Arrow /></a></m.div>
            )}
          </m.div>
        </header>

        <section className="container-page grid gap-14 border-t py-20 md:grid-cols-12 md:py-28" style={{ borderColor: `${t.fg}14` }}>
          <Reveal className="space-y-6 text-lead md:col-span-7">
            <h2 className="sr-only">Overview</h2>
            {v.description.map((p) => (
              <p key={p} style={{ color: t.fg }}>{p}</p>
            ))}
          </Reveal>
          <Reveal className="md:col-span-4 md:col-start-9" delay={0.1}>
            <dl className="divide-y rounded-card border" style={{ borderColor: `${t.fg}1f`, background: t.surface, ['--tw-divide-color' as string]: `${t.fg}1f` }}>
              <div className="p-6" style={{ borderColor: `${t.fg}1f` }}>
                <dt className="text-xs " style={{ color: t.muted }}>Status</dt>
                <dd className="mt-3"><StatusBadge status={v.status} accent={t.accent} /></dd>
                <dd className="mt-3 text-sm" style={{ color: t.muted }}>{v.statusNote}</dd>
              </div>
              {v.facts?.map((f) => (
                <div key={f.label} className="flex items-baseline justify-between gap-4 px-6 py-4" style={{ borderColor: `${t.fg}1f` }}>
                  <dt className="text-xs " style={{ color: t.muted }}>{f.label}</dt>
                  <dd className="text-right text-sm" style={{ color: t.fg }}>{f.value}</dd>
                </div>
              ))}
              <div className="p-6" style={{ borderColor: `${t.fg}1f` }}>
                <dt className="text-xs " style={{ color: t.muted }}>Links</dt>
                <dd className="mt-3 text-sm" style={{ color: t.muted }}>
                  {v.links.length === 0 ? (
                    v.linksEmpty ?? 'No public links yet.'
                  ) : (
                    <ul className="space-y-2">
                      {v.links.map((l) => (
                        <li key={l.href}><a href={l.href} rel="noopener noreferrer" target="_blank" className="link-underline" style={{ color: t.fg }}>{l.label}<span className="sr-only"> (opens in a new tab)</span></a></li>
                      ))}
                    </ul>
                  )}
                </dd>
              </div>
              <div className="px-6 py-4" style={{ borderColor: `${t.fg}1f` }}>
                <dt className="sr-only">Questions</dt>
                <dd><Link to="/contact" state={{ subject: `Question about ${v.name}` }} className="link-underline inline-flex min-h-11 items-center text-sm" style={{ color: t.fg }}>Ask about {v.name}</Link></dd>
              </div>
            </dl>
          </Reveal>
        </section>

        <section className="container-page border-t py-20 md:py-28" style={{ borderColor: `${t.fg}14` }} aria-labelledby="focus-title">
          <Reveal>
            <h2 id="focus-title" className="text-title" style={{ color: t.fg }}>{v.focusTitle ?? 'Areas of focus'}</h2>
            <p className="mt-4 max-w-xl" style={{ color: t.muted }}>
              {v.focusIntro ?? 'The direction this venture is working towards — not a list of released features.'}
            </p>
          </Reveal>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-card sm:grid-cols-2" style={{ background: `${t.fg}1a` }}>
            {v.focus.map((f, i) => (
              <Reveal as="li" key={f} delay={i * 0.05} className="flex items-start gap-5 p-7 md:p-9" style={{ background: t.bg }}>
                <span className="text-xs tabular-nums" style={{ color: t.accent }}>{String(i + 1).padStart(2, '0')}</span>
                <span className="text-lg" style={{ color: t.fg }}>{f}</span>
              </Reveal>
            ))}
          </ul>
        </section>

        {v.progress && <VentureProgressSection progress={v.progress} theme={t} />}

        {v.showImagery !== false && (
        <section className="container-page border-t py-20 md:py-28" style={{ borderColor: `${t.fg}14` }} aria-labelledby="imagery-title">
          <Reveal>
            <h2 id="imagery-title" className="text-title" style={{ color: t.fg }}>Product imagery</h2>
            <p className="mt-4 max-w-xl" style={{ color: t.muted }}>
              {v.images?.length
                ? `${v.images.length === 1 ? 'A screenshot' : 'Screenshots'} from ${v.name}’s development build.`
                : `Screenshots will be published here once ${v.name} is ready to be shown. The artwork on this page is an abstract identity study, not the product.`}
            </p>
          </Reveal>
          {v.images && v.images.length > 0 && (
            <ul className="mt-12 grid gap-5 md:grid-cols-2">
              {v.images.map((img, i) => (
                <Reveal as="li" key={img.src} delay={(i % 2) * 0.06} className={i === 0 ? 'md:col-span-2' : ''}>
                  <figure>
                    <img
                      src={`${import.meta.env.BASE_URL}${img.src}`}
                      alt={img.alt}
                      width={img.width}
                      height={img.height}
                      loading="lazy"
                      decoding="async"
                      className="h-auto w-full rounded-card border"
                      style={{ borderColor: `${t.fg}1f` }}
                    />
                    {img.caption && (
                      <figcaption className="mt-3 text-sm" style={{ color: t.muted }}>{img.caption}</figcaption>
                    )}
                  </figure>
                </Reveal>
              ))}
            </ul>
          )}
        </section>
        )}
      </article>

      <LatestNews key={v.slug} venture={v.slug} title={`News from ${v.name}`} />

      <section aria-labelledby="related-title">
        <div className="container-page py-(--spacing-section)">
          <h2 id="related-title" className="text-title">Related ventures</h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-2">
            {related.map((r) => (
              <li key={r.slug}><VentureCard venture={r} /></li>
            ))}
          </ul>
          <p className="mt-12 text-sm text-fg-muted">
            {ventures.length} ventures in total. <Link to="/ventures" className="link-underline text-fg">See the full portfolio</Link>.
          </p>
        </div>
      </section>
    </Page>
  )
}
