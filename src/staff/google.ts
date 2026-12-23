import { backend } from '../data/backend'
import { supabase } from './client'

// Google returns straight to this page with a signed ID token, which Supabase then checks.
// Google's screen therefore names this site rather than the Supabase project, and no
// Google script is loaded. Only the email address is requested, not the name or photo.

const KEY = 'roze-google-sign-in'
const APPLY_ERROR = 'roze-apply-error'
const FAILED = 'Google sign-in didn’t work. Please try again.'
const redirectUri = () => `${window.location.origin}${import.meta.env.BASE_URL}staff/`

const random = () => crypto.randomUUID() + crypto.randomUUID()

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Leaves the page for Google's account picker. */
export async function startGoogleSignIn(from: 'staff' | 'apply' = 'staff'): Promise<void> {
  // `state` proves the reply belongs to this tab; `nonce` ties the token to this attempt.
  const state = random()
  const nonce = random()
  sessionStorage.setItem(KEY, JSON.stringify({ state, nonce, from }))
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: backend.googleClientId,
    redirect_uri: redirectUri(),
    response_type: 'id_token',
    scope: 'openid email',
    prompt: 'select_account',
    state,
    nonce: await sha256(nonce),
  }).toString()
  window.location.assign(url)
}

/** Why a sign-in from the Apply page failed, once. */
export function takeApplyError(): string {
  const message = sessionStorage.getItem(APPLY_ERROR) ?? ''
  sessionStorage.removeItem(APPLY_ERROR)
  return message
}

/** Finishes a sign-in after Google returns. Resolves to an error message, or '' on success. */
async function finish(reply: URLSearchParams): Promise<string> {
  const saved = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  const attempt = saved ? (JSON.parse(saved) as Attempt) : null
  const message = await signIn(reply, attempt).catch(() => FAILED)
  if (attempt?.from !== 'apply') return message
  // Google only knows the staff address, so applicants pass through it on their way back.
  if (message) sessionStorage.setItem(APPLY_ERROR, message)
  window.location.replace(`${import.meta.env.BASE_URL}apply/`)
  return new Promise(() => undefined)
}

interface Attempt { state: string; nonce: string; from?: 'staff' | 'apply' }

async function signIn(reply: URLSearchParams, attempt: Attempt | null): Promise<string> {
  if (!attempt || reply.get('state') !== attempt.state) return FAILED
  const token = reply.get('id_token')
  if (!token) return reply.get('error') === 'access_denied' ? 'Google sign-in was cancelled.' : FAILED
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: attempt.nonce })
  if (!error) return ''
  return error.code === 'signup_disabled' || /saving new user/i.test(error.message) ? 'New accounts are closed at the moment. Ask an admin.' : FAILED
}

const reply = new URLSearchParams(window.location.hash.slice(1))
const isReply = reply.has('state') && (reply.has('id_token') || reply.has('error'))
// Take the token out of the address bar and history.
if (isReply) window.history.replaceState(window.history.state, '', window.location.pathname)

/** Set only when this page load is Google's reply. Runs once, however often React renders. */
export const googleReply: Promise<string> | undefined = isReply ? finish(reply).catch(() => FAILED) : undefined
