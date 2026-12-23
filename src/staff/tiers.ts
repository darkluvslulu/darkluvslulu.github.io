/** Where someone stands in the directory, highest first. It gives no access: only a role does. */
export const TIERS = { founder: 'Founder', executive: 'Executive', management: 'Management', staff: 'Staff' } as const
export type Tier = keyof typeof TIERS
