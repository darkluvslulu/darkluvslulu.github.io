import { useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
import { isFirstPaint } from '../../lib/firstPaint'
import { limits, sendEnquiry, validateContact, type ContactErrors, type ContactInput } from '../../lib/contact'
import { TextAreaField, TextField } from '../ui/Field'
import { Arrow } from '../ui/Button'
import { buttonClass } from '../../lib/button'

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string }

const empty: ContactInput = { name: '', email: '', subject: '', message: '' }

/** Sends to the admins' list in the staff portal, and says so only once the database has stored it. */
export function ContactForm() {
  // A venture page's "Ask about" link fills in the subject. Not after a refresh: the ready-made page starts empty.
  const from = useLocation().state as { subject?: unknown } | null
  const [values, setValues] = useState<ContactInput>(() => ({ ...empty, subject: !isFirstPaint() && typeof from?.subject === 'string' ? from.subject : '' }))
  const [errors, setErrors] = useState<ContactErrors>({})
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [website, setWebsite] = useState('') // honeypot
  const formRef = useRef<HTMLFormElement>(null)

  const update = (k: keyof ContactInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (status.kind === 'sending') return
    const found = validateContact(values)
    setErrors(found)
    const firstInvalid = (Object.keys(found) as (keyof ContactInput)[]).find((k) => found[k])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus()
      return
    }
    if (website) return setStatus({ kind: 'error', message: 'Please leave the hidden Website field empty.' }) // usually a bot

    setStatus({ kind: 'sending' })
    const problem = await sendEnquiry(values)
    setStatus(problem ? { kind: 'error', message: problem } : { kind: 'sent' })
    if (!problem) setValues(empty)
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-describedby="form-status" className="rounded-card border border-line bg-bg-2 p-6 sm:p-10">
      <fieldset className="grid gap-6 sm:grid-cols-2">
        <legend className="sr-only">Enquiry details</legend>
        <TextField label="Name" name="name" autoComplete="name" required maxLength={limits.name} value={values.name} onChange={update('name')} error={errors.name} />
        <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={limits.email} value={values.email} onChange={update('email')} error={errors.email} />
        <div className="sm:col-span-2">
          <TextField label="Subject" name="subject" required maxLength={limits.subject} value={values.subject} onChange={update('subject')} error={errors.subject} />
        </div>
        <div className="sm:col-span-2">
          <TextAreaField label="Message" name="message" required maxLength={limits.message} value={values.message} onChange={update('message')} error={errors.message} hint={`${values.message.length} / ${limits.message}`} />
        </div>
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        </div>
        <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-fg-muted">All fields are required. Only ROZE admins can read your message.</p>
          <button type="submit" className={buttonClass('primary')} aria-disabled={status.kind === 'sending'}>
            {status.kind === 'sending' ? 'Sending…' : 'Send message'}
            <Arrow />
          </button>
        </div>
      </fieldset>
      <div id="form-status" role="status" aria-live="polite" className="text-sm empty:hidden">
        {status.kind === 'sent' && <p className="mt-6 text-highlight">Thank you, your message has arrived. If it needs a reply, we’ll write to the email address you gave.</p>}
        {status.kind === 'error' && <p className="mt-6 text-[#e8b4b4]">Your message wasn’t sent. {status.message}</p>}
      </div>
    </form>
  )
}
