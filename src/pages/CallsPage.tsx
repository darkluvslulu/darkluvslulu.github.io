import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { Arrow } from '../components/ui/Button'
import { Meter } from '../components/ui/Meter'
import { buttonClass } from '../lib/button'
import { useSiteLatency } from '../lib/latency'

const features = [
  { title: 'Voice channels', body: 'Always-open rooms you can drop into. You see who is there before you join.' },
  { title: 'Video and screen sharing', body: 'Turn on a camera, share a screen, or let your Twitch stream play as your picture.' },
  { title: 'Private by design', body: 'Every channel has its own access. The server decides who gets in, not the page.' },
  { title: 'Chat alongside', body: 'Messages, replies, reactions and files stay next to the call.' },
] as const

export default function CallsPage() {
  const ms = useSiteLatency(5000)
  return (
    <Page>
      <PageHero title="Talk like you’re in the room." intro="ROZE Calls is where our members talk: voice, video, screen sharing and chat, in one private place." />
      <section className="container-page pb-(--spacing-section)">
        {/* A full page load, not <Link>: the portal has its own security policy. */}
        <a href={`${import.meta.env.BASE_URL}staff/?open=calls`} className={buttonClass()}>Open Calls<Arrow /></a>
        <p className="mt-4 text-sm text-fg-muted">For approved members. You’ll be asked to sign in.</p>
        <ul className="mt-16 grid gap-10 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => <li key={f.title}><h2 className="text-base font-medium">{f.title}</h2><p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{f.body}</p></li>)}
        </ul>
      </section>
      <section aria-labelledby="connection-title" className="border-t border-line">
        <div className="container-page grid gap-10 py-(--spacing-section) lg:grid-cols-[1fr_1.2fr] lg:gap-20">
          <div>
            <h2 id="connection-title" className="text-title">Your connection, right now</h2>
            <p className="mt-5 max-w-md text-fg-muted">
              This is a real measurement: how long a small request from your browser to this website takes to come back. In a call, a second meter measures the voice connection itself, which can be faster or slower.
            </p>
          </div>
          <p role="group" aria-label="Website connection" className="self-center"><Meter ms={ms} words className="text-3xl font-medium md:text-4xl" /></p>
        </div>
      </section>
    </Page>
  )
}
