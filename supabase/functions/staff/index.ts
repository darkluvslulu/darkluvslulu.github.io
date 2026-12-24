// ROZE staff portal: the jobs a browser can't be trusted with.
//  1. Hands an approved member a short-lived pass to join a channel's call.
//  2. Sends notifications to members' devices, also while the portal is closed.
//  3. Asks Twitch which members are live, which needs a secret.
//  4. Asks the call server who is really in which call, for the channels the caller may open.
//  5. For admins: takes people who lost access out of calls, empties calls in a lockdown,
//     and deletes files nothing uses any more.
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
interface Device { user_id: string; endpoint: string; p256dh: string; auth: string; profiles: { display_name: string } }
/** The last two are missing until the database script has been run again. */
interface Place { id: string; name: string; dm_a: string | null; dm_b: string | null; kind?: string; max_people?: number | null }
/** The last three let the Android app ring with the caller's picture, and skip a call that arrives late. */
interface Note { title: string; body: string; tag: string; channel: string; by?: string; direct?: boolean; at?: number }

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

/** Who may open a channel, by the database's own rule. Undefined: the database script hasn't been run again yet. */
async function audienceOf(channel: string): Promise<Set<string> | undefined> {
  const answer = await admin('rpc/channel_audience', { method: 'POST', body: JSON.stringify({ channel }) })
  return answer.status === 404 ? undefined : new Set((await rowsOf<unknown>(answer)).filter(isId))
}

