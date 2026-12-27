# ROZE Group — website

*A different way forward.*

Static corporate website for ROZE Group and its ventures (TEMPO, MATTER, LUAV, SORA, FAULTLINE, LUMORA).
React + TypeScript + Vite + Tailwind CSS v4 + React Router + Framer Motion, served by Cloudflare, with GitHub Pages as a fallback.
No backend, database or paid hosting.

## Local development

Requires Node.js ≥ 22.18 (Node 24 LTS recommended — the build script reads a `.ts` file with Node's built-in type stripping).

```sh
npm ci
npm run dev        # http://localhost:5173/
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` | Typecheck, production build, then `scripts/postbuild.mjs` |
| `npm run preview` | Serve `dist/` locally to test the production build |

## Project structure

```
src/
  components/
    layout/      RootLayout, Page (metadata), PageHero, LegalPage
    navigation/  Header (sticky + accessible mobile menu), Footer
    sections/    Homepage sections, ContactForm
    ventures/    VentureCard, VentureRow, VentureMark (per-venture artwork)
    ui/          Wordmark, Button, Reveal, SectionHeading, Field, StatusBadge
  data/          ventures.ts (all venture content), meta.ts (titles/descriptions), site.ts
  lib/           metadata hook, motion presets, contact validation, button styles
  pages/         One file per route
  styles/        global.css — design tokens (@theme) and base styles
scripts/postbuild.mjs   Per-route HTML, 404.html, CSP, robots.txt, sitemap.xml
```

Venture content lives in `src/data/ventures.ts`. Every venture page renders from that data through one layout
(`pages/VenturePage.tsx`) in the venture's own palette. Only add `links` once an official URL is public, and keep
claims factual — no release dates or features that have not been announced.

## Routing on GitHub Pages

The app uses clean URLs (`/ventures/luav`). GitHub Pages has no SPA rewrites, so `postbuild.mjs` writes a real
`index.html` for every route in `src/data/meta.ts` (e.g. `dist/ventures/luav/index.html`) with that page's title,
description and canonical URL baked in. Direct visits and refreshes return HTTP 200. Any other URL is served
`404.html`, which boots the app and shows the custom 404 page. **When you add a route, add it to `meta.ts` too.**

## GitHub repository configuration

1. The site lives in `darkluvslulu/darkluvslulu.github.io` (a user site, served from the domain root). Push to `main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main` (or run the workflow manually). `.github/workflows/deploy.yml` typechecks, lints, builds and deploys.
4. The site appears at `https://darkluvslulu.github.io/`.

The earlier project-site copy at `darkluvslulu/roze-group` (`/roze-group/`) is kept as a backup.

The workflow takes the base path and public URL from `actions/configure-pages`, so canonical URLs, Open Graph
tags and `sitemap.xml` use the real address automatically. A different repository name or a custom domain
(Settings → Pages → Custom domain) needs no code change. For local builds, `vite.config.ts` defaults the base to
`/`; for a project site build with `BASE_PATH=/<repo>/ npm run build`.

### Contact form

Messages from `/contact` are stored by the `send_enquiry` function in `supabase/setup.sql` and appear under **Website
messages** in the staff portal, for admins only. Visitors can add a message and nothing else. The database checks every
field and allows three messages an hour per sender and thirty in total. The form says a message arrived only once it is
stored. No official ROZE email address is included in this repository.

### News

Admins write posts under **Website news** in the staff portal, and `/news` loads them from the `news` table when someone
opens the page. Anyone can read them; only admins can add, change or delete them.

### Share pictures

`public/og.png` and `public/og/<venture>.png` are the pictures shown when a link is shared. After changing a venture's
name, tagline or colours, run `npm run build && node scripts/share-cards.mjs` and commit them.

## Staff portal (`/staff`)

Everything about staff, members and calls is behind this login; the public site shows and links none of it beyond **Sign in**. Besides text and voice channels (open to everyone, staff, chosen people or admins, enforced by the database rules), the portal has a directory, events, reports, saved notifications, direct messages, replies, reactions, @mentions, pins, search, a task board, announcements and calls. Direct messages are limited to their two members by the database rules, but anyone with access to the Supabase dashboard can read them. After changing `supabase/setup.sql` or `supabase/functions/staff/index.ts`, run or deploy them again in Supabase by hand.

Login and chat with admin approval, backed by Supabase. The page is static; the database rules in
`supabase/setup.sql` decide who can read and write. The URL and publishable key in
`src/data/backend.ts` are public by design. **Never commit the secret / `service_role` key.**

1. In Supabase, create your own account under **Authentication → Users** first.
2. Run `supabase/setup.sql` in the SQL Editor (safe to run again). On a new project the oldest
   account becomes the admin.
3. Enable the Google provider. In the Google client, add `<site>/staff/` as an authorized redirect URI
   and put its client ID in `src/data/backend.ts`. Set Supabase's Site URL to `<site>/staff/`, then turn on
   **Allow new users to sign up**. Keep **Confirm email** on.
4. For calls and notifications: deploy `supabase/functions/staff/index.ts` as an Edge Function (live
   address: `super-api`, set in `src/staff/backendFunction.ts`) with **Verify JWT** off. Calls also need the
   secrets `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. The function also takes removed members out of calls and deletes files nothing uses any more, so redeploy it whenever it changes.
   LIVE badges need `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` from an app on dev.twitch.tv.
5. New people on the staff page have no access until an admin approves them under **Directory**.
6. People apply to SORA at `/apply`. Staff vote under **Ceremony**; being accepted never gives portal access.

### Two-step login, admin log and lockdown

- **Two-step login:** optional for everyone, and admins without it see a reminder on Home. Once someone turns it on in
  Settings, their login opens nothing until the code from their authenticator app was given. The database rules
  decide this (`private.login_is_enough`).
- **Lost phone:** in Supabase, open **Authentication → Users**, pick the person and remove their MFA factors.
  They can then sign in without a code and set it up again in Settings.
- **Admin log:** filled by database triggers. Nobody can change it through the portal; whoever has the Supabase
  dashboard can.
- **Lockdown:** only admins can write or call, new accounts are refused, and the staff function takes everyone else
  out of calls. If no admin can sign in, end it in the SQL Editor:
  `update public.site_state set locked_at = null;`

## Security

- No cookies, analytics or third-party scripts. Fonts are self-hosted via `@fontsource-variable`.
- A Content-Security-Policy `<meta>` tag is added to production HTML (GitHub Pages cannot set response headers;
  `frame-ancestors` and HSTS therefore cannot be configured there — use a CDN in front if those are required).
- `.env*` files are git-ignored. Nothing secret is needed to build.

## Known limitations

- No product screenshots exist yet; venture pages show abstract identity artwork and say so.
- No social or GitHub links are listed, because none have been verified.
- Legal pages are sensible defaults, not legal advice — have them reviewed before relying on them.

On iPhones, a call carries on in the background only in a browser tab, and only while the microphone is
open; Home Screen apps are cut off by iOS (WebKit bugs 236509 and 239602). See `src/staff/useCallOnPhone.ts`.

## Hosting on Cloudflare

`wrangler.jsonc` and `public/_headers` set the site up as static files on Cloudflare Workers.

1. `npx wrangler login` once, to connect this computer to the Cloudflare account.
2. `npm run deploy` lints, builds and publishes. Add `-- --dry-run` to stop before publishing.

A route in `wrangler.jsonc` answers `rozegroup.lol` from Cloudflare. GitHub Pages stays on underneath: it redirects `www`
and is the fallback if the route is removed. Pushing to `main` does not update the live site; `npm run deploy` does.
