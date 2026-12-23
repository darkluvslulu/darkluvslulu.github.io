import type { ReactNode } from 'react'
import { Reveal } from './Reveal'

interface Props {
  eyebrow?: string
  title: ReactNode
  intro?: ReactNode
  id?: string
  as?: 'h1' | 'h2'
}

export function SectionHeading({ eyebrow, title, intro, id, as = 'h2' }: Props) {
  const H = as
  return (
    <Reveal className="max-w-3xl">
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <H id={id} className={`${as === 'h1' ? 'text-display' : 'text-title'}`}>
        {title}
      </H>
      {intro && <div className="mt-6 max-w-(--container-prose) text-lead text-fg-muted">{intro}</div>}
    </Reveal>
  )
}
