import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { ContactForm } from '../components/sections/ContactForm'
import { Reveal } from '../components/ui/Reveal'

const topics = [
  { t: 'Business enquiries', d: 'Partnerships, collaboration and opportunities related to ROZE or one of its ventures.' },
  { t: 'Venture questions', d: 'Questions about TEMPO, MATTER, LUAV, SORA, FAULTLINE or LUMORA.' },
  { t: 'Everything else', d: 'Ideas, feedback or anything you think we should hear.' },
]

export default function ContactPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Contact"
        title="Let’s talk."
        intro="Have an opportunity, question or idea worth exploring? Tell us a little about it and we’ll read every message."
      />
      <section className="container-page grid gap-14 pb-(--spacing-section) lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <ul className="divide-y divide-line border-y border-line">
            {topics.map((x) => (
              <li key={x.t} className="py-6">
                <h2 className="text-lg font-medium">{x.t}</h2>
                <p className="mt-2 text-sm text-fg-muted">{x.d}</p>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="lg:col-span-8" delay={0.08}>
          <ContactForm />
        </Reveal>
      </section>
    </Page>
  )
}
