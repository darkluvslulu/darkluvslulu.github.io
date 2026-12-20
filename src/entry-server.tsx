// Build-time only: renders a URL to static HTML. Used by scripts/postbuild.mjs.
import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router'
import { basename, routes } from './routes'

export async function render(url: string): Promise<string> {
  const handler = createStaticHandler(routes, { basename })
  const context = await handler.query(new Request(new URL(url, 'http://localhost')))
  if (context instanceof Response) throw new Error(`Unexpected redirect while prerendering ${url}`)
  const router = createStaticRouter(handler.dataRoutes, context)

  // hydrate={false}: no inline hydration script (the CSP forbids inline scripts
  // and there is no loader data to hand over).
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </StrictMode>,
    // React outlines large Suspense boundaries into late segments swapped in by
    // inline scripts. A static page has nothing to stream, so keep it all inline.
    { progressiveChunkSize: Number.POSITIVE_INFINITY },
  )
  const html = await new Response(prelude).text()

  // Pages are imported eagerly in the server build, so nothing should suspend.
  // An inline <script> would mean a boundary streamed late; the CSP would block it.
  if (html.includes('<script')) throw new Error(`Prerender of ${url} contains inline scripts`)
  return html
}
