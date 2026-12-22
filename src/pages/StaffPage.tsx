import { lazy, Suspense, useSyncExternalStore } from 'react'

// The portal and its client library load only here, only in the browser.
const Portal = lazy(() => import('../staff/Portal'))
const subscribe = () => () => undefined

const loading = <p role="status" className="grid min-h-dvh place-items-center text-sm text-fg-muted">Loading…</p>

export default function StaffPage() {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false)
  return inBrowser ? <Suspense fallback={loading}><Portal /></Suspense> : loading
}
