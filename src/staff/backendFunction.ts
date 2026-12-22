import { supabase } from './client'

/** The address Supabase gave the function in supabase/functions/staff when it was deployed. */
const NAME = 'super-api'

export async function askBackend<T>(body: Record<string, unknown>): Promise<{ data: T } | { status: number }> {
  const { data, error } = await supabase.functions.invoke<T>(NAME, { body })
  if (data) return { data }
  return { status: error && 'context' in error && error.context instanceof Response ? error.context.status : 0 }
}
