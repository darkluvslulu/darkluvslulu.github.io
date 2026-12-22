import { createClient } from '@supabase/supabase-js'
import { backend } from '../data/backend'

// `type`, not `interface`: Supabase's generics need implicit index signatures.
export type Profile = {
  id: string
  display_name: string
  role: 'admin' | 'staff'
  active: boolean
  created_at: string
  avatar_path?: string | null
}
export type Channel = { id: string; name: string; description: string; created_at: string }
export type Message = {
  id: number
  channel_id: string
  author_id: string | null
  body: string
  created_at: string
  edited_at: string | null
  media_path?: string | null
  media_type?: string | null
  media_width?: number | null
  media_height?: number | null
}

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] }
type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Record<string, never>, { display_name?: string; avatar_path?: string | null }>
      channels: Table<Channel, { name: string; description: string }, { name?: string; description?: string }>
      messages: Table<Message, Pick<Message, 'channel_id' | 'body' | 'media_path' | 'media_type' | 'media_width' | 'media_height'>, { body: string }>
    }
    Views: Record<string, never>
    Functions: {
      set_member: { Args: { member: string; new_role: Profile['role']; new_active: boolean }; Returns: undefined }
      save_push_device: { Args: { device_endpoint: string; device_p256dh: string; device_auth: string }; Returns: undefined }
      forget_push_device: { Args: { device_endpoint: string }; Returns: undefined }
    }
  }
}

// Invite and password-reset links land here with their type in the URL fragment.
// Read it before the client consumes and clears it.
const linkType = new URLSearchParams(window.location.hash.slice(1)).get('type')
export const arrivedByEmailLink = linkType === 'invite' || linkType === 'recovery'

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

/** A steady, muted colour per person, so initials are easy to tell apart. */
export function personHue(id: string): number {
  let n = 0
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 360
  return n
}
