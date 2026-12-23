// ROZE staff portal: the jobs a browser can't be trusted with.
//  1. Hands an approved member a short-lived pass to join a channel's call.
//  2. Sends notifications to members' devices, also while the portal is closed.
//  3. Asks Twitch which members are live, which needs a secret.
//  4. For admins: takes someone who lost access out of calls, and deletes files nothing uses any more.
//
// Deploy in the Supabase dashboard: Edge Functions -> super-api -> Code. Replace everything in
// index.ts with this file and deploy. Keep "Verify JWT" OFF: this code checks the member itself,
// against the same database rules as the chat. A new address must be set in src/staff/backendFunction.ts.
//
// Calls need three Edge Function secrets, which must never be put in this repository:
//   LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
// The LIVE badges need two more: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET
// Notifications need nothing: the signing key is made on first use and kept in the database.

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (req: Request) => Promise<Response>): void
}

const SUPABASE_URL = 'https://hjuaxrjywnbzbsjlwbzn.supabase.co'
const PUBLISHABLE_KEY = 'sb_publishable_vluoz4YPx8-Kiupvwu8LIw_ZA6SQgQP' // public by design
const SITE = 'https://rozegroup.lol'

type Bytes = Uint8Array<ArrayBuffer>
interface Device { endpoint: string; p256dh: string; auth: string; profiles: { display_name: string } }
interface Place { name: string; dm_a: string | null; dm_b: string | null }
interface Note { title: string; body: string; tag: string; channel: string }

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })

const text = new TextEncoder()
const toBase64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64url = (s: string): Bytes =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

async function jwt(alg: 'HS256' | 'ES256', claims: unknown, key: CryptoKey): Promise<string> {
  const part = (value: unknown) => toBase64url(text.encode(JSON.stringify(value)))
  const unsigned = `${part({ alg, typ: 'JWT' })}.${part(claims)}`
  const how = alg === 'HS256' ? 'HMAC' : { name: 'ECDSA', hash: 'SHA-256' }
  return `${unsigned}.${toBase64url(new Uint8Array(await crypto.subtle.sign(how, key, text.encode(unsigned))))}`
}

// ---------- Database ----------

/** Full access, given to every Edge Function by Supabase. Used only for devices, the signing key, limits and clean-up. */
function admin(path: string, init: RequestInit = {}, service: 'rest' | 'storage' = 'rest'): Promise<Response> {
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
    key = keys.default ?? Object.values(keys)[0] ?? key
  } catch { /* the older key is used */ }
  const auth: Record<string, string> = key.startsWith('sb_') && service === 'rest' ? {} : { authorization: `Bearer ${key}` }
  return fetch(`${SUPABASE_URL}/${service}/v1/${path}`, { ...init, headers: { apikey: key, 'content-type': 'application/json', ...auth, ...(init.headers as Record<string, string>) } })
}

async function rowsOf<T>(response: Response): Promise<T[]> {
  const rows: unknown = response.ok ? await response.json() : null
  if (!Array.isArray(rows)) throw new Error('database')
  return rows as T[]
}

// ---------- Notifications ----------

async function signingKey(): Promise<{ public_key: string; private_key: JsonWebKey }> {
  const read = async () => (await rowsOf<{ public_key: string; private_key: JsonWebKey }>(await admin('push_key?select=public_key,private_key')))[0]
  const existing = await read()
  if (existing) return existing
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const made = {
    public_key: toBase64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
    private_key: await crypto.subtle.exportKey('jwk', pair.privateKey),
  }
  // If two requests get here at once, both end up with the one that was stored first.
  await admin('push_key', { method: 'POST', body: JSON.stringify(made), headers: { prefer: 'resolution=ignore-duplicates' } })
  const stored = await read()
  if (!stored) throw new Error('key')
  return stored
}

async function derive(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

/** Encrypts for one browser (RFC 8291), so the push service in between can't read it. */
async function seal(device: Pick<Device, 'p256dh' | 'auth'>, message: string): Promise<Bytes> {
  const theirs = fromBase64url(device.p256dh)
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256))
  const secret = await derive(fromBase64url(device.auth), shared, join(text.encode('WebPush: info\0'), theirs, ours), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', await derive(salt, secret, text.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await derive(salt, secret, text.encode('Content-Encoding: nonce\0'), 12)
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(text.encode(message), new Uint8Array([2])))
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, new Uint8Array(sealed))
}

