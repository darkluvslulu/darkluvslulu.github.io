import { ventures } from '../../data/ventures'
import { SectionHeading } from '../ui/SectionHeading'
import { VentureCard } from '../ventures/VentureCard'
import { VentureRow } from '../ventures/VentureRow'
import { Reveal } from '../ui/Reveal'
import { ButtonLink } from '../ui/Button'

export function Portfolio() {
  const [a, b] = ventures
  return (
    <section aria-labelledby="portfolio-title" className="border-y border-line">
      <div className="container-page py-(--spacing-section)">
        <SectionHeading
          id="portfolio-title"
          eyebrow="Ventures"
          title="A portfolio of possibilities."
          intro="Six ventures, each with its own identity, built under one standard."
        />
        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {[a, b].map((v, i) =>
            v ? (
              <Reveal key={v.slug} delay={i * 0.08}>
                <VentureCard venture={v} large />
              </Reveal>
            ) : null,
          )}
        </div>
        <Reveal className="mt-16 border-b border-line">
          <h3 className="sr-only">All ventures</h3>
          {ventures.map((v, i) => (
            <VentureRow key={v.slug} venture={v} index={i} />
          ))}
        </Reveal>
        <div className="mt-12">
          <ButtonLink to="/ventures" variant="secondary" arrow>View all ventures</ButtonLink>
        </div>
      </div>
    </section>
  )
}
