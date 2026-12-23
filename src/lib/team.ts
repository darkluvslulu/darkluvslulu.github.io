import { backend } from '../data/backend'

export const TIERS = { founder: 'Founder', executive: 'Executive', management: 'Management', staff: 'Staff' } as const
export type Tier = keyof typeof TIERS

export interface TeamMember { name: string; tier: Tier; title: string; department: string; bio: string; hue: number | null }

/** Staff who switched on "Show me on the public Staff page" in the portal. Nobody else is ever returned. */
export async function fetchTeam(signal: AbortSignal): Promise<TeamMember[]> {
  const answer = await fetch(`${backend.url}/rest/v1/rpc/public_team`, { method: 'POST', body: '{}', signal, headers: { apikey: backend.publishableKey, 'content-type': 'application/json' } })
  if (answer.status === 404) return [] // the database script hasn't been run yet, so nobody can be listed
  if (!answer.ok) throw new Error(String(answer.status))
  return (await answer.json()) as TeamMember[]
}
