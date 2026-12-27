import type { NewsPost } from '../lib/news'
import { createClient } from '@supabase/supabase-js'
import { backend } from '../data/backend'
import type { Tier } from './tiers'

// `type`, not `interface`: Supabase's generics need implicit index signatures.
export type Profile = {
  id: string
  display_name: string
  role: 'admin' | 'staff' | 'member'
  active: boolean
  created_at: string
  avatar_path?: string | null
  hue?: number | null
  banner?: string | null
  status?: string
  bio?: string
  /** Their Twitch name, as they typed it: nobody has checked that it is theirs. */
  twitch?: string | null
  /** Where they stand in the directory. It gives no access: only role does. */
  tier?: Tier
  title?: string
  department?: string
  muted_until?: string | null
}
export type Channel = { id: string; name: string; description: string; created_at: string; dm_a?: string | null; dm_b?: string | null; emoji?: string | null; hue?: number | null } & Partial<ChannelRules>
export type ChannelRules = {
  kind: 'text' | 'voice'
  access: 'everyone' | 'staff' | 'admins' | 'members'
  section: string
  /** Only admins write here. */
  announce: boolean
  max_people: number | null
  position: number
}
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
  /** Voice messages, from the phone app: how loud each part is, one hex digit per bar. */
  media_wave?: string | null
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
export type Announcement = { id: string; body: string; author_id: string | null; created_at: string; audience?: Audience }
export type Audience = 'staff' | 'everyone'
export type Happening = { id: string; title: string; details: string; starts_at: string; audience: Audience; created_by: string | null; created_at: string }
export type Going = { event_id: string; user_id: string }
export type Guest = { channel_id: string; member_id: string }
export type Report = { id: string; reporter_id: string | null; member_id: string | null; message_id: number | null; excerpt: string; reason: string; status: 'open' | 'closed'; created_at: string }
/** Sent by a visitor through the website's contact form. */
export type Enquiry = { id: string; name: string; email: string; subject: string; message: string; status: 'open' | 'closed'; created_at: string }
export type LogLine = { id: number; created_at: string; actor_id: string | null; actor: string; action: string; target: string; detail: string }
export type CeremonyRules = { questions: string[]; votes_needed: number }
export type Application = { user_id: string; answers: { question: string; answer: string }[]; status: 'answering' | 'open' | 'accepted' | 'declined'; yes: number; created_at: string; discord: string; invited_at: string | null }
export type Vote = { user_id: string; voter_id: string; in_favour: boolean; created_at: string }
/** A message meant for this member. */
export type Note = Pick<Message, 'id' | 'channel_id' | 'author_id' | 'body' | 'media_type' | 'created_at'> & { kind: 'direct' | 'reply' | 'mention'; seen: boolean }

