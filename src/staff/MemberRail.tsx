import { X } from 'lucide-react'
import { Avatar } from './Avatar'
import { LiveBadge } from './LiveParts'
import { useProfileCard } from './looks'
import { roleName, type Profile } from './client'

/** Who is in the channel: first those in its call, then everyone who can open it. */
export function MemberRail({ members, inCall, online, onClose }: { members: Profile[]; inCall: string[]; online: ReadonlySet<string>; onClose: () => void }) {
  const showProfile = useProfileCard()
  const rest = members.filter((p) => !inCall.includes(p.id))
  const here = rest.filter((p) => online.has(p.id))
  const groups: [string, Profile[]][] = [
    ['In the call', members.filter((p) => inCall.includes(p.id))],
    ...(['admin', 'staff', 'member'] as const).map((role): [string, Profile[]] => [{ admin: 'Admins', staff: 'Staff', member: 'Members' }[role], here.filter((p) => p.role === role)]),
    ['Offline', rest.filter((p) => !online.has(p.id))],
  ]
  return (
    <>
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-20 bg-black/70 xl:hidden" />
      <aside id="member-rail" aria-label="People in this channel" className="rail-in fixed inset-y-0 right-0 z-30 flex w-[min(18rem,86vw)] flex-col border-l border-line bg-bg-2 xl:static xl:w-60 xl:shrink-0">
        <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5 xl:hidden">
          <p className="text-sm font-medium">People</p>
          <button type="button" aria-label="Close member list" onClick={onClose} className="grid size-11 place-items-center text-fg-muted"><X aria-hidden="true" className="size-5" strokeWidth={1.5} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 xl:pt-4">
          {groups.map(([title, list]) => list.length > 0 && (
            <section key={title} className="mb-5">
              <h2 className="mb-1 px-2.5 font-sans text-xs font-medium tracking-normal text-fg-muted">{title}, {list.length}</h2>
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => showProfile(p.id)} className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left hover:bg-surface ${title === 'Offline' ? 'opacity-55 hover:opacity-100' : ''}`}>
                      <Avatar profile={p} online={online.has(p.id)} className="size-8 text-xs" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm">{p.display_name}</span><span className="block truncate text-xs text-fg-muted">{p.status || p.title || roleName(p)}</span></span>
                      <LiveBadge member={p.id} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </aside>
    </>
  )
}
