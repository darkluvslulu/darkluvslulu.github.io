import { useEffect, useState } from 'react'
import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { fetchTeam, TIERS, type TeamMember, type Tier } from '../lib/team'

export default function TeamPage() {
  const [team, setTeam] = useState<TeamMember[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const stop = new AbortController()
    fetchTeam(stop.signal).then(setTeam, () => { if (!stop.signal.aborted) setFailed(true) })
    return () => stop.abort()
  }, [])

  return (
    <Page>
      <PageHero title="The people behind ROZE." intro="A small team, listed by what they look after. Everyone here chose to be shown." />
      <section aria-label="Staff directory" className="container-page min-h-80 pb-(--spacing-section)">
        {failed && <p role="alert" className="text-fg-muted">The directory couldn’t be loaded. Check your connection and refresh the page.</p>}
        {!failed && !team && <p role="status" className="text-fg-muted">Loading the directory…</p>}
        {team?.length === 0 && <p className="max-w-(--container-prose) text-lead text-fg-muted">Nobody is listed yet. Staff appear here once they switch it on in their own profile.</p>}
        {team && (Object.keys(TIERS) as Tier[]).map((tier) => {
          const people = team.filter((p) => p.tier === tier)
          return people.length > 0 && (
            <div key={tier} className="grid gap-x-12 gap-y-2 border-t border-line py-8 lg:grid-cols-[12rem_1fr]">
              <h2 className="pt-3 text-base font-medium text-fg-muted">{TIERS[tier]}</h2>
              <ul className="grid gap-x-10 sm:grid-cols-2">
                {people.map((p) => (
                  <li key={p.name} className="flex gap-4 py-3">
                    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full text-sm font-medium" style={{ background: `hsl(${p.hue ?? 258} 28% 26%)` }}>{[...p.name][0]?.toUpperCase()}</span>
                    <div className="min-w-0">
                      <h3 className="text-base font-medium [overflow-wrap:anywhere]">{p.name}</h3>
                      <p className="text-sm text-fg-muted">{[p.title, p.department].filter(Boolean).join(', ') || TIERS[tier]}</p>
                      {p.bio && <p className="mt-2 text-sm leading-relaxed text-fg-muted [overflow-wrap:anywhere] whitespace-pre-line">{p.bio}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>
    </Page>
  )
}
