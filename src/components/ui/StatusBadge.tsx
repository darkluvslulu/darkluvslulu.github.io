import type { VentureStatus } from '../../types/venture'

export function StatusBadge({ status, accent }: { status: VentureStatus; accent?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-fg-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: accent ?? 'var(--color-accent)' }} />
      {status}
    </span>
  )
}
