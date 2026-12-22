// Pure data (no Vite APIs): imported by the staff portal and by scripts/postbuild.mjs.
// Both values are public by design. Access is enforced by the database rules in
// supabase/setup.sql, never by keeping these private. The secret / service_role key
// must never appear in this repository.
export const backend = {
  url: 'https://hjuaxrjywnbzbsjlwbzn.supabase.co',
  publishableKey: 'sb_publishable_vluoz4YPx8-Kiupvwu8LIw_ZA6SQgQP',
} as const
