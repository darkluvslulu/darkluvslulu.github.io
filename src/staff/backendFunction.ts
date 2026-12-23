import { supabase, type Channel, type Profile } from './client'

/** The address Supabase gave the function in supabase/functions/staff when it was deployed. */
const NAME = 'super-api'

export async function askBackend<T>(body: Record<string, unknown>): Promise<{ data: T } | { status: number }> {
  const { data, error } = await supabase.functions.invoke<T>(NAME, { body })
  if (data) return { data }
  return { status: error && 'context' in error && error.context instanceof Response ? error.context.status : 0 }
}

/**
 * Tells members who aren't here about a message or call. The new action names reach only people who may open the
 * channel. A copy of the function from before private channels doesn't know them, and the old names tell everyone,
 * so those are used only where everyone may know anyway.
 */
export async function tellOthers(what: { message_id: number } | { channel_id: string }, channel: Channel, profiles: readonly Profile[]): Promise<void> {
  const message = 'message_id' in what
  if (channel.dm_a) return void (await askBackend({ action: message ? 'dm-message' : 'dm-call', ...what }))
  const answer = await askBackend({ action: message ? 'channel-message' : 'channel-call', ...what })
  if ('data' in answer || answer.status !== 400) return
  const open = !channel.access || channel.access === 'everyone' || (channel.access === 'staff' && !profiles.some((p) => p.active && p.role === 'member'))
  if (open) await askBackend({ action: message ? 'message' : 'call-started', ...what })
}
