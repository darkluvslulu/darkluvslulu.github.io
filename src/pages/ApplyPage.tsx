import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Page } from '../components/layout/Page'
import { ApplyIntro } from '../components/sections/ApplyIntro'
import { buttonClass } from '../lib/button'

// Signing in and applying need the backend's client library, which loads only here and only in the browser.
const ApplyApp = lazy(() => import('../staff/ApplyApp'))
const subscribe = () => () => undefined

const loading = (
  <ApplyIntro bud={<div className="mx-auto aspect-square w-full max-w-[min(26rem,44dvh)] rounded-full border border-edge" />}>
    <button type="button" disabled className={`${buttonClass()} opacity-60`}>Continue with Google</button>
  </ApplyIntro>
)

export default function ApplyPage() {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false)
  return (
    <Page>
      <div className="container-page pt-28 pb-(--spacing-section) md:pt-36">
        {inBrowser ? <Suspense fallback={loading}><ApplyApp /></Suspense> : loading}
      </div>
    </Page>
  )
}
