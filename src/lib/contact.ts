export interface ContactInput {
  name: string
  email: string
  subject: string
  message: string
}
export type ContactErrors = Partial<Record<keyof ContactInput, string>>

export const limits = { name: 100, email: 254, subject: 150, message: 5000 } as const
// Pragmatic check: something@something.tld, no spaces. Real verification is the reply itself.
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateContact(v: ContactInput): ContactErrors {
  const e: ContactErrors = {}
  const name = v.name.trim()
  const subject = v.subject.trim()
  const message = v.message.trim()
  if (!name) e.name = 'Please enter your name.'
  else if (name.length > limits.name) e.name = `Please keep your name under ${limits.name} characters.`
  if (!v.email.trim()) e.email = 'Please enter your email address.'
  else if (!emailRe.test(v.email.trim()) || v.email.length > limits.email) e.email = 'Please enter a valid email address, like name@example.com.'
  if (!subject) e.subject = 'Please add a subject.'
  else if (subject.length > limits.subject) e.subject = `Please keep the subject under ${limits.subject} characters.`
  if (message.length < 10) e.message = 'Please write a message of at least 10 characters.'
  else if (message.length > limits.message) e.message = `Please keep your message under ${limits.message} characters.`
  return e
}

export function mailtoHref(to: string, v: ContactInput) {
  const body = `${v.message.trim()}\n\n— ${v.name.trim()} (${v.email.trim()})`
  return `mailto:${to}?subject=${encodeURIComponent(v.subject.trim())}&body=${encodeURIComponent(body)}`
}
