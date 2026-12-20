import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import type { Venture } from '../../types/venture'
import { VentureMark } from './VentureMark'
import { StatusBadge } from '../ui/StatusBadge'

/** Card rendered in the venture's own palette, so each identity stays independent of ROZE's. */
export function VentureCard({ venture, large = false }: { venture: Venture; large?: boolean }) {
  const t = venture.theme
  return (
    <Link
      to={`/ventures/${venture.slug}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-card border border-line shadow-card"
      style={{ background: t.bg }}
      aria-label={`${venture.name} — ${venture.category}. View profile`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px z-10 rounded-card border border-rose-2 opacity-0 transition-opacity duration-(--duration-base) group-hover:opacity-100"
      />
      <div className={`relative overflow-hidden ${large ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
        <VentureMark
          theme={t}
          className="absolute inset-0 size-full transition-transform duration-700 ease-(--ease-out-soft) group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-4 border-t p-6 sm:p-7" style={{ borderColor: `${t.fg}14`, background: t.surface }}>
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-medium uppercase tracking-[0.16em]" style={{ color: t.muted }}>
            {venture.category}
          </span>
          <StatusBadge status={venture.status} accent={t.accent} />
        </div>
        <div className="flex items-end justify-between gap-4">
          <h3 className="font-display text-2xl font-semibold tracking-[0.14em]" style={{ color: t.fg }}>
            {venture.name}
          </h3>
          <ArrowUpRight
            aria-hidden="true"
            className="size-5 shrink-0 transition-transform duration-(--duration-base) group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            style={{ color: t.accent }}
            strokeWidth={1.5}
          />
        </div>
        <p className="text-sm leading-relaxed" style={{ color: t.muted }}>
          {venture.summary}
        </p>
      </div>
    </Link>
  )
}
