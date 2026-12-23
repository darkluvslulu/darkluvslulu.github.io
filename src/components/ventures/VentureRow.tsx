import { Link } from 'react-router'
import type { Venture } from '../../types/venture'
import { Arrow } from '../ui/Button'
import { StatusBadge } from '../ui/StatusBadge'

export function VentureRow({ venture, active, onPoint }: { venture: Venture; active: boolean; onPoint: () => void }) {
  return (
    <Link
      to={`/ventures/${venture.slug}`}
      onPointerEnter={onPoint}
      onFocus={onPoint}
      className="group flex items-start gap-5 border-b border-line py-6"
    >
      <span className="min-w-0 flex-1">
        <span className={`block text-2xl font-medium tracking-tight transition-colors duration-(--duration-base) ${active ? 'text-fg' : 'text-fg lg:text-fg-muted'}`}>{venture.name}</span>
        <span className="mt-1.5 block text-fg-muted">{venture.summary}</span>
        <span className="mt-3 block"><StatusBadge status={venture.status} accent={venture.theme.accent} /></span>
      </span>
      <span className="mt-2 text-fg-muted group-hover:text-fg"><Arrow /></span>
    </Link>
  )
}
