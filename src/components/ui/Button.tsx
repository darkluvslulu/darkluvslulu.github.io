import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonClass, type Variant } from '../../lib/button'

interface Props {
  to: string
  children: ReactNode
  variant?: Variant
  arrow?: boolean
  className?: string
}

export function ButtonLink({ to, children, variant = 'primary', arrow = false, className = '' }: Props) {
  return (
    <Link to={to} className={`${buttonClass(variant)} ${className}`}>
      {children}
      {arrow && <Arrow />}
    </Link>
  )
}

export function Arrow() {
  return (
    <ArrowRight
      aria-hidden="true"
      className="size-4 transition-transform duration-(--duration-base) ease-(--ease-out-soft) group-hover:translate-x-1"
      strokeWidth={1.75}
    />
  )
}

