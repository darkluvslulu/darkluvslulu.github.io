export type Variant = 'primary' | 'secondary' | 'text'

const base =
  'group inline-flex min-h-11 items-center justify-center gap-2 rounded-pill text-sm font-medium transition-colors duration-(--duration-base) ease-(--ease-out-soft)'
const variants: Record<Variant, string> = {
  primary: 'bg-fg px-6 text-bg hover:bg-highlight',
  secondary: 'border border-line px-6 text-fg hover:border-rose-2 hover:bg-surface',
  text: 'text-fg hover:text-rose',
}

export const buttonClass = (variant: Variant = 'primary') => `${base} ${variants[variant]}`
