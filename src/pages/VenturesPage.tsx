import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { Closing } from '../components/sections/Closing'
import { VentureCard } from '../components/ventures/VentureCard'
import { Reveal } from '../components/ui/Reveal'
import { ventures } from '../data/ventures'

export default function VenturesPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Ventures"
        title="Six ventures. Six identities."
        intro="Each ROZE venture is independent, with its own design language and direction. All are currently in development — nothing here is presented as a released product."
      />
      <section aria-label="Venture portfolio" className="container-page pb-(--spacing-section)">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ventures.map((v, i) => (
            <Reveal as="li" key={v.slug} delay={(i % 3) * 0.06}>
              <VentureCard venture={v} />
            </Reveal>
          ))}
        </ul>
      </section>
      <Closing />
    </Page>
  )
}
