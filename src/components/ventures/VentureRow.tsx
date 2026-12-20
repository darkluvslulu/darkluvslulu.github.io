import { Link } from 'react-router'
import type { Venture } from '../../types/venture'
import { Arrow } from '../ui/Button'

/** Editorial index row used on the homepage. */
export function VentureRow({ venture, index }: { venture: Venture; index: number }) {
  return (
    <Link
      to={`/ventures/${venture.slug}`}
      className="group grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-4 gap-y-2 border-t border-line py-7 transition-colors md:grid-cols-[4rem_14rem_1fr_11rem_auto] md:py-9"
    >
      <span className="font-sans text-xs tabular-nums text-fg-muted">{String(index + 1).padStart(2, '0')}</span>
      <span className="flex items-center gap-3">
        <span aria-hidden="true" className="size-2 rounded-full" style={{ background: venture.theme.accent }} />
        <span className="font-display text-xl font-semibold tracking-[0.14em] text-fg transition-colors group-hover:text-highlight md:text-2xl">
          {venture.name}
        </span>
      </span>
      <span className="col-start-2 col-end-4 text-sm text-fg-muted md:col-auto md:text-base">{venture.summary}</span>
      <span className="col-start-2 text-xs uppercase tracking-[0.14em] text-rose-2 md:col-auto">{venture.category}</span>
      <span className="col-start-3 row-start-1 justify-self-end text-fg-muted transition-colors group-hover:text-rose md:col-auto md:row-auto">
        <Arrow />
        <span className="sr-only">View {venture.name}</span>
      </span>
    </Link>
  )
}
