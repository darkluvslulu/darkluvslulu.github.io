import { useEffect, useState } from 'react'
import type { Profile } from './client'
import { linkTo } from './media'

interface Props {
  /** Missing for people whose account has been deleted. */
  profile: Pick<Profile, 'id' | 'display_name' | 'avatar_path'> | undefined
  className?: string
}

/** A steady, muted colour per person, so initials are easy to tell apart. */
function hue(id: string): number {
  let n = 0
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 360
  return n
}

/** Profile picture, or initials without one. Decorative: the name is always written next to it. */
export function Avatar({ profile, className = 'size-9 text-sm' }: Props) {
  const initial = [...(profile?.display_name ?? '?')][0]?.toUpperCase()
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-medium text-fg select-none ${className}`}
      style={{ background: profile ? `hsl(${hue(profile.id)} 28% 32%)` : 'var(--color-surface)' }}
    >
      {initial}
      {profile?.avatar_path && <Picture key={profile.avatar_path} path={profile.avatar_path} />}
    </span>
  )
}

/** Covers the initials once loaded; if it can't load, they simply stay. */
function Picture({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void linkTo(path).then((next) => { if (live) setUrl(next) })
    return () => { live = false }
  }, [path])
  return url && <img src={url} alt="" decoding="async" onError={() => setUrl(null)} className="absolute inset-0 size-full object-cover" />
}
