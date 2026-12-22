// ROZE staff portal: hands an approved member a short-lived pass to join a channel's call.
//
// Deploy in the Supabase dashboard: Edge Functions -> Deploy a new function -> Via Editor.
// Paste this file into index.ts and deploy. The live copy's address is "super-api"; if you deploy it
// under another one, change CALL_FUNCTION in src/staff/Call.tsx. Once deployed, then turn OFF "Verify JWT" for it:
// this code checks the member itself, against the same database rules as the chat.
//
// Needs three Edge Function secrets, which must never be put in this repository:
//   LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (req: Request) => Promise<Response>): void
}

const SUPABASE_URL = 'https://hjuaxrjywnbzbsjlwbzn.supabase.co'
const PUBLISHABLE_KEY = 'sb_publishable_vluoz4YPx8-Kiupvwu8LIw_ZA6SQgQP' // public by design

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function sign(claims: unknown, secret: string): Promise<string> {
  const text = new TextEncoder()
  const part = (value: unknown) => base64url(text.encode(JSON.stringify(value)))
  const unsigned = `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}`
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, text.encode(unsigned))
  return `${unsigned}.${base64url(new Uint8Array(signature))}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return reply(405, { error: 'method' })

  const url = Deno.env.get('LIVEKIT_URL')?.trim()
  const apiKey = Deno.env.get('LIVEKIT_API_KEY')?.trim()
  const secret = Deno.env.get('LIVEKIT_API_SECRET')?.trim()
  if (!url || !apiKey || !secret) return reply(503, { error: 'not_configured' })

  const authorization = req.headers.get('authorization') ?? ''
  const { channel_id: channel } = (await req.json().catch(() => ({}))) as { channel_id?: unknown }
  if (typeof channel !== 'string' || !/^[0-9a-f-]{36}$/.test(channel)) return reply(400, { error: 'channel' })

  try {
    // Act as the caller, so the database decides: is the login real, and may they see this channel?
    const as = { headers: { apikey: PUBLISHABLE_KEY, authorization } }
    const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, as)
    if (!who.ok) return reply(401, { error: 'login' })
    const user = (await who.json()) as { id?: string }
    const seen = await fetch(`${SUPABASE_URL}/rest/v1/channels?select=id&id=eq.${channel}`, as)
    const rows: unknown = seen.ok ? await seen.json() : null
    if (!user.id || !Array.isArray(rows) || rows.length !== 1) return reply(403, { error: 'access' })

    const now = Math.floor(Date.now() / 1000)
    // Only random ids are sent to LiveKit, never names or emails.
    const token = await sign({
      iss: apiKey,
      sub: user.id,
      nbf: now - 10,
      exp: now + 300,
      video: { room: channel, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false },
    }, secret)
    return reply(200, { url, token })
  } catch {
    return reply(502, { error: 'upstream' })
  }
})
