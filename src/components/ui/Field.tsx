import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'

const control =
  'mt-2 block w-full rounded-xl border bg-bg px-4 py-3 text-base text-fg placeholder:text-fg-muted/60 transition-colors focus:border-rose focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-[#e0a3a3]'

interface Base {
  label: string
  name: string
  error?: string | undefined
  hint?: string
}

export function TextField({ label, name, error, hint, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium text-fg">{label}</label>
      <input id={name} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={`${control} border-line`} {...rest} />
      {hint && <p id={`${name}-hint`} className="mt-2 text-xs text-fg-muted">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-2 text-sm text-[#e8b4b4]">{error}</p>}
    </div>
  )
}

export function TextAreaField({ label, name, error, hint, ...rest }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium text-fg">{label}</label>
      <textarea id={name} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={`${control} min-h-40 resize-y border-line`} {...rest} />
      {hint && <p id={`${name}-hint`} className="mt-2 text-xs text-fg-muted">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-2 text-sm text-[#e8b4b4]">{error}</p>}
    </div>
  )
}
