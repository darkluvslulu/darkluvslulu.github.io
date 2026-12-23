import type { ReactNode } from 'react'
import { SectionHeading } from '../ui/SectionHeading'

export function PageHero({ eyebrow, title, intro }: { eyebrow?: string; title: ReactNode; intro?: ReactNode }) {
  return (
    <section className="container-page pt-32 pb-14 md:pt-44 md:pb-20">
      <SectionHeading as="h1" {...(eyebrow && { eyebrow })} title={title} intro={intro} />
    </section>
  )
}
