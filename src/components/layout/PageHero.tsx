import type { ReactNode } from 'react'
import { SectionHeading } from '../ui/SectionHeading'

export function PageHero({ eyebrow, title, intro }: { eyebrow: string; title: ReactNode; intro?: ReactNode }) {
  return (
    <section className="container-page pt-36 pb-16 md:pt-48 md:pb-24">
      <SectionHeading as="h1" eyebrow={eyebrow} title={title} intro={intro} />
    </section>
  )
}
