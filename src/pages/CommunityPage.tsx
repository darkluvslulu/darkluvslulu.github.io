import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { Arrow, ButtonLink } from '../components/ui/Button'
import { buttonClass } from '../lib/button'
import { Reveal } from '../components/ui/Reveal'
import { guidelines } from '../data/site'

const steps = [
  { title: 'Apply.', body: 'SORA isn’t an open server and has no public invite. Tell us who you are and what you’d bring.' },
  { title: 'Be vetted.', body: 'The team reads every application and votes on it.' },
  { title: 'Belong.', body: 'If you’re accepted, an admin sends you a personal invite to SORA on Discord.' },
] as const

export default function CommunityPage() {
  return (
    <Page>
      <PageHero title="Membership isn’t given. It’s earned." intro="SORA is the community of ROZE Group: a small, carefully kept circle built on trust and mutual respect." />
      <section aria-labelledby="joining-title" className="container-page pb-(--spacing-section)">
        <h2 id="joining-title" className="sr-only">How people join</h2>
        <ol className="grid gap-10 border-t border-line pt-10 md:grid-cols-3">
          {steps.map((s) => <li key={s.title}><h3 className="text-lg font-medium">{s.title}</h3><p className="mt-2 text-fg-muted">{s.body}</p></li>)}
        </ol>
        <div className="mt-12 flex flex-wrap gap-3">
          {/* A full page load, not <Link>: applying has its own security policy. */}
          <a href={`${import.meta.env.BASE_URL}apply/`} className={buttonClass()}>Apply to join<Arrow /></a>
          <ButtonLink to="/ventures/sora" variant="secondary" >More about SORA</ButtonLink>
        </div>
      </section>
      <section aria-labelledby="guidelines-title" className="border-t border-line">
        <Reveal className="container-page grid gap-10 py-(--spacing-section) lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 id="guidelines-title" className="text-title">Community guidelines</h2>
            <p className="mt-5 max-w-sm text-fg-muted">They apply wherever ROZE members meet, including on this site.</p>
          </div>
          <dl className="divide-y divide-line">
            {guidelines.map((g) => <div key={g.title} className="py-5 first:pt-0"><dt className="font-medium">{g.title}</dt><dd className="mt-1.5 text-fg-muted">{g.body}</dd></div>)}
          </dl>
        </Reveal>
      </section>
    </Page>
  )
}
