/**
 * ROZE assistant: answers questions about ROZE Group and its ventures.
 *
 * Today it runs a local intent matcher over the site's own content
 * (src/data/ventures.ts, src/data/site.ts), so every answer is factual and no
 * API key is needed. Answers are streamed word by word so the UI behaves
 * exactly as it will with a live model.
 *
 * To connect a real backend later, set API_ENDPOINT and fill in streamFromApi()
 * below. The UI consumes the same RozeChunk stream either way, so it does not change.
 */
import { ventures, getVenture } from '../data/ventures'
import type { Venture } from '../types/venture'

/** Live model endpoint (server-sent events). null = use the local engine. Never put API keys here: this runs in the browser. */
export const API_ENDPOINT: string | null = null

export interface RozeLink {
  label: string
  /** Internal route, e.g. '/ventures/tempo'. */
  to: string
}

export type RozeChunk = { type: 'text'; text: string } | { type: 'links'; links: RozeLink[] }

interface Answer {
  text: string
  links: RozeLink[]
}

/** Venture by slug; the slugs used here are fixed, so a miss is a programming error. */
const V = (slug: string): Venture => {
  const v = getVenture(slug)
  if (!v) throw new Error(`rozeAI: unknown venture "${slug}"`)
  return v
}

const ventureLink = (v: Venture): RozeLink => ({ label: v.name, to: `/ventures/${v.slug}` })
const allVentureLinks = () => ventures.map(ventureLink)

function ventureAnswer(v: Venture): Answer {
  const lead = v.description[0] ?? v.summary
  return {
    text: `${v.name} — ${v.category}. ${lead} Status: ${v.statusNote}`,
    links: [{ label: `Open the ${v.name} profile`, to: `/ventures/${v.slug}` }],
  }
}

const has = (q: string, words: string[]) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(q))

/** Local intent matcher. Ordered from most to least specific. */
export function answerLocally(prompt: string): Answer {
  const q = prompt.trim().toLowerCase()

  // A named venture wins over everything else.
  const named = ventures.filter((v) => new RegExp(`\\b${v.slug}\\b`, 'i').test(q))
  if (named.length === 1 && named[0]) return ventureAnswer(named[0])
  if (named.length > 1) {
    return {
      text: named.map((v) => `${v.name} is ${v.summary.charAt(0).toLowerCase()}${v.summary.slice(1)}`).join(' '),
      links: named.map(ventureLink),
    }
  }

  if (has(q, ['calendar', 'schedul', 'productiv'])) return ventureAnswer(V('tempo'))
  if (has(q, ['antivirus', 'endpoint', 'malware', 'security', 'edr'])) {
    return {
      text:
        'Two ROZE ventures work on endpoint security for Windows. MATTER is an open-source security platform in early research. LUAV is an endpoint protection platform built around behavioural analysis and evidence, currently in development. Neither is production-ready yet.',
      links: [ventureLink(V('matter')), ventureLink(V('luav'))],
    }
  }
  if (has(q, ['discord', 'community', 'join', 'member'])) return ventureAnswer(V('sora'))
  if (has(q, ['game', 'gaming', 'play'])) return ventureAnswer(V('faultline'))
  if (has(q, ['film', 'movie', 'cinema', 'stream', 'watch'])) return ventureAnswer(V('lumora'))

  if (has(q, ['contact', 'touch', 'email', 'reach', 'partner', 'enquir', 'inquir', 'collab', 'invest', 'hire', 'job'])) {
    return {
      text:
        'For business enquiries, partnerships, questions about a venture or anything else, head to the contact page. It lists the current ways to reach ROZE.',
      links: [{ label: 'Go to Contact', to: '/contact' }],
    }
  }

  if (has(q, ['venture', 'portfolio', 'product', 'build', 'make', 'project'])) {
    return {
      text: `ROZE currently has six ventures: ${ventures.map((v) => `${v.name} (${v.category.toLowerCase()})`).join(', ')}. Each keeps its own identity, and each profile says plainly where it stands today.`,
      links: [{ label: 'All ventures', to: '/ventures' }, ...allVentureLinks()],
    }
  }

  if (has(q, ['roze', 'about you', 'about us', 'company', 'group', 'philosoph', 'mission', 'purpose', 'values', 'principle'])) {
    return {
      text:
        'ROZE Group is an independent group building products and experiences across technology, security, entertainment and digital innovation. It is an emerging group, not a conglomerate: each venture is independent, built with care, and judged by the quality of what it makes rather than by size. Its principles are independent thinking, thoughtful engineering, long-term vision and responsible innovation.',
      links: [{ label: 'About ROZE', to: '/about' }, { label: 'Our ventures', to: '/ventures' }],
    }
  }

  return {
    text:
      "I can only answer questions about ROZE and its ventures. In short: ROZE builds independent products across productivity (TEMPO), security (MATTER, LUAV), community (SORA), games (FAULTLINE) and film (LUMORA). Pick one below, or ask about getting in touch.",
    links: allVentureLinks(),
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const id = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(id)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

async function* streamLocally(prompt: string, signal?: AbortSignal): AsyncGenerator<RozeChunk> {
  const { text, links } = answerLocally(prompt)
  // Word-sized chunks (keeping their trailing space) with a little jitter, like a live stream.
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await sleep(18 + Math.random() * 12, signal)
    yield { type: 'text', text: word }
  }
  if (links.length) yield { type: 'links', links }
}

/*
 * Live endpoint, once API_ENDPOINT is set. Expected: POST { prompt } → a
 * text/event-stream where each `data:` line is JSON, either
 * { "text": "..." } or { "links": [{ "label": "...", "to": "/..." }] }, ending with `data: [DONE]`.
 * Remember to add the endpoint's origin to connect-src in scripts/postbuild.mjs (CSP).
 *
async function* streamFromApi(prompt: string, signal?: AbortSignal): AsyncGenerator<RozeChunk> {
  const res = await fetch(API_ENDPOINT!, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ prompt }),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`Assistant request failed (${res.status})`)
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data === '[DONE]') return
      const msg = JSON.parse(data) as { text?: string; links?: RozeLink[] }
      if (msg.text) yield { type: 'text', text: msg.text }
      if (msg.links) yield { type: 'links', links: msg.links }
    }
  }
}
*/

/** Stream an answer to `prompt`. Abort with `signal` to stop early. */
export function streamRozeResponse(prompt: string, signal?: AbortSignal): AsyncGenerator<RozeChunk> {
  // if (API_ENDPOINT) return streamFromApi(prompt, signal)
  return streamLocally(prompt, signal)
}
