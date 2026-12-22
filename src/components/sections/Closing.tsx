import { ButtonLink } from '../ui/Button'
import { Reveal } from '../ui/Reveal'

export function Closing() {
  return (
    <section aria-labelledby="closing-title" className="border-t border-line">
      <Reveal className="container-page flex flex-col items-start gap-10 py-(--spacing-section) md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <h2 id="closing-title" className="text-title">The next chapter starts with an idea.</h2>
          <p className="mt-6 text-lead text-fg-muted">Have an opportunity, question or idea worth exploring?</p>
        </div>
        <ButtonLink to="/contact" arrow className="shrink-0">Get in touch</ButtonLink>
      </Reveal>
    </section>
  )
}