/** Only the browsers' own push services, so a made-up device can't aim this function at other servers. */
function isPushService(endpoint: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(endpoint)
    return protocol === 'https:' && port === '' &&
      (hostname === 'fcm.googleapis.com' || /\.(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/.test(hostname))
  } catch {
    return false
  }
}

/** Whether this may be announced now; the database keeps count, so repeating a request sends nothing. */
async function mayAnnounce(sender: string, subject: string, gap: number): Promise<boolean> {
  const answer = await admin('rpc/claim_push', { method: 'POST', body: JSON.stringify({ from_member: sender, subject, gap_seconds: gap }) })
  if (answer.status === 404) return true // the database script hasn't been run again yet
  if (!answer.ok) throw new Error('database')
  return (await answer.json()) === true
}

/** Whether `said` mentions this name itself, and not a longer one that starts the same. */
const mentions = (said: string, name: string) =>
  new RegExp(`@(?:${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|everyone)(?![\\p{L}\\p{N}_])`, 'iu').test(said)

/** A direct chat reaches only the other person; a channel reaches every other active member. */
async function notify(sender: string, place: Place, noteFor: (name: string) => Note, seconds: number): Promise<number> {
  const other = place.dm_a === sender ? place.dm_b : place.dm_a
  if (place.dm_a && !isId(other)) return 0
  const devices = (await rowsOf<Device>(await admin(
    `push_devices?select=endpoint,p256dh,auth,profiles!inner(active,display_name)&profiles.active=eq.true&user_id=neq.${sender}${place.dm_a ? `&user_id=eq.${other}` : ''}`,
  ))).filter((d) => isPushService(d.endpoint))
  if (devices.length === 0) return 0

  const { public_key, private_key } = await signingKey()
  const key = await crypto.subtle.importKey('jwk', private_key, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const results = await Promise.allSettled(devices.map(async (device) => {
    const claims = { aud: new URL(device.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE }
    const sent = await fetch(device.endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: {
        authorization: `vapid t=${await jwt('ES256', claims, key)}, k=${public_key}`,
        'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream',
        ttl: String(seconds), urgency: 'high',
      },
      body: await seal(device, JSON.stringify(noteFor(device.profiles.display_name))),
    })
    // The browser was reset or notifications were switched off there.
    if (sent.status === 404 || sent.status === 410) await admin(`push_devices?endpoint=eq.${encodeURIComponent(device.endpoint)}`, { method: 'DELETE' })
    if (!sent.ok) throw new Error(String(sent.status))
  }))
  return results.filter((r) => r.status === 'fulfilled').length
}

// ---------- Twitch ----------

interface Stream { id: string; user_login: string; title: string; game_name: string; viewer_count: number; started_at: string; type: string }
class Unconfigured extends Error {}

// Kept while this copy of the function runs, so a busy portal still asks Twitch only now and then.
let twitchToken: { value: string; until: number } | undefined
let twitchAnswer: { names: string; until: number; streams: Stream[] } | undefined

async function twitchPass(id: string, secret: string): Promise<string> {
  if (twitchToken && twitchToken.until > Date.now()) return twitchToken.value
  const got = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }),
  })
  if (got.status === 400 || got.status === 401 || got.status === 403) throw new Unconfigured()
  if (!got.ok) throw new Error('twitch')
  const { access_token, expires_in } = (await got.json()) as { access_token: string; expires_in: number }
  twitchToken = { value: access_token, until: Date.now() + (expires_in - 300) * 1000 }
  return access_token
}

