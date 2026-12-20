import { useRef, useState, type FormEvent } from 'react'
import { site } from '../../data/site'
import { limits, mailtoHref, validateContact, type ContactErrors, type ContactInput } from '../../lib/contact'
import { TextAreaField, TextField } from '../ui/Field'
import { Arrow } from '../ui/Button'
import { buttonClass } from '../../lib/button'

type Mode = 'endpoint' | 'mailto' | 'unconfigured'
type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'mail-opened' }
  | { kind: 'error'; message: string }

const empty: ContactInput = { name: '', email: '', subject: '', message: '' }
const mode: Mode = site.contactEndpoint ? 'endpoint' : site.contactEmail ? 'mailto' : 'unconfigured'

/**
 * Delivery depends on configuration (see README → Contact form):
 *  - VITE_CONTACT_ENDPOINT: POSTs JSON and reports the real HTTP outcome.
 *  - VITE_CONTACT_EMAIL: validates, then opens the visitor's email app. Never claims the message was sent.
 *  - neither: the form is shown disabled with an honest notice.
 */
export function ContactForm() {
  const [values, setValues] = useState<ContactInput>(empty)
  const [errors, setErrors] = useState<ContactErrors>({})
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [website, setWebsite] = useState('') // honeypot
  const formRef = useRef<HTMLFormElement>(null)
  const disabled = mode === 'unconfigured'

  const update = (k: keyof ContactInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (disabled || status.kind === 'sending') return
    const found = validateContact(values)
    setErrors(found)
    const firstInvalid = (Object.keys(found) as (keyof ContactInput)[]).find((k) => found[k])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus()
      return
    }
    if (website) return // bot

    if (mode === 'mailto') {
      window.location.href = mailtoHref(site.contactEmail, values)
      setStatus({ kind: 'mail-opened' })
      return
    }
    setStatus({ kind: 'sending' })
    try {
      const res = await fetch(site.contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          subject: values.subject.trim(),
          message: values.message.trim(),
        }),
      })
      if (!res.ok) throw new Error(`The server responded with ${res.status}.`)
      setStatus({ kind: 'sent' })
      setValues(empty)
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Network error.' })
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-describedby="form-status" className="rounded-card border border-line bg-black/60 p-6 backdrop-blur-md sm:p-10">
      {disabled && (
        <div role="note" className="mb-8 rounded-xl border border-line bg-surface p-5 text-sm text-fg-muted">
          <p className="font-medium text-fg">Online enquiries are not open yet.</p>
          <p className="mt-2">This form is not connected to a delivery service, so it cannot send messages. It will be enabled once an official contact channel is in place.</p>
        </div>
      )}
      <fieldset disabled={disabled} className="grid gap-6 disabled:opacity-60 sm:grid-cols-2">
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
          <p className="text-xs text-fg-muted">
            {mode === 'mailto' ? 'Submitting opens your email app with this message ready to send.' : 'All fields are required.'}
          </p>
          <button type="submit" className={`${buttonClass('primary')} disabled:cursor-not-allowed`} aria-disabled={disabled || status.kind === 'sending'}>
            {disabled ? 'Unavailable' : status.kind === 'sending' ? 'Sending…' : mode === 'mailto' ? 'Continue in email' : 'Send message'}
            {!disabled && <Arrow />}
          </button>
        </div>
      </fieldset>
      <div id="form-status" role="status" aria-live="polite" className="text-sm empty:hidden">
        {status.kind === 'sent' && <p className="mt-6 text-highlight">Thank you — your message was delivered. We’ll reply to the email address you provided.</p>}
        {status.kind === 'mail-opened' && <p className="mt-6 text-fg-muted">Your email app should now be open with the message drafted. It is sent only when you press send there.</p>}
        {status.kind === 'error' && <p className="mt-6 text-[#e8b4b4]">Your message could not be sent. {status.message} Please try again later.</p>}
      </div>
    </form>
  )
}