/** Must match the list in supabase/setup.sql. */
export const EMOJI = ['👍', '❤️', '😂', '🔥', '🎉', '👀', '😮', '✅'] as const

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] }
type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Record<string, never>, Partial<Pick<Profile, 'display_name' | 'avatar_path' | 'hue' | 'banner' | 'status' | 'bio' | 'twitch'>>>
      channels: Table<Channel, { name: string; description: string } & Partial<ChannelRules>, Partial<Pick<Channel, 'name' | 'description' | 'emoji' | 'hue'>> & Partial<Omit<ChannelRules, 'kind'>>>
      messages: Table<Message, Pick<Message, 'channel_id' | 'body' | 'media_path' | 'media_type' | 'media_width' | 'media_height' | 'reply_to'>, { body: string }>
      reactions: Table<Reaction, { message_id: number; emoji: string }, Record<string, never>>
      tasks: Table<Task, TaskFields, Partial<TaskFields>>
      announcements: Table<Announcement, { body: string; audience?: Audience }, Record<string, never>>
      events: Table<Happening, Pick<Happening, 'title' | 'details' | 'starts_at' | 'audience'>, Record<string, never>>
      event_going: Table<Going, { event_id: string }, Record<string, never>>
      channel_members: Table<Guest, Guest, Record<string, never>>
      reports: Table<Report, Record<string, never>, { status: Report['status'] }>
      enquiries: Table<Enquiry, Record<string, never>, { status: Enquiry['status'] }>
      news: Table<NewsPost, Pick<NewsPost, 'title' | 'body' | 'venture'>, Pick<NewsPost, 'title' | 'body' | 'venture'>>
      ceremony: Table<CeremonyRules, Record<string, never>, Record<string, never>>
      applications: Table<Application, Record<string, never>, Record<string, never>>
      application_votes: Table<Vote, Record<string, never>, Record<string, never>>
      site_state: Table<{ only_one: boolean; locked_at: string | null; locked_by: string | null }, Record<string, never>, Record<string, never>>
      admin_log: Table<LogLine, Record<string, never>, Record<string, never>>
    }
    Views: Record<string, never>
    Functions: {
      set_member: { Args: { member: string; new_role: Profile['role']; new_active: boolean }; Returns: undefined }
      set_member_place: { Args: { member: string; new_tier: Tier; new_title: string; new_department: string }; Returns: undefined }
      set_timeout: { Args: { member: string; minutes: number }; Returns: undefined }
      report: { Args: { about_member: string | null; about_message: number | null; why: string }; Returns: undefined }
      mark_read: { Args: { channel: string; upto: number }; Returns: undefined }
      unread: { Args: Record<string, never>; Returns: { channel_id: string; unread: number }[] }
      inbox: { Args: Record<string, never>; Returns: Note[] }
      my_access: { Args: Record<string, never>; Returns: string }
      set_lockdown: { Args: { locked: boolean }; Returns: undefined }
      apply_to_join: { Args: { answers: string[]; discord_name: string }; Returns: undefined }
      vote: { Args: { applicant: string; in_favour: boolean | null }; Returns: undefined }
      accept_application: { Args: { applicant: string }; Returns: undefined }
      mark_invited: { Args: { applicant: string }; Returns: undefined }
      close_application: { Args: { applicant: string; try_again: boolean }; Returns: undefined }
      set_ceremony: { Args: { new_questions: string[]; new_votes: number }; Returns: undefined }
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

export const supabase = createClient<Database>(backend.url, backend.publishableKey, { realtime: { heartbeatIntervalMs: 15_000 } })

/** Turns a database error into something a person can act on. */
export function explain(error: { code?: string; message: string }): string {
  if (error.code === '42501') return 'You don’t have permission to do that.'
  if (['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error.code ?? '')) return 'This needs the latest database script. Ask an admin to run it in Supabase.'
  if (error.code === 'PT423') return 'An admin has locked the portal for now, so only admins can do this.'
  if (error.code === 'PT429') return 'That’s a lot at once. Wait a moment and try again.'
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

export const isVoice = (c: Channel) => c.kind === 'voice'
export const roleName = (p: Profile) => ({ admin: 'Admin', staff: 'Staff', member: 'Member' })[p.role]
/** Whether an admin has paused their messages and microphone. */
export const isPaused = (p: Profile) => !!p.muted_until && Date.parse(p.muted_until) > Date.now()

/** Who a channel is for, to list them beside it. The database applies the same rule to what anyone can actually open. */
export const mayOpen = (p: Profile, c: Channel, guests: ReadonlySet<string>) =>
  p.active && (p.role === 'admin' || c.access === 'everyone' || (c.access === 'members' ? guests.has(p.id) : c.access !== 'admins' && p.role === 'staff'))

/** The other person in a direct chat. */
export const dmPartner = (c: Channel, me: string) => (c.dm_a === me ? c.dm_b : c.dm_a) ?? undefined

export const channelLabel = (c: Channel, me: string, people: ReadonlyMap<string, Profile>) =>
  c.dm_a ? people.get(dmPartner(c, me) ?? '')?.display_name ?? 'Former member' : `#${c.name}`

export const preview = (m: Pick<Message, 'body' | 'media_type'>) => m.body.replace(/```(?:[\w+-]*\n)?|\*\*|`/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) || (m.media_type?.startsWith('video/') ? 'Sent a video' : m.media_type?.startsWith('audio/') ? 'Sent a voice message' : 'Sent a picture')
