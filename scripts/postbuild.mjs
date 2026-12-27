// Post-build step for static GitHub Pages hosting.
//  1. Prerenders every route in src/data/meta.ts to dist/<route>/index.html using the
//     SSR bundle (dist-ssr/entry-server.js): real markup on frame 1, hydrated by JS.
//     Each file also carries its own title/description/canonical, so deep links
//     return 200 and crawlers see the content without JavaScript.
//  2. Writes dist/404.html (noindex, prerendered 404 page, rendered fresh on the client).
//  3. Adds preloads for the primary fonts and the hero image, and a
//     Content-Security-Policy meta tag (production only; Vite dev needs inline scripts).
//  4. Writes robots.txt and, when VITE_SITE_URL is set, sitemap.xml.
// Uses Node's built-in TypeScript type stripping to read src/data/meta.ts (Node >= 22.18).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { routeMeta, notFoundMeta, staffMeta, tabTitle } from '../src/data/meta.ts'
import { backend } from '../src/data/backend.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ssrDir = join(root, 'dist-ssr')
const siteUrl = (process.env.VITE_SITE_URL ?? '').replace(/\/+$/, '')
const basePath = (() => {
  const b = process.env.BASE_PATH ?? '/'
  return b.endsWith('/') ? b : `${b}/`
})()
const template = readFileSync(join(dist, 'index.html'), 'utf8')
const { render: renderApp } = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
// Public pages may talk only to this site and the backend, which stores contact messages.
const cspFor = (connect) =>
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src ${connect}; form-action 'self'; base-uri 'self'; object-src 'none'`
const csp = cspFor(`'self' ${backend.url}`)
// The staff portal may talk to its own backend (HTTPS and live updates) and the call servers, and nothing else.
// Only allowed once a Discord server is set.
const discord = backend.discordServerId
const staffCsp = `${cspFor(`'self' ${backend.url} ${backend.url.replace('https:', 'wss:')} https://*.livekit.cloud wss://*.livekit.cloud${discord && ' https://discord.com/api/guilds/'}`)}; frame-src https://player.twitch.tv; media-src blob: ${backend.url}`.replace("img-src 'self' data:", `img-src 'self' data: blob: ${backend.url} https://static-cdn.jtvnw.net${discord && ' https://cdn.discordapp.com'}`)
// Applying to SORA needs the backend too, but nothing else the portal uses.
const applyCsp = cspFor(`'self' ${backend.url} ${backend.url.replace('https:', 'wss:')}`)
const policies = { [staffMeta.path]: staffCsp, '/apply': applyCsp }
const urlFor = (path) => (path === '/' ? `${siteUrl}/` : `${siteUrl}${path}/`)
const appUrl = (path) => (path === '/' ? basePath : `${basePath}${path.slice(1)}`)

// The Latin subset of Geist, used for everything.
const assets = readdirSync(join(dist, 'assets'))
const fontPreloads = ['geist-latin-wght-normal'].map((prefix) => {
  const file = assets.find((f) => f.startsWith(`${prefix}-`) && f.endsWith('.woff2'))
  if (!file) throw new Error(`postbuild: font ${prefix} not found in dist/assets`)
  return `<link rel="preload" href="${basePath}assets/${file}" as="font" type="font/woff2" crossorigin />`
})
// The hero rose is only displayed from 1024px up.
const heroPreload = `<link rel="preload" href="${basePath}brand/rose.webp" as="image" type="image/webp" media="(min-width: 1024px)" />`

async function page({ title, description, path }, { hydrate }) {
  const markup = await renderApp(appUrl(path ?? '/__not-found__'))
  const isPublic = path !== null && path !== staffMeta.path
  const head = [`<meta http-equiv="Content-Security-Policy" content="${policies[path] ?? csp}" />`, ...fontPreloads]
  if (path === '/') head.push(heroPreload)
  // Lets phones add the portal to the home screen, which iPhones require for notifications.
  if (path === staffMeta.path) head.push(`<link rel="manifest" href="${basePath}staff/app.webmanifest" />`)
  if (!isPublic) head.push('<meta name="robots" content="noindex" />')
  if (siteUrl && isPublic) {
    head.push(`<link rel="canonical" href="${urlFor(path)}" />`, `<meta property="og:url" content="${urlFor(path)}" />`)
  }
  if (siteUrl) {
    // Drawn by scripts/share-cards.mjs.
    const slug = /^\/ventures\/(.+)$/.exec(path ?? '')?.[1]
    const card = `${siteUrl}/${slug ? `og/${slug}` : 'og'}.png`
    head.push(
      `<meta property="og:image" content="${card}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta name="twitter:image" content="${card}" />`,
    )
  }
  if (path === '/') {
    const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'ROZE Group', slogan: 'A different way forward.' }
    if (siteUrl) org.url = `${siteUrl}/`
    head.push(`<script type="application/ld+json">${JSON.stringify(org)}</script>`)
  }
  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(tabTitle)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(description)}`)
    .replace('<!--seo-->', head.join('\n    '))
    .replace('<div id="root"></div>', `<div id="root"${hydrate ? ' data-ssr="route"' : ''}>${markup}</div>`)
}

for (const r of [...routeMeta, staffMeta]) {
  const out = r.path === '/' ? join(dist, 'index.html') : join(dist, r.path, 'index.html')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, await page(r, { hydrate: true }))
}
writeFileSync(join(dist, '404.html'), await page({ ...notFoundMeta, path: null }, { hydrate: false }))

writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`)
if (siteUrl) {
  const urls = routeMeta.map((r) => `  <url><loc>${urlFor(r.path)}</loc></url>`).join('\n')
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
}
if (siteUrl) {
  // Where to report a security problem (RFC 9116). It must carry an end date, so each build moves it on.
  mkdirSync(join(dist, '.well-known'), { recursive: true })
  const expires = new Date(Date.now() + 330 * 24 * 3600 * 1000).toISOString()
  writeFileSync(join(dist, '.well-known/security.txt'), `Contact: ${siteUrl}/contact/\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: ${siteUrl}/.well-known/security.txt\n`)
}
rmSync(ssrDir, { recursive: true, force: true })
console.log(`postbuild: prerendered ${routeMeta.length} routes + /staff + 404.html${siteUrl ? ' + sitemap.xml' : ' (VITE_SITE_URL unset: no canonical/sitemap)'}`)