async function liveStreams(names: string[]): Promise<Stream[]> {
  const id = Deno.env.get('TWITCH_CLIENT_ID')?.trim()
  const secret = Deno.env.get('TWITCH_CLIENT_SECRET')?.trim()
  if (!id || !secret) throw new Unconfigured()
  const wanted = [...new Set(names)].sort()
  const key = wanted.join()
  if (twitchAnswer && twitchAnswer.names === key && twitchAnswer.until > Date.now()) return twitchAnswer.streams
  const streams: Stream[] = []
  for (let from = 0; from < wanted.length; from += 100) {
    const query = wanted.slice(from, from + 100).map((n) => `user_login=${n}`).join('&')
    const ask = async () => fetch(`https://api.twitch.tv/helix/streams?first=100&${query}`, {
      headers: { authorization: `Bearer ${await twitchPass(id, secret)}`, 'client-id': id }, signal: AbortSignal.timeout(10_000),
    })
    let got = await ask()
    if (got.status === 401) { twitchToken = undefined; got = await ask() } // the pass was withdrawn early
    if (!got.ok) throw new Error('twitch')
    streams.push(...((await got.json()) as { data: Stream[] }).data.filter((s) => s.type === 'live'))
  }
  twitchAnswer = { names: key, until: Date.now() + 30_000, streams }
  return streams
}

// ---------- Calls ----------

interface CallServer { url: string; sign: (claims: Record<string, unknown>) => Promise<string> }

async function callServer(): Promise<CallServer | undefined> {
  const url = Deno.env.get('LIVEKIT_URL')?.trim()
  const apiKey = Deno.env.get('LIVEKIT_API_KEY')?.trim()
  const secret = Deno.env.get('LIVEKIT_API_SECRET')?.trim()
  if (!url || !apiKey || !secret) return undefined
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const now = Math.floor(Date.now() / 1000)
  return { url, sign: (claims) => jwt('HS256', { iss: apiKey, nbf: now - 10, exp: now + 300, ...claims }, key) }
}

