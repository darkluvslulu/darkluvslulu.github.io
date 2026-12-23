import { supabase } from './client'

// Two-step login: a six-digit code from an authenticator app. The database decides who needs one and refuses
// everything until it was given (private.login_is_enough in supabase/setup.sql); this only asks for it.

/** 'setup': an admin without it, only with an older database script. 'code': turned on, not given yet. 'locked': reading only, during a lockdown. */
export type Access = 'ok' | 'locked' | 'code' | 'setup' | 'waiting'
export type Phone = { id: string; added: string }
export type NewPhone = { id: string; picture: string; secret: string }

const TRY_AGAIN = 'Something went wrong. Please try again.'
const say = (code: string | undefined) =>
  code === 'mfa_verification_failed' ? 'That code isn’t right. Codes change every 30 seconds, so try the newest one, and check your phone’s clock is set automatically.'
    : code === 'mfa_challenge_expired' ? 'That took a little too long. Enter the newest code.'
      : code?.startsWith('over_') ? 'Too many tries. Wait a few minutes, then try again.'
        : code === 'insufficient_aal' ? 'Sign out and in again with your code first.'
          : TRY_AGAIN

export async function phones(): Promise<Phone[]> {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data.totp.map((f) => ({ id: f.id, added: f.created_at }))
}

export async function startPhone(): Promise<NewPhone | { error: string }> {
  const { data: known } = await supabase.auth.mfa.listFactors()
  // Left over from a set-up that was never finished.
  for (const f of known?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'ROZE', friendlyName: `ROZE ${new Date().toISOString()}` })
  if (error) return { error: say(error.code) }
  return { id: data.id, picture: data.totp.qr_code, secret: data.totp.secret }
}

/** Returns what went wrong, or '' once the login counts as two-step. */
export async function giveCode(typed: string, phone?: string): Promise<string> {
  const code = typed.replace(/\D/g, '')
  if (code.length !== 6) return 'Enter the 6 digits from your app.'
  try {
    let problem = TRY_AGAIN
    // The code doesn't say which phone it came from.
    for (const factorId of phone ? [phone] : (await phones()).map((p) => p.id)) {
      const { data, error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
      if (data) {
        await supabase.realtime.setAuth(data.access_token) // the library doesn't pass the better login on to live updates
        return ''
      }
      problem = say(error.code)
      if (error.code !== 'mfa_verification_failed') break
    }
    return problem
  } catch {
    return 'Couldn’t reach the server. Check your connection and try again.'
  }
}

export async function removePhone(id: string): Promise<string> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
  if (error) return say(error.code)
  await supabase.auth.refreshSession()
  return ''
}
