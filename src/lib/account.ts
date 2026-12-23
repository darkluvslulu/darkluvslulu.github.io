import { backend } from '../data/backend'

// Which account button the public header shows. Only a label and a link: each page checks the login itself.

const TOKEN = `sb-${new URL(backend.url).hostname.split('.')[0]}-auth-token`
const APPLICANT = 'roze-applicant'
const CHANGED = 'roze-account'

export type Account = 'none' | 'applicant' | 'portal'

export function readAccount(): Account {
  try {
    if (localStorage.getItem(TOKEN) === null) return 'none'
    return localStorage.getItem(APPLICANT) === null ? 'portal' : 'applicant'
  } catch {
    return 'none'
  }
}

export function onAccountChange(listener: () => void) {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

/** Remembers whether this browser's login is for an application rather than the portal. */
export function setApplicant(applicant: boolean) {
  try {
    if (applicant) localStorage.setItem(APPLICANT, '1')
    else localStorage.removeItem(APPLICANT)
  } catch { /* storage is off: the header keeps its default */ }
  window.dispatchEvent(new Event(CHANGED))
}
