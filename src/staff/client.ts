import { createClient } from '@supabase/supabase-js'
import { backend } from '../data/backend'

// `type`, not `interface`: Supabase's generics need implicit index signatures.
export type Profile = {
  id: string
  display_name: string
  role: 'admin' | 'staff'
  active: boolean
  created_at: string
}
export type Channel = { id: string; name: string; description: string; created_at: string }
export type Message = {
  id: number
  channel_id: string
  author_id: string | null
  body: string
  created_at: string
  edited_at: string | null
}

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] }
type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Record<string, never>, { display_name: string }>
      channels: Table<Channel, { name: string; description: string }, { name?: string; description?: string }>
      messages: Table<Message, { channel_id: string; body: string }, { body: string }>
    }
    Views: Record<string, never>
    Functions: {
      set_member: { Args: { member: string; new_role: Profile['role']; new_active: boolean }; Returns: undefined }
    }
  }
}

// Invite and password-reset links land here with their type in the URL fragment.
// Read it before the client consumes and clears it.
const fragment = new URLSearchParams(window.location.hash.slice(1))
const linkType = fragment.get('type')
export const arrivedByEmailLink = linkType === 'invite' || linkType === 'recovery'

/** Why a Google sign-in came back without a session, if it did. */
export const signInError = (() => {
  const code = fragment.get('error_code') ?? fragment.get('error')
  if (!code) return ''
  if (code === 'signup_disabled') return 'New accounts are closed at the moment. Ask an admin.'
  if (code === 'access_denied') return 'Google sign-in was cancelled.'
  return 'Google sign-in didn’t work. Please try again.'
})()

/** The name given to new accounts until their owner picks one. */
export const isPlaceholderName = (name: string) => /^member-[0-9a-f]{8}$/.test(name)

export const supabase = createClient<Database>(backend.url, backend.publishableKey)

/** Turns a database error into something a person can act on. */
export function explain(error: { code?: string; message: string }): string {
  if (error.code === '42501') return 'You don’t have permission to do that.'
  if (error.code === '23505') return 'That name is already taken.'
  if (/fetch|network/i.test(error.message)) return 'Couldn’t reach the server. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}