/** Takes someone out of every call they could be in, and cancels passes they still hold. */
async function removeFromCalls(server: CallServer, member: string): Promise<boolean> {
  const rooms = await rowsOf<{ id: string }>(await admin(`channels?select=id&or=(dm_a.is.null,dm_a.eq.${member},dm_b.eq.${member})`))
  const address = `${server.url.replace(/^ws/, 'http').replace(/\/+$/, '')}/twirp/livekit.RoomService/RemoveParticipant`
  const results = await Promise.allSettled(rooms.map(async ({ id: room }) => {
    const answer = await fetch(address, {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${await server.sign({ video: { roomAdmin: true, room } })}`, 'content-type': 'application/json' },
      // Slightly ahead, so that a pass handed out a moment ago is cancelled too.
      body: JSON.stringify({ room, identity: member, revoke_token_ts: Math.floor(Date.now() / 1000) + 30 }),
    })
    // 404: they aren't in that call.
    if (!answer.ok && answer.status !== 404) throw new Error(String(answer.status))
  }))
  return results.every((r) => r.status === 'fulfilled')
}

// ---------- Files ----------

async function deleteUnusedFiles(): Promise<number> {
  const names = (await rowsOf<unknown>(await admin('rpc/unused_files', { method: 'POST', body: '{}' }))).filter((n) => typeof n === 'string')
  if (names.length === 0) return 0
  const done = await admin('object/chat-media', { method: 'DELETE', body: JSON.stringify({ prefixes: names }) }, 'storage')
  if (!done.ok) throw new Error('storage')
  return names.length
}

// ---------- Requests ----------

const isId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  const body = ((await req.json().catch(() => null)) ?? {}) as { action?: unknown; channel_id?: unknown; message_id?: unknown; member_id?: unknown }
  const action = body.action ?? 'call-pass'

  try {
    // Act as the caller, so the database decides: is the login real, and what may they see?
    const as = { headers: { apikey: PUBLISHABLE_KEY, authorization: req.headers.get('authorization') ?? '' } }
    const read = <T>(path: string) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, as).then((r) => rowsOf<T>(r)).catch((): T[] => [])
    const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, as)
    if (!who.ok) return reply(401, { error: 'login' })
    const { id: user } = (await who.json()) as { id?: unknown }
    if (!isId(user)) return reply(401, { error: 'login' })
    const [me] = await read<{ display_name: string; role: string }>(`profiles?select=display_name,role&id=eq.${user}&active=eq.true`)
    if (!me) return reply(403, { error: 'access' })

    if (action === 'push-key') return reply(200, { key: (await signingKey()).public_key })

    if (action === 'remove-from-calls' || action === 'clean-files') {
      if (me.role !== 'admin') return reply(403, { error: 'access' })
      if (action === 'clean-files') return reply(200, { deleted: await deleteUnusedFiles() })
      if (!isId(body.member_id)) return reply(400, { error: 'member' })
      const [member] = await read<{ active: boolean }>(`profiles?select=active&id=eq.${body.member_id}`)
      if (!member || member.active) return reply(400, { error: 'member' }) // only after their access is gone
      const server = await callServer()
      return server && !(await removeFromCalls(server, body.member_id)) ? reply(502, { error: 'upstream' }) : reply(200, { removed: true })
    }

    if (action === 'twitch-live') {
      const members = (await read<{ id: string; twitch: string }>('profiles?select=id,twitch&active=eq.true&twitch=not.is.null'))
        .filter((m) => /^[a-z0-9_]{2,25}$/.test(m.twitch))
      if (members.length === 0) return reply(200, { live: [] })
      const streams = new Map((await liveStreams(members.map((m) => m.twitch))).map((s) => [s.user_login.toLowerCase(), s]))
      return reply(200, { live: members.flatMap((m) => {
        const s = streams.get(m.twitch)
        return s ? [{ id: s.id, member: m.id, login: m.twitch, title: s.title, game: s.game_name, viewers: s.viewer_count, started_at: s.started_at }] : []
      }) })
    }

    // Direct chats have their own action names, so an older copy of this function refuses them
    // instead of telling everyone.
    if (action === 'message' || action === 'dm-message') {
      if (!Number.isSafeInteger(body.message_id)) return reply(400, { error: 'message' })
      const [m] = await read<{ channel_id: string; body: string; media_type: string | null; created_at: string; channels: Place }>(
        `messages?select=channel_id,body,media_type,created_at,channels(name,dm_a,dm_b)&id=eq.${String(body.message_id)}&author_id=eq.${user}`)
      // Only the author, and only for a new message.
      if (!m || Date.now() - Date.parse(m.created_at) > 5 * 60_000) return reply(403, { error: 'access' })
      if (!(await mayAnnounce(user, `message:${String(body.message_id)}`, 24 * 3600))) return reply(200, { sent: 0 })
      const words = m.body || (m.media_type?.startsWith('video/') ? 'Sent a video' : 'Sent a picture')
      const sent = await notify(user, m.channels, (name) => ({
        title: m.channels.dm_a ? me.display_name
          : `${me.display_name} ${mentions(m.body, name) ? 'mentioned you ' : ''}in #${m.channels.name}`,
        body: words.slice(0, 140), tag: `chat-${m.channel_id}`, channel: m.channel_id,
      }), 24 * 3600)
      return reply(200, { sent })
    }

    if (!isId(body.channel_id)) return reply(400, { error: 'channel' })
    const [channel] = await read<Place>(`channels?select=name,dm_a,dm_b&id=eq.${body.channel_id}`)
    if (!channel) return reply(403, { error: 'access' })

    if (action === 'call-started' || action === 'dm-call') {
      const channelId = body.channel_id
      const tag = `call-${channelId}`
      if (!(await mayAnnounce(user, tag, 60))) return reply(200, { sent: 0 })
      const sent = await notify(user, channel, () => ({ title: channel.dm_a ? `${me.display_name} is calling you` : `${me.display_name} started a call in #${channel.name}`, body: 'Click to open the portal and join.', tag, channel: channelId }), 60)
      return reply(200, { sent })
    }

    if (action !== 'call-pass') return reply(400, { error: 'action' })
    const server = await callServer()
    if (!server) return reply(503, { error: 'not_configured' })
    // Only random ids are sent to LiveKit, never names or emails.
    const token = await server.sign({ sub: user, video: { room: body.channel_id, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false } })
    return reply(200, { url: server.url, token })
  } catch (e) {
    if (e instanceof Unconfigured) return reply(503, { error: 'not_configured' })
    return reply(502, { error: 'upstream' })
  }
})
