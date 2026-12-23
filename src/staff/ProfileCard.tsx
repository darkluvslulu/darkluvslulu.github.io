import { useEffect, useRef } from 'react'
import { Flag, MessageCircle, Pencil, X } from 'lucide-react'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { twitchUrl, useStream } from './live'
import { LiveBadge, StreamPreview } from './LiveParts'
import { bannerStyle, hueOf, type Banner } from './looks'
import { isPaused, roleName, type Profile } from './client'
import { TIERS } from './tiers'

const since = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })

/** The card itself; also the live preview on the account page. */
export function ProfileFace({ profile, online }: { profile: Profile; online: boolean }) {
  const hue = hueOf(profile)
  const stream = useStream(profile.id)
  return (
    <>
      <div aria-hidden="true" className="h-28" style={bannerStyle(hue, (profile.banner as Banner | null | undefined) ?? 'glow')} />
      <div className="px-6 pb-6">
        <span className="-mt-11 inline-block rounded-full border-[6px] border-bg-2"><Avatar profile={profile} className="size-20 text-3xl" /></span>
        <h2 className="mt-2 text-2xl [overflow-wrap:anywhere]">{profile.display_name}</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
          <span className="rounded-full px-2.5 py-0.5 font-medium" style={{ background: `hsl(${hue} 40% 50% / 0.22)`, color: `hsl(${hue} 60% 84%)` }}>{roleName(profile)}</span>
          {(profile.title || profile.department) && <span>{[profile.title, profile.department].filter(Boolean).join(', ')}</span>}
          {profile.tier && profile.tier !== 'staff' && profile.role !== 'member' && <span>{TIERS[profile.tier]}</span>}
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 rounded-full ${online ? 'bg-[#7fd1a0]' : 'bg-fg-muted/50'}`} />{online ? 'Online' : 'Offline'}</span>
          <LiveBadge member={profile.id} />
          {isPaused(profile) && <span className="text-[#e9c46a]">Paused</span>}
        </p>
        {profile.status && <p className="mt-4 rounded-xl bg-surface px-3.5 py-2.5 text-sm [overflow-wrap:anywhere]">{profile.status}</p>}
        {profile.bio && <p className="mt-4 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{profile.bio}</p>}
        {stream && <div className="mt-4"><StreamPreview stream={stream} /><p className="mt-2 line-clamp-2 text-sm [overflow-wrap:anywhere]">{stream.title}</p></div>}
        {profile.twitch && <p className="mt-3 text-sm"><a href={twitchUrl(profile.twitch)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-accent hover:text-fg">twitch.tv/{profile.twitch}<span className="sr-only"> (opens in a new tab)</span></a></p>}
        <p className="mt-4 text-xs text-fg-muted">Joined {since.format(new Date(profile.created_at))}</p>
      </div>
    </>
  )
}

export function ProfileCard({ profile, me, online, onClose, onMessage, onEdit, onReport }: { profile: Profile; me: string; online: boolean; onClose: () => void; onMessage: () => void; onEdit: () => void; onReport?: (() => void) | undefined }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const then = (run: () => void) => () => { dialog.current?.close(); run() }
  return (
    <dialog
      ref={dialog}
      aria-label={`${profile.display_name}’s profile`}
      onClose={onClose}
      // A click on the dimmed page around it lands on the dialog itself.
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}
      className="staff-dialog m-auto max-h-[92dvh] w-[min(22rem,92vw)] overflow-y-auto rounded-card border border-edge bg-bg-2 p-0 text-fg shadow-card backdrop:bg-black/70"
    >
      <div>
        <ProfileFace profile={profile} online={online} />
        <div className="px-6 pb-6">
          {profile.id === me
            ? <button type="button" onClick={then(onEdit)} className={`${buttonClass('secondary')} w-full`}><Pencil aria-hidden="true" className="size-4" strokeWidth={1.5} /> Edit profile</button>
            : profile.active && <button type="button" onClick={then(onMessage)} className={`${buttonClass()} w-full`}><MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} /> Message</button>}
          {profile.id !== me && onReport && <button type="button" onClick={then(onReport)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 text-sm text-fg-muted hover:text-fg"><Flag aria-hidden="true" className="size-3.5" strokeWidth={1.6} /> Report</button>}
        </div>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-black/50 hover:bg-black/70"><X aria-hidden="true" className="size-4" strokeWidth={1.75} /></button>
      </div>
    </dialog>
  )
}
