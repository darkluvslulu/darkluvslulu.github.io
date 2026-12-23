import { askBackend } from './backendFunction'
import { supabase, type Message } from './client'

// Files live in a private bucket (supabase/setup.sql) and open only through links that
// expire. The bucket enforces the same size and type limits as this file.
const BUCKET = 'chat-media'
const MAX_BYTES = 50 * 1024 * 1024
const MAX_EDGE = 2560
const LINK_SECONDS = 3600
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}

export const ACCEPT = Object.keys(EXTENSIONS).join(',')
export type Media = Required<Pick<Message, 'media_path' | 'media_type' | 'media_width' | 'media_height'>>

/** Why a file can't be shared, or '' if it can. */
export function problemWith(file: File): string {
  if (!EXTENSIONS[file.type]) return `${file.name} isn’t a supported picture or video. Use JPG, PNG, GIF, WebP, MP4, MOV or WebM.`
  if (file.size > MAX_BYTES) return `${file.name} is too big. The limit is 50 MB.`
  return ''
}

async function readImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  try {
    if (file.type !== 'image/jpeg') return { blob: file, width, height }
    // Redrawing a photo removes hidden data such as where it was taken, and shrinks huge ones.
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No canvas')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88))
    if (!blob) throw new Error('Could not encode')
    return { blob, width: canvas.width, height: canvas.height }
  } finally {
    bitmap.close()
  }
}

/** Reads a video's size. Falls back to 16:9 when this browser can't decode it; others may. */
function readVideo(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((done) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    const finish = () => {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
      done({ blob: file, width: video.videoWidth || 1280, height: video.videoHeight || 720 })
    }
    const timer = setTimeout(finish, 5000)
    video.onloadedmetadata = finish
    video.onerror = finish
    video.preload = 'metadata'
    video.src = url
  })
}

/** Uploads a file into the member's own folder and returns what to store on the message. */
export async function upload(file: File, userId: string): Promise<{ media: Media } | { error: string }> {
  let ready
  try {
    ready = await (file.type.startsWith('image/') ? readImage(file) : readVideo(file))
  } catch {
    return { error: `${file.name} couldn’t be read. It may be damaged.` }
  }
  const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[file.type] ?? ''}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, ready.blob, { contentType: file.type, cacheControl: '3600' })
  if (error) return { error: `${file.name} couldn’t be uploaded. Check your connection and try again.` }
  return { media: { media_path: path, media_type: file.type, media_width: ready.width, media_height: ready.height } }
}

/** Uploads a square profile picture cut from the middle of an image, without its hidden data. */
export async function uploadAvatar(file: File, userId: string): Promise<{ path: string } | { error: string }> {
  const SIZE = 256
  let blob: Blob | null = null
  try {
    const bitmap = await createImageBitmap(file)
    const side = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = '#201e24' // behind transparent images
      context.fillRect(0, 0, SIZE, SIZE)
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
      blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9))
    }
    bitmap.close()
  } catch { /* reported below */ }
  if (!blob) return { error: 'That picture couldn’t be read. Try a JPG or PNG.' }
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' })
  return error ? { error: 'The picture couldn’t be uploaded. Check your connection and try again.' } : { path }
}

/** Deletes the member's own files. */
export async function removeFiles(paths: string[]): Promise<void> {
  // The API takes at most 1,000 files at a time.
  for (let i = 0; i < paths.length; i += 1000) await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 1000))
}

/** Admins: has the server delete files that no message or profile uses any more. */
export async function cleanFiles(): Promise<void> {
  await askBackend({ action: 'clean-files' })
}

// ---------- Links: requested together, so a page of pictures costs one request ----------

const links = new Map<string, { url: string; until: number }>()
let queue: Map<string, ((url: string | null) => void)[]> | undefined

async function flush() {
  const batch = queue
  queue = undefined
  if (!batch) return
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls([...batch.keys()], LINK_SECONDS)
  const found = new Map(data?.map((d) => [d.path, d.error ? null : d.signedUrl]))
  for (const [path, waiting] of batch) {
    const url = found.get(path) ?? null
    if (url) links.set(path, { url, until: Date.now() + (LINK_SECONDS - 300) * 1000 })
    for (const done of waiting) done(url)
  }
}

/** A temporary link to a file, or null if it's gone or can't be reached. */
export function linkTo(path: string, fresh = false): Promise<string | null> {
  const known = links.get(path)
  if (known && !fresh && known.until > Date.now()) return Promise.resolve(known.url)
  return new Promise((done) => {
    if (!queue) {
      queue = new Map()
      setTimeout(() => void flush(), 20)
    }
    queue.set(path, [...(queue.get(path) ?? []), done])
  })
}
