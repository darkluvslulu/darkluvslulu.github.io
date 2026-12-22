import { supabase } from './client'
import { askBackend } from './backendFunction'

// Notifications that arrive while the portal is closed. The browser gives each device an address,
// which is stored for the staff function to send to; public/staff/sw.js then shows them.

const supported = 'serviceWorker' in navigator && 'PushManager' in window
const FOLDER = `${import.meta.env.BASE_URL}staff/`

/** While on, sw.js shows the pop-ups, so the page doesn't show its own as well. */
let on = false
export const pushIsOn = () => on

const base64url = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const current = async () => (await navigator.serviceWorker.getRegistration(FOLDER))?.pushManager.getSubscription()

/** Safe to call again: also renews the stored address, which browsers change now and then. */
export async function startPush(): Promise<boolean> {
  if (!supported) return false
  try {
    const answer = await askBackend<{ key?: string }>({ action: 'push-key' })
    const key = 'data' in answer ? answer.data.key : undefined
    if (!key) return false
    await navigator.serviceWorker.register(`${FOLDER}sw.js`)
    const { pushManager } = await navigator.serviceWorker.ready
    let device = await pushManager.getSubscription()
    const usedKey = device?.options.applicationServerKey
    if (device && (!usedKey || base64url(usedKey) !== key)) {
      await device.unsubscribe()
      device = null
    }
    device ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    const { endpoint, keys } = device.toJSON()
    if (!endpoint || !keys?.p256dh || !keys.auth) return false
    const { error } = await supabase.rpc('save_push_device', { device_endpoint: endpoint, device_p256dh: keys.p256dh, device_auth: keys.auth })
    on = !error
  } catch {
    on = false // the page's own pop-ups still work while it is open
  }
  return on
}

export async function stopPush() {
  on = false
  if (!supported) return
  try {
    const device = await current()
    if (!device) return
    await supabase.rpc('forget_push_device', { device_endpoint: device.endpoint })
    await device.unsubscribe()
  } catch { /* nothing left to switch off */ }
}

/** Takes away a pop-up that sw.js showed, e.g. once the call is joined. */
export async function clearPush(tag: string) {
  if (!on) return
  const shown = await (await navigator.serviceWorker.getRegistration(FOLDER))?.getNotifications({ tag })
  for (const n of shown ?? []) n.close()
}

export function onPushClick(open: (channelId: string) => void): () => void {
  if (!supported) return () => undefined
  const listen = (e: MessageEvent<{ channel?: unknown } | null>) => { if (typeof e.data?.channel === 'string') open(e.data.channel) }
  navigator.serviceWorker.addEventListener('message', listen)
  return () => navigator.serviceWorker.removeEventListener('message', listen)
}

/** Signing out also ends this device's notifications. */
export async function signOut() {
  await Promise.race([stopPush(), new Promise((done) => setTimeout(done, 3000))])
  await supabase.auth.signOut({ scope: 'local' })
}
