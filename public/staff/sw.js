// Shows staff portal notifications, also while the portal is closed. It caches nothing.

const openPortals = async () =>
  (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => c.url.startsWith(self.registration.scope))

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const note = event.data?.json()
    if (!note?.title) return
    const portals = await openPortals()
    // Someone looking at the portal already sees it there.
    if (portals.some((c) => c.focused && c.visibilityState === 'visible')) return
    await self.registration.showNotification(note.title, {
      body: note.body,
      tag: note.tag,
      renotify: true,
      icon: '../favicon-192.png',
      silent: portals.length > 0, // an open portal plays its own sound
      data: { channel: note.channel },
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const channel = event.notification.data?.channel
  event.waitUntil((async () => {
    const [portal] = await openPortals()
    if (!portal) return self.clients.openWindow(`./?channel=${encodeURIComponent(channel)}`)
    portal.postMessage({ channel })
    await portal.focus()
  })())
})
