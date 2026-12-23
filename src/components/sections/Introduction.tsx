import { Reveal } from '../ui/Reveal'

export function Introduction() {
  return (
    <section aria-labelledby="intro-title">
      <Reveal className="container-page py-(--spacing-section)">
        <h2 id="intro-title" className="max-w-4xl text-title">
          Independent thinking. Intentional building.{' '}
          <span className="text-fg-muted">
            ROZE Group develops and supports independent ventures across different industries, from productivity software and security engineering to games and entertainment.
          </span>
        </h2>
        <p className="mt-8 max-w-(--container-prose) text-lead text-fg-muted">
          Each venture keeps its own identity and its own direction. ROZE provides the common ground: a shared standard for craft, honesty and long-term thinking.
        </p>
      </Reveal>
    </section>
  )
}