/** A direct chat reaches only the other person; a channel reaches everyone else who may open it. */
async function notify(sender: string, place: Place, noteFor: (name: string) => Note, seconds: number): Promise<number> {
  const other = place.dm_a === sender ? place.dm_b : place.dm_a
  if (place.dm_a && !isId(other)) return 0
  const audience = place.dm_a ? undefined : await audienceOf(place.id)
  const devices = (await rowsOf<Device>(await admin(
    `push_devices?select=user_id,endpoint,p256dh,auth,profiles!inner(active,display_name)&profiles.active=eq.true&user_id=neq.${sender}${place.dm_a ? `&user_id=eq.${other}` : ''}`,
  ))).filter((d) => isPushService(d.endpoint) && (!audience || audience.has(d.user_id)))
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

async function askCallServer(server: CallServer, method: string, video: Record<string, unknown>, body: unknown): Promise<Response> {
  return fetch(`${server.url.replace(/^ws/, 'http').replace(/\/+$/, '')}/twirp/livekit.RoomService/${method}`, {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    headers: { authorization: `Bearer ${await server.sign({ video })}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Takes one person out of one call, and cancels a pass they still hold. */
async function removeFrom(server: CallServer, room: string, member: string): Promise<void> {
  const answer = await askCallServer(server, 'RemoveParticipant', { roomAdmin: true, room },
    // Slightly ahead, so that a pass handed out a moment ago is cancelled too.
    { room, identity: member, revoke_token_ts: Math.floor(Date.now() / 1000) + 30 })
  // 404: they aren't in that call.
  if (!answer.ok && answer.status !== 404) throw new Error(String(answer.status))
}

async function removeFromCalls(server: CallServer, member: string): Promise<boolean> {
  const rooms = await rowsOf<{ id: string }>(await admin(`channels?select=id&or=(dm_a.is.null,dm_a.eq.${member},dm_b.eq.${member})`))
  const results = await Promise.allSettled(rooms.map(({ id }) => removeFrom(server, id, member)))
  return results.every((r) => r.status === 'fulfilled')
}

/** In a lockdown: takes everyone but the admins out of every call, direct ones too. */
async function emptyCalls(server: CallServer): Promise<boolean> {
  const [channels, admins] = await Promise.all([
    admin('channels?select=id').then((r) => rowsOf<{ id: string }>(r)),
    admin('profiles?select=id&role=eq.admin&active=eq.true').then((r) => rowsOf<{ id: string }>(r)),
  ])
  const stay = new Set(admins.map((a) => a.id))
  const calls = Object.entries(await roster(server, channels.map((c) => c.id)))
  const results = await Promise.allSettled(calls.flatMap(([room, people]) => people.filter((x) => !stay.has(x)).map((x) => removeFrom(server, room, x))))
  return results.every((r) => r.status === 'fulfilled')
}

/** Who is connected to a call right now. */
async function inCall(server: CallServer, room: string): Promise<string[]> {
  const answer = await askCallServer(server, 'ListParticipants', { roomAdmin: true, room }, { room })
  if (answer.status === 404) return []
  if (!answer.ok) throw new Error(String(answer.status))
  const { participants } = (await answer.json()) as { participants?: { identity?: string; state?: string | number }[] }
  return (participants ?? []).filter((x) => x.state !== 'DISCONNECTED' && x.state !== 3).map((x) => x.identity).filter(isId)
}

// Many portals ask at once when a call starts, so an answer is shared for a few seconds.
const lists = new Map<string, { until: number; people: Promise<string[]> }>()
function peopleIn(server: CallServer, room: string): Promise<string[]> {
  const known = lists.get(room)
  if (known && known.until > Date.now()) return known.people
  const people = inCall(server, room)
  lists.set(room, { until: Date.now() + 2000, people })
  people.catch(() => lists.delete(room))
  return people
}

/** Every call going on in the given channels: channel id -> the people in it. */
async function roster(server: CallServer, channels: string[]): Promise<Record<string, string[]>> {
  if (channels.length === 0) return {}
  const answer = await askCallServer(server, 'ListRooms', { roomList: true }, { names: channels })
  if (!answer.ok) throw new Error(String(answer.status))
  const { rooms } = (await answer.json()) as { rooms?: { name?: string }[] }
  const wanted = new Set(channels) // never trust the filter alone: names of other calls must not get out
  const open = (rooms ?? []).map((r) => r.name).filter((n): n is string => n !== undefined && wanted.has(n))
  const found = await Promise.all(open.map(async (room) => [room, await peopleIn(server, room)] as const))
  return Object.fromEntries(found.filter(([, people]) => people.length > 0))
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
    const [me] = await read<{ display_name: string; role: string; muted_until?: string | null }>(`profiles?select=*&id=eq.${user}&active=eq.true`)
    if (!me) return reply(403, { error: 'access' })

    // Anyone with two-step login gets nothing until the code was given.
    const asked = await fetch(`${SUPABASE_URL}/rest/v1/rpc/my_access`, { method: 'POST', headers: { ...as.headers, 'content-type': 'application/json' }, body: '{}' })
    const access: unknown = asked.ok ? await asked.json() : asked.status === 404 ? 'ok' : undefined // 404: the database script hasn't been run again yet
    if (access === undefined) return reply(502, { error: 'upstream' })
    if (access !== 'ok' && access !== 'locked') return reply(403, { error: 'two_step' })
    const locked = access === 'locked'

    if (action === 'push-key') return reply(200, { key: (await signingKey()).public_key })

    if (action === 'remove-from-calls' || action === 'clean-files' || action === 'empty-calls') {
      if (me.role !== 'admin') return reply(403, { error: 'access' })
      if (action === 'empty-calls') {
        const [state] = await read<{ locked_at: string | null }>('site_state?select=locked_at')
        if (!state?.locked_at) return reply(400, { error: 'not_locked' })
        const server = await callServer()
        return server && !(await emptyCalls(server)) ? reply(502, { error: 'upstream' }) : reply(200, { emptied: true })
      }
      if (action === 'clean-files') return reply(200, { deleted: await deleteUnusedFiles() })
      if (!isId(body.member_id)) return reply(400, { error: 'member' })
      const [member] = await read<{ active: boolean }>(`profiles?select=active&id=eq.${body.member_id}`)
      if (!member || member.active) return reply(400, { error: 'member' }) // only after their access is gone
      const server = await callServer()
      return server && !(await removeFromCalls(server, body.member_id)) ? reply(502, { error: 'upstream' }) : reply(200, { removed: true })
    }

    if (action === 'call-roster') {
      const server = await callServer()
      if (!server) return reply(503, { error: 'not_configured' })
      return reply(200, { calls: await roster(server, (await read<{ id: string }>('channels?select=id')).map((c) => c.id)) })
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

    if (locked) return reply(423, { error: 'locked' })

    // Direct chats have their own action names, so an older copy of this function refuses them
    // instead of telling everyone. The same goes for private channels.
    if (action === 'message' || action === 'dm-message' || action === 'channel-message') {
      if (!Number.isSafeInteger(body.message_id)) return reply(400, { error: 'message' })
      const [m] = await read<{ channel_id: string; body: string; media_type: string | null; created_at: string; channels: Place }>(
        `messages?select=channel_id,body,media_type,created_at,channels(*)&id=eq.${String(body.message_id)}&author_id=eq.${user}`)
      // Only the author, and only for a new message.
      if (!m || Date.now() - Date.parse(m.created_at) > 5 * 60_000) return reply(403, { error: 'access' })
      if (!(await mayAnnounce(user, `message:${String(body.message_id)}`, 24 * 3600))) return reply(200, { sent: 0 })
      const words = m.body || (m.media_type?.startsWith('video/') ? 'Sent a video' : m.media_type?.startsWith('audio/') ? 'Sent a voice message' : 'Sent a picture')
      const sent = await notify(user, m.channels, (name) => ({
        title: m.channels.dm_a ? me.display_name
          : `${me.display_name} ${mentions(m.body, name) ? 'mentioned you ' : ''}in #${m.channels.name}`,
        body: words.slice(0, 140), tag: `chat-${m.channel_id}`, channel: m.channel_id,
      }), 24 * 3600)
      return reply(200, { sent })
    }

    if (!isId(body.channel_id)) return reply(400, { error: 'channel' })
    const [channel] = await read<Place>(`channels?select=*&id=eq.${body.channel_id}`)
    if (!channel) return reply(403, { error: 'access' })

    // After an admin changed who may open a channel: whoever no longer may leaves its call too.
    if (action === 'check-call') {
      if (me.role !== 'admin' || channel.dm_a) return reply(403, { error: 'access' })
      const [server, audience] = [await callServer(), await audienceOf(channel.id)]
      if (!server || !audience) return reply(503, { error: 'not_configured' })
      const out = (await inCall(server, channel.id)).filter((member) => !audience.has(member))
      await Promise.all(out.map((member) => removeFrom(server, channel.id, member)))
      return reply(200, { removed: out.length })
    }

    if (action === 'call-started' || action === 'dm-call' || action === 'channel-call') {
      const channelId = body.channel_id
      const tag = `call-${channelId}`
      if (!(await mayAnnounce(user, tag, 60))) return reply(200, { sent: 0 })
      const sent = await notify(user, channel, () => ({ title: channel.dm_a ? `${me.display_name} is calling you` : `${me.display_name} started a call in #${channel.name}`, body: 'Click to open the portal and join.', tag, channel: channelId, by: user, direct: channel.dm_a !== null, at: Date.now() }), 60)
      return reply(200, { sent })
    }

    if (action !== 'call-pass') return reply(400, { error: 'action' })
    const server = await callServer()
    if (!server) return reply(503, { error: 'not_configured' })
    if (channel.max_people) {
      const people = await inCall(server, channel.id)
      if (!people.includes(user) && people.length >= channel.max_people) return reply(409, { error: 'full' })
    }
    const paused = me.muted_until != null && Date.parse(me.muted_until) > Date.now()
    // Only random ids are sent to LiveKit, never names or emails.
    const token = await server.sign({ sub: user, video: { room: body.channel_id, roomJoin: true, canPublish: !paused, canSubscribe: true, canPublishData: false } })
    return reply(200, { url: server.url, token, paused })
  } catch (e) {
    if (e instanceof Unconfigured) return reply(503, { error: 'not_configured' })
    return reply(502, { error: 'upstream' })
  }
})
