import { useEffect, useState } from 'react'
import type { Profile } from './client'
import { hueOf } from './looks'
import { linkTo } from './media'

interface Props {
  /** Missing for people whose account has been deleted. */
  profile: Pick<Profile, 'id' | 'display_name' | 'avatar_path' | 'hue'> | undefined
  className?: string
  /** Adds a green dot. */
  online?: boolean
}

/** Profile picture, or initials without one. Decorative: the name is always written next to it. */
export function Avatar({ profile, className = 'size-9 text-sm', online = false }: Props) {
  const initial = [...(profile?.display_name ?? '?')][0]?.toUpperCase()
  const picture = (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-medium text-fg select-none ${className}`}
      style={{ background: profile ? `hsl(${hueOf(profile)} 28% 32%)` : 'var(--color-surface)' }}
    >
      {initial}
      {profile?.avatar_path && <Picture key={profile.avatar_path} path={profile.avatar_path} />}
    </span>
  )
  return online
    ? <span className="relative shrink-0">{picture}<span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-bg-2 bg-[#7fd1a0]" /></span>
    : picture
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
