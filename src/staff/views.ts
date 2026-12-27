import type { Target } from './ChannelView'

export type Page = 'home' | 'calls' | 'inbox' | 'search' | 'tasks' | 'events' | 'members' | 'account' | 'new-channel' | 'reports' | 'enquiries' | 'news' | 'ceremony' | 'security' | 'guidelines'
export type View = { kind: 'channel'; id: string; target?: Target } | { kind: Page }
export const TITLES: Record<Page, string> = {
  home: 'Home', calls: 'Calls', inbox: 'Notifications', search: 'Search', tasks: 'Tasks', events: 'Events',
  members: 'Directory', account: 'Settings', 'new-channel': 'New channel', reports: 'Reports', enquiries: 'Website messages', news: 'Website news', ceremony: 'Ceremony', security: 'Security', guidelines: 'Community guidelines',
}
export const isPage = (name: string | null): name is Page => name !== null && Object.hasOwn(TITLES, name)
