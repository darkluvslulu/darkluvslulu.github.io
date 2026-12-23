import { Page } from '../components/layout/Page'
import { ButtonLink } from '../components/ui/Button'

export default function NotFoundPage() {
  return (
    <Page notFound>
      <section className="container-page flex min-h-[80svh] flex-col justify-center pt-32 pb-20">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-5 text-title">This page doesn’t exist.</h1>
        <p className="mt-6 max-w-md text-lead text-fg-muted">The link may be out of date, or the address may have been mistyped.</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to="/" arrow>Return home</ButtonLink>
          <ButtonLink to="/ventures" variant="secondary">View ventures</ButtonLink>
        </div>
      </section>
    </Page>
  )
}
