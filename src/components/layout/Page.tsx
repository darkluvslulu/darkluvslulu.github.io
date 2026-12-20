import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { metaFor, notFoundMeta } from '../../data/meta'
import { usePageMeta } from '../../lib/usePageMeta'

/** Applies the route's metadata from data/meta.ts (single source shared with the static prerender). */
export function Page({ children, notFound = false }: { children: ReactNode; notFound?: boolean }) {
  const { pathname } = useLocation()
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const meta = notFound ? undefined : metaFor(path)
  usePageMeta(meta?.title ?? notFoundMeta.title, meta?.description ?? notFoundMeta.description, meta ? path : null)
  return <>{children}</>
}
