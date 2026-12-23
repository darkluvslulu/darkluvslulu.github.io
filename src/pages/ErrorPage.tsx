import { isRouteErrorResponse, useRouteError } from 'react-router'
import NotFoundPage from './NotFoundPage'
import { Wordmark } from '../components/ui/Wordmark'

/** Router-level error boundary. Rendered without the layout so it works even if the layout failed. */
export default function ErrorPage() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  if (import.meta.env.DEV) console.error(error)
  return (
    <main className="container-page flex min-h-svh flex-col justify-center py-20">
      <a href={import.meta.env.BASE_URL} aria-label="ROZE Group — home" className="text-lg"><Wordmark /></a>
      <h1 className="mt-16 text-title">Something went wrong.</h1>
      <p className="mt-6 max-w-md text-lead text-fg-muted">An unexpected error stopped this page from loading. Reloading usually helps.</p>
      <div className="mt-10 flex gap-3">
        <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 items-center rounded-control bg-fg px-6 text-sm font-medium text-bg hover:bg-highlight">
          Reload page
        </button>
        <a href={import.meta.env.BASE_URL} className="inline-flex min-h-11 items-center rounded-control border border-line px-6 text-sm text-fg hover:bg-surface">Go home</a>
      </div>
    </main>
  )
}
