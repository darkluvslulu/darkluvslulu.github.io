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
  hue?: number | null
  banner?: string | null
  status?: string
  bio?: string
  /** Their Twitch name, as they typed it: nobody has checked that it is theirs. */
  twitch?: string | null
}
export type Channel = { id: string; name: string; description: string; created_at: string; dm_a?: string | null; dm_b?: string | null; emoji?: string | null; hue?: number | null }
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
  reply_to?: number | null
  pinned_at?: string | null
}
export type Reaction = { id: number; message_id: number; user_id: string; emoji: string }
export type Task = {
  id: string
  title: string
  details: string
  project: string
  status: 'todo' | 'doing' | 'done'
  assignee_id: string | null
  due_on: string | null
  created_by: string | null
  created_at: string
}
export type TaskFields = Omit<Task, 'id' | 'created_by' | 'created_at'>
export type Announcement = { id: string; body: string; author_id: string | null; created_at: string }

/** Must match the list in supabase/setup.sql. */
export const EMOJI = ['👍', '❤️', '😂', '🔥', '🎉', '👀', '😮', '✅'] as const

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] }
type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Record<string, never>, Partial<Pick<Profile, 'display_name' | 'avatar_path' | 'hue' | 'banner' | 'status' | 'bio' | 'twitch'>>>
      channels: Table<Channel, { name: string; description: string }, Partial<Pick<Channel, 'name' | 'description' | 'emoji' | 'hue'>>>
      messages: Table<Message, Pick<Message, 'channel_id' | 'body' | 'media_path' | 'media_type' | 'media_width' | 'media_height' | 'reply_to'>, { body: string }>
      reactions: Table<Reaction, { message_id: number; emoji: string }, Record<string, never>>
      tasks: Table<Task, TaskFields, Partial<TaskFields>>
      announcements: Table<Announcement, { body: string }, Record<string, never>>
    }
    Views: Record<string, never>
    Functions: {
      set_member: { Args: { member: string; new_role: Profile['role']; new_active: boolean }; Returns: undefined }
      open_dm: { Args: { other: string }; Returns: string }
      pin_message: { Args: { message: number; pinned: boolean }; Returns: undefined }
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
  if (['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error.code ?? '')) return 'This needs the latest database script. Ask an admin to run it in Supabase.'
  if (error.code === '23505') return 'That name is taken, or too similar to someone else’s.'
  if (error.code === '22023') return 'That name has hidden or unusual characters. Try a simpler one.'
  if (/fetch|network/i.test(error.message)) return 'Couldn’t reach the server. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}

/** A steady, muted colour per person, so initials are easy to tell apart. */
export function personHue(id: string): number {
  let n = 0
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 360
  return n
}

/** The other person in a direct chat. */
export const dmPartner = (c: Channel, me: string) => (c.dm_a === me ? c.dm_b : c.dm_a) ?? undefined

export const channelLabel = (c: Channel, me: string, people: ReadonlyMap<string, Profile>) =>
  c.dm_a ? people.get(dmPartner(c, me) ?? '')?.display_name ?? 'Former member' : `#${c.name}`

export const preview = (m: Message) => m.body.replace(/```(?:[\w+-]*\n)?|\*\*|`/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) || (m.media_type?.startsWith('video/') ? 'Sent a video' : 'Sent a picture')
