import { principles } from '../../data/site'
import { Reveal } from '../ui/Reveal'

export function Philosophy({ title = 'Built with intention.' }: { title?: string }) {
  return (
    <section aria-labelledby="philosophy-title" className="border-t border-line">
      <div className="container-page py-(--spacing-section)">
        <Reveal><h2 id="philosophy-title" className="text-title">{title}</h2></Reveal>
        <ol className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((p) => (
            <li key={p.n}>
              <h3 className="text-base font-medium">{p.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{p.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
