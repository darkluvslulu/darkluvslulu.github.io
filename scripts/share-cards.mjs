// Draws the pictures shown when a page is shared (public/og.png and public/og/<venture>.png).
// Run it by hand after a venture's name, tagline or colours change, then commit the pictures:
//   npm run build && node scripts/share-cards.mjs
// Needs Google Chrome; set CHROME to its path if it isn't in the usual place.
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { ventures } from '../src/data/ventures.ts'

const run = promisify(execFile)
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const root = join(import.meta.dirname, '..')
const assets = join(root, 'dist/assets')
const font = readFileSync(join(assets, readdirSync(assets).find((f) => f.startsWith('geist-latin-wght-normal'))))
const work = mkdtempSync(join(tmpdir(), 'roze-cards-'))

const card = ({ bg, fg, muted, accent, art, label, title, line, big }) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font.toString('base64')});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:${bg};color:${fg};font-family:Geist}
.art{position:absolute;top:0;right:0;width:760px;height:630px}.art>*{width:100%;height:100%;object-fit:contain}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,${bg} 38%,transparent 80%)}
main{position:absolute;inset:0;padding:72px 80px;display:flex;flex-direction:column}
.brand{font-size:30px;font-weight:600;letter-spacing:.14em}.brand i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#a78bfa;margin-left:1px}
.label{margin-top:auto;font-size:24px;font-weight:500;color:${accent}}h1{margin-top:14px;font-size:${big}px;line-height:1;font-weight:600;letter-spacing:-.045em;max-width:900px}
.line{margin-top:26px;font-size:31px;line-height:1.35;color:${muted};max-width:760px}</style>
<div class="art">${art}</div><div class="shade"></div><main><div class="brand">ROZE<i></i></div><p class="label">${label}</p><h1>${title}</h1><p class="line">${line}</p></main>`

async function draw(name, options, out) {
  const page = join(work, `${name}.html`)
  writeFileSync(page, card(options))
  await run(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', `--user-data-dir=${join(work, name)}`, `--screenshot=${out}`, pathToFileURL(page).href])
  console.log(`drew ${name}`)
}

mkdirSync(join(root, 'public/og'), { recursive: true })
const rose = readFileSync(join(root, 'public/brand/rose.webp')).toString('base64')
await Promise.all([
  draw('roze', { bg: '#000', fg: '#f5f5f5', muted: '#a1a1aa', accent: '#a78bfa', art: `<img style="opacity:.55" src="data:image/webp;base64,${rose}">`, label: 'ROZE Group', title: 'A different way forward.', line: 'Independent ventures in technology, security and entertainment.', big: 86 }, join(root, 'public/og.png')),
  ...ventures.map((v) => {
    // The venture's own artwork, as built into its page.
    const art = /<svg viewBox="0 0 400 300".*?<\/svg>/s.exec(readFileSync(join(root, `dist/ventures/${v.slug}/index.html`), 'utf8'))[0]
    return draw(v.slug, { ...v.theme, art, label: v.category, title: v.name, line: v.positioning, big: 148 }, join(root, `public/og/${v.slug}.png`))
  }),
])
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
