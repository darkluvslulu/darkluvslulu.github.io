import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { thumbnail, twitchUrl, useStream, type Stream } from './live'
import { useProfileCard } from './looks'
import type { Profile } from './client'

const pill = 'shrink-0 rounded bg-[#c62f45] px-1.5 py-0.5 text-[0.65rem] leading-none font-semibold tracking-wider text-white'

/** Shows only while this member is live. */
export function LiveBadge({ member }: { member: string | undefined }) {
  return useStream(member) ? <span className={pill}>LIVE<span className="sr-only"> on Twitch</span></span> : null
}

function lasted(since: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 60_000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
const count = new Intl.NumberFormat()

export function StreamPreview({ stream }: { stream: Stream }) {
  const [version] = useState(() => Math.floor(Date.now() / 300_000))
  const [broken, setBroken] = useState(false)
  return (
    <a href={twitchUrl(stream.login)} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${stream.login} on Twitch (opens in a new tab)`} className="relative block aspect-video overflow-hidden rounded-xl bg-deep">
      {!broken && <img src={thumbnail(stream.login, version)} alt="" width={640} height={360} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="size-full object-cover" />}
      <span className={`absolute top-3 left-3 ${pill}`}>LIVE</span>
      <span className="absolute bottom-3 left-3 rounded bg-black/75 px-2 py-1 text-xs text-white">{count.format(stream.viewers)} watching · {lasted(stream.started_at)}</span>
    </a>
  )
}

export function StreamCard({ stream, profile, wide }: { stream: Stream; profile: Profile; wide: boolean }) {
  const showProfile = useProfileCard()
  return (
    <section aria-label={`${profile.display_name} is live`} className={`relative rounded-2xl border border-[#c62f45]/60 bg-bg-2 p-4 md:p-5 ${wide ? 'grid gap-5 md:col-span-2 md:grid-cols-2' : 'space-y-4'}`}>
      <StreamPreview stream={stream} />
      <div className="flex min-w-0 flex-col items-start justify-center gap-3">
        <button type="button" onClick={() => showProfile(profile.id)} className="flex min-h-11 max-w-full items-center gap-3 text-left hover:underline">
          <Avatar profile={profile} className="size-9 text-sm" /><span className="truncate font-medium">{profile.display_name}</span>
        </button>
        <p className="line-clamp-2 [overflow-wrap:anywhere]">{stream.title || 'Live on Twitch'}</p>
        {stream.game && <p className="text-sm text-fg-muted">{stream.game}</p>}
        <a href={twitchUrl(stream.login)} target="_blank" rel="noopener noreferrer" className={buttonClass()}>Watch on Twitch <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.5} /></a>
      </div>
    </section>
  )
}
