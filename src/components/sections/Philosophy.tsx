import { principles } from '../../data/site'
import { Reveal } from '../ui/Reveal'

export function Philosophy({ title = 'Built with intention.' }: { title?: string }) {
  return (
    <section aria-labelledby="philosophy-title" className="border-t border-line">
      <div className="container-page grid gap-14 py-(--spacing-section) lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <p className="eyebrow">Philosophy</p>
          <h2 id="philosophy-title" className="mt-5 text-title">{title}</h2>
        </Reveal>
        <ol className="grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:col-span-8">
          {principles.map((p, i) => (
            <Reveal as="li" key={p.n} delay={i * 0.06} className="bg-bg p-8 md:p-10">
              <span className="font-sans text-xs tabular-nums text-rose">{p.n}</span>
              <h3 className="mt-8 text-xl font-medium md:text-2xl">{p.title}</h3>
              <p className="mt-4 text-fg-muted">{p.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
