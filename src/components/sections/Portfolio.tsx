import { useState } from 'react'
import { ventures } from '../../data/ventures'
import { VentureMark } from '../ventures/VentureMark'
import { VentureRow } from '../ventures/VentureRow'
import { Reveal } from '../ui/Reveal'

/** An index of the ventures. On wide screens the one pointed at shows its own artwork beside the list. */
export function Portfolio() {
  const [active, setActive] = useState(0)
  return (
    <section aria-labelledby="portfolio-title">
      <div className="container-page pb-(--spacing-section)">
        <Reveal className="max-w-3xl">
          <h2 id="portfolio-title" className="text-title">A portfolio of possibilities.</h2>
          <p className="mt-5 text-lead text-fg-muted">Six ventures, each with its own identity, built under one standard.</p>
        </Reveal>
        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
          <ul className="border-t border-line">
            {ventures.map((v, i) => <li key={v.slug}><VentureRow venture={v} active={i === active} onPoint={() => setActive(i)} /></li>)}
          </ul>
          <div aria-hidden="true" className="relative hidden self-start overflow-hidden rounded-card border border-line lg:sticky lg:top-28 lg:block lg:aspect-[4/5]">
            {ventures.map((v, i) => (
              <div key={v.slug} className={`absolute inset-0 transition-opacity duration-500 ${i === active ? 'opacity-100' : 'opacity-0'}`} style={{ background: v.theme.bg }}>
                <VentureMark theme={v.theme} className="absolute inset-0 size-full" />
                <p className="absolute bottom-6 left-6 text-sm font-medium" style={{ color: v.theme.fg }}>{v.category}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
