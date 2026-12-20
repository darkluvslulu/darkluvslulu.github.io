interface Props {
  variant?: 'mark' | 'lockup'
  className?: string
}

/** Text wordmark. The slightly open tracking and the rose rule are the only ornament. */
export function Wordmark({ variant = 'mark', className = '' }: Props) {
  if (variant === 'lockup') {
    return (
      <span className={`inline-flex flex-col leading-none ${className}`}>
        <span className="font-display text-2xl font-semibold tracking-[0.32em] text-fg">ROZE</span>
        <span className="mt-2 flex items-center gap-2 font-sans text-[0.625rem] font-medium tracking-[0.62em] text-rose">
          <span aria-hidden="true" className="h-px w-4 bg-rose-2" />
          GROUP
        </span>
      </span>
    )
  }
  return (
    <span className={`group/wm inline-flex items-baseline font-display font-semibold tracking-[0.3em] text-fg ${className}`}>
      ROZE
      <span
        aria-hidden="true"
        className="ml-[-0.1em] inline-block size-[0.28em] rounded-full bg-rose transition-transform duration-(--duration-base) ease-(--ease-out-soft) group-hover/wm:translate-x-0.5"
      />
    </span>
  )
}
