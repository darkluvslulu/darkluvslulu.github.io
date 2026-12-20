import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { Philosophy } from '../components/sections/Philosophy'
import { Closing } from '../components/sections/Closing'
import { Reveal } from '../components/ui/Reveal'

const blocks = [
  {
    title: 'Purpose',
    body: [
      'ROZE exists to build things that deserve to exist — products and experiences made with care, by people who would want to use them.',
      'It is an emerging group, not a conglomerate. Its ambition shows in the quality of what it makes rather than in its size.',
    ],
  },
  {
    title: 'An independent venture model',
    body: [
      'Every ROZE venture is independent. TEMPO, MATTER, LUAV, SORA, FAULTLINE and LUMORA each have their own identity, audience and direction — and they are designed to look and feel that way.',
      'ROZE is what they share underneath: standards for craft and honesty, and a long view of what is worth building.',
    ],
  },
  {
    title: 'Thoughtful engineering',
    body: [
      'We prefer measured work over noise. That means testing what we build, reporting capability honestly and not claiming more than a product can do.',
      'In security work especially, that discipline is not optional — it is the product.',
    ],
  },
  {
    title: 'Responsible technology',
    body: [
      'Technology shapes how people work, play and protect themselves. We try to build with that responsibility in mind: respecting users’ attention, privacy and trust.',
    ],
  },
  {
    title: 'The long term',
    body: [
      'Most ROZE ventures are early. Some will take years to mature. We are comfortable with that — the goal is to make things that remain useful, not things that are merely new.',
    ],
  },
]

export default function AboutPage() {
  return (
    <Page>
      <PageHero
        eyebrow="About"
        title="One group. Many directions."
        intro="ROZE Group is the independent parent behind a small portfolio of ventures across technology, security, productivity, community, gaming and entertainment."
      />
      <section className="border-t border-line">
        <div className="container-page py-(--spacing-section)">
          <div className="divide-y divide-line border-y border-line">
            {blocks.map((b) => (
              <Reveal key={b.title} as="article" className="grid gap-6 py-12 md:grid-cols-12 md:py-16">
                <h2 className="text-2xl md:col-span-4 md:text-3xl">{b.title}</h2>
                <div className="space-y-5 text-lead text-fg-muted md:col-span-7 md:col-start-6">
                  {b.body.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Philosophy title="What we hold to." />
      <Closing />
    </Page>
  )
}
