export type Variant = 'primary' | 'secondary' | 'text'

const base =
  'group inline-flex min-h-11 items-center justify-center gap-2 rounded-control text-sm font-medium transition-colors duration-(--duration-base)'
const variants: Record<Variant, string> = {
  primary: 'bg-fg px-5 text-bg hover:bg-highlight',
  secondary: 'border border-edge px-5 text-fg hover:border-fg-muted/50 hover:bg-surface',
  text: 'text-fg hover:text-accent',
}

export const buttonClass = (variant: Variant = 'primary') => `${base} ${variants[variant]}`
