import { useEffect } from 'react'
import { site } from '../data/site'
import { tabTitle } from '../data/meta'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

/** Keeps <title>, description, Open Graph and canonical in sync on client-side navigation. */
export function usePageMeta(title: string, description: string, path: string | null) {
  useEffect(() => {
    document.title = tabTitle
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    const url = site.url && path !== null ? `${site.url}${path === '/' ? '/' : `${path}/`}` : null
    setCanonical(url)
    if (url) setMeta('property', 'og:url', url)
    setMeta('name', 'robots', path === null ? 'noindex' : 'index, follow')
  }, [title, description, path])
}
