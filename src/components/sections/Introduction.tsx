import { Reveal } from '../ui/Reveal'

export function Introduction() {
  return (
    <section aria-labelledby="intro-title" className="border-t border-line">
      <div className="container-page grid gap-10 py-(--spacing-section) md:grid-cols-12">
        <Reveal className="md:col-span-5">
          <p className="eyebrow">Who we are</p>
          <h2 id="intro-title" className="mt-5 text-title">Independent thinking. Intentional building.</h2>
        </Reveal>
        <Reveal className="space-y-6 text-lead text-fg-muted md:col-span-6 md:col-start-7 md:pt-12" delay={0.1}>
          <p>
            ROZE Group develops and supports independent ventures across different industries — from productivity software and
            security engineering to games and entertainment.
          </p>
          <p>
            Each venture keeps its own identity and its own direction. ROZE provides the common ground: a shared standard for
            craft, honesty and long-term thinking.
          </p>
        </Reveal>
      </div>
    </section>
  )
}
