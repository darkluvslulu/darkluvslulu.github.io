import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { basename, routes } from './routes'
import './styles/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('Root element missing')

const app = (
  <StrictMode>
    <RouterProvider router={createBrowserRouter(routes, { basename })} />
  </StrictMode>
)

// Route pages are prerendered (data-ssr): hydrate the existing markup.
// 404.html is served for any unknown URL, so its markup may not match the
// route the client resolves; render it fresh instead.
if (root.dataset.ssr === 'route') hydrateRoot(root, app)
else createRoot(root).render(app)
