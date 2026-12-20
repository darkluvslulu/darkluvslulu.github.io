// Post-build step for static GitHub Pages hosting:
//  1. Writes dist/<route>/index.html for every known route, with that route's
//     title/description/canonical baked in — deep links return 200 and crawlers
//     see real metadata without JavaScript.
//  2. Writes dist/404.html (noindex) so unknown URLs still boot the app and show the 404 page.
//  3. Adds a Content-Security-Policy meta tag (production only; Vite dev needs inline scripts).
//  4. Writes robots.txt and, when VITE_SITE_URL is set, sitemap.xml.
// Uses Node's built-in TypeScript type stripping to read src/data/meta.ts (Node >= 22.18).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { routeMeta, notFoundMeta, tabTitle } from '../src/data/meta.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const siteUrl = (process.env.VITE_SITE_URL ?? '').replace(/\/+$/, '')
const template = readFileSync(join(dist, 'index.html'), 'utf8')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const csp =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https:; base-uri 'self'; object-src 'none'"
const urlFor = (path) => (path === '/' ? `${siteUrl}/` : `${siteUrl}${path}/`)

function render({ title, description, path }) {
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(tabTitle)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(description)}`)
  const extra = [`<meta http-equiv="Content-Security-Policy" content="${csp}" />`]
  if (path === null) extra.push('<meta name="robots" content="noindex" />')
  if (siteUrl && path !== null) {
    extra.push(
      `<link rel="canonical" href="${urlFor(path)}" />`,
      `<meta property="og:url" content="${urlFor(path)}" />`,
    )
  }
  if (siteUrl) {
    extra.push(
      `<meta property="og:image" content="${siteUrl}/og.png" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta name="twitter:image" content="${siteUrl}/og.png" />`,
    )
  }
  if (path === '/') {
    const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'ROZE Group', slogan: 'A different way forward.' }
    if (siteUrl) org.url = `${siteUrl}/`
    extra.push(`<script type="application/ld+json">${JSON.stringify(org)}</script>`)
  }
  return html.replace('<!--seo-->', extra.join('\n    '))
}

for (const r of routeMeta) {
  const out = r.path === '/' ? join(dist, 'index.html') : join(dist, r.path, 'index.html')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, render(r))
}
writeFileSync(join(dist, '404.html'), render({ ...notFoundMeta, path: null }))

writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`)
if (siteUrl) {
  const urls = routeMeta.map((r) => `  <url><loc>${urlFor(r.path)}</loc></url>`).join('\n')
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
}
console.log(`postbuild: ${routeMeta.length} routes + 404.html${siteUrl ? ' + sitemap.xml' : ' (VITE_SITE_URL unset: no canonical/sitemap)'}`)
