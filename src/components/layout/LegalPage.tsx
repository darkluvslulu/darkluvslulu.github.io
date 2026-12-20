import type { ReactNode } from 'react'
import { Page } from './Page'
import { PageHero } from './PageHero'

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <Page>
      <PageHero eyebrow="Legal" title={title} intro={`Last updated ${updated}.`} />
      <section className="container-page pb-(--spacing-section)">
        <div className="max-w-(--container-prose) space-y-5 border-t border-line pt-12 text-fg-muted [&_a]:text-fg [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
          {children}
        </div>
      </section>
    </Page>
  )
}
