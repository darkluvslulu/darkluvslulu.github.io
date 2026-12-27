import type { Venture } from '../types/venture.ts'

/**
 * Venture content. Keep every claim factual: no release dates, availability,
 * features or links that have not been verified. `focus` lists areas of work,
 * not shipped capabilities. Add `links` only once an official URL is public.
 */
export const ventures: Venture[] = [
  {
    slug: 'tempo',
    name: 'TEMPO',
    category: 'Productivity',
    summary: 'A calm, frosted-glass desktop calendar for Windows.',
    positioning: 'Time, without the friction.',
    description: [
      'TEMPO is a desktop calendar for Windows, built with C#, .NET 10 and Avalonia. It is designed to feel calm: soft frosted-glass surfaces, a lavender light theme and restrained motion that respects reduced-motion settings.',
      'It offers five views — Day, Week, Month, Year and Agenda — with direct manipulation and keyboard-first navigation. TEMPO is a work in progress: today’s main version runs on sample data. Saving a real calendar on your own computer is written and waiting for review.',
    ],
    focus: [
      'Day, Week, Month, Year and Agenda views with overlap-aware layout',
      'Drag to reschedule and resize to change duration',
      'Full event editing, global search (Ctrl+F) and keyboard shortcuts',
      'Frosted-glass design system with a lavender light theme',
    ],
    status: 'In development',
    statusNote:
      'Early pre-release (v0.1.0). The main version does not save events yet, so it is not ready for everyday use.',
    progress: {
      checked: '28 December 2026',
      built: [
        'Five calendar views, with drag, resize and full event editing',
        'Search across titles, locations and notes',
        'Refreshed glass interface, with text contrast checked against WCAG AA',
        'Year view reworked to build its page about five times faster',
      ],
      inReview: [
        'Saving events to a local database, with verified backups before upgrades',
        'Safer handling of time zones, daylight saving and damaged records',
        'TEMPO’s own app and taskbar icon',
      ],
      next: ['Repeating events', 'Calendar file (ICS) import and export', 'Sync, sharing and notifications'],
    },
    links: [
      { label: 'Source code on GitHub', href: 'https://github.com/darkluvslulu/TEMPO' },
      { label: 'v0.1.0 pre-release', href: 'https://github.com/darkluvslulu/TEMPO/releases' },
    ],
    facts: [
      { label: 'Platform', value: 'Windows desktop' },
      { label: 'Built with', value: 'C#, .NET 10, Avalonia' },
      { label: 'Licence', value: 'Apache-2.0 (open source)' },
    ],
    images: [
      { src: 'ventures/tempo/tempo-main.png', alt: 'TEMPO month view showing a December calendar with colour-coded events and a mini calendar sidebar', caption: 'Month view', width: 1280, height: 820 },
      { src: 'ventures/tempo/week.png', alt: 'TEMPO week view with timed events laid out across seven days', caption: 'Week view', width: 1280, height: 820 },
      { src: 'ventures/tempo/agenda.png', alt: 'TEMPO agenda view listing upcoming events', caption: 'Agenda view', width: 1280, height: 820 },
      { src: 'ventures/tempo/year.png', alt: 'TEMPO year view showing twelve months at a glance', caption: 'Year view', width: 1400, height: 850 },
      { src: 'ventures/tempo/search.png', alt: 'TEMPO global search with highlighted matches', caption: 'Search', width: 1280, height: 820 },
    ],
    related: ['matter', 'sora'],
    theme: { bg: '#1a1726', surface: '#262138', fg: '#f3efff', muted: '#b4aacb', accent: '#c9b6f2', motif: 'frost' },
  },
  {
    slug: 'matter',
    name: 'MATTER',
    category: 'Security technology',
    summary: 'An open-source endpoint security platform, engineered from the foundations up.',
    positioning: 'The endpoint security platform. Reimagined.',
    description: [
      'MATTER is an open-source endpoint security platform for Windows, in early development. Its long-term aim is to bring antivirus, endpoint detection and response, behavioural intelligence, ransomware protection and incident response together into one cohesive platform — rather than a collection of disconnected utilities.',
      'It is built around explicit commitments: security first, verifiable protection, transparency about limitations, local-first privacy and measured performance. Every security claim must have supporting evidence, and the roadmap is not a release promise.',
    ],
    focus: [
      'SHIELD — threat prevention and real-time protection',
      'INTELLIGENCE — file reputation, YARA and threat indicators',
      'WATCHTOWER — behavioural monitoring and process telemetry',
      'RESPONSE — quarantine, containment and recovery',
      'RESEARCH — isolated detection research and validation',
      'CONSOLE — endpoint visibility and investigation timelines',
    ],
    status: 'Early research',
    statusNote:
      'Early development and not production-ready. MATTER does not protect a computer yet. The foundations are in place, and the platform areas listed here are the plan.',
    progress: {
      checked: '28 December 2026',
      built: [
        'Written specification, threat model and feature catalogue',
        'Recorded design decisions, including no custom kernel driver in the initial phases',
        'Core libraries with automated build and test checks',
      ],
      inReview: [
        'Local storage with a tamper-evident audit log',
        'Process and Windows event log collectors that only observe',
        'Process intelligence: what started what, and in which context',
        'Experimental detection engine. Its three rules are switched off and tested only on synthetic data',
      ],
      next: ['Background service with authenticated connections', 'File inspection, YARA-X rules and quarantine', 'Ransomware and network defences', 'Desktop app'],
    },
    links: [{ label: 'Source code on GitHub', href: 'https://github.com/darkluvslulu/MATTER' }],
    facts: [
      { label: 'Platform', value: 'Windows (initial target)' },
      { label: 'Built with', value: 'C#, .NET 10, Avalonia' },
      { label: 'Licence', value: 'Apache-2.0 (open source)' },
    ],
    related: ['luav', 'tempo'],
    theme: { bg: '#0c0c0e', surface: '#17171b', fg: '#ececf0', muted: '#9a9aa4', accent: '#c8a9f4', motif: 'grid' },
  },
  {
    slug: 'luav',
    name: 'LUAV',
    category: 'Endpoint protection',
    summary: 'A Windows endpoint security platform built around behavioural analysis and evidence.',
    positioning: 'Lightweight by design. Relentless by nature.',
    description: [
      'LUAV is an independent Windows endpoint security project. It aims to move beyond file-by-file signature matching towards understanding what is happening across an endpoint — processes, execution context, file and registry changes, network activity and the relationships between them.',
      'Its principles are performance, intelligence, transparency, reliability and responsibility: no simulated protection, no fabricated telemetry, and no weakening of Windows’ own security controls. If a capability is unavailable, LUAV should say so.',
    ],
    focus: [
      'Prevent — static inspection, PE analysis, signatures and YARA-X',
      'Detect — Windows telemetry through standard user-mode ETW sensors',
      'Understand — event correlation, process lineage and explainable, evidence-based decisions',
      'Respond — policy-based, graduated response and quarantine',
      'Foundry — continuous verification that each capability actually works',
      'Performance budgets as an engineering target, published only when measured',
    ],
    status: 'In development',
    statusNote:
      'Early-stage and not production-ready. LUAV observes and raises alerts, but does not block or quarantine anything yet. Keep Microsoft Defender on.',
    progress: {
      checked: '28 December 2026',
      built: [
        'Live Windows sensors for processes, loaded modules, files, the registry and the network',
        'File inspection: hashes, signatures, program structure, archives and YARA-X',
        'Intelligence engine that links related activity into explained alerts',
        'Background service with verified, audited connections',
        'Desktop app with live service status and settings',
        'Foundry, which builds, tests and measures every change',
      ],
      next: ['Scanning and alerts inside the desktop app', 'Quarantine and graduated response', 'Ransomware defence', 'False-positive testing on a large set of clean files'],
    },
    images: [
      { src: 'ventures/luav/overview.webp', alt: 'LUAV desktop overview. It reads “Not protecting”, says the service is not running, and lists which capabilities are implemented in this build', caption: 'Overview, with the background service stopped. LUAV says plainly when it isn’t protecting you.', width: 1180, height: 760 },
    ],
    links: [{ label: 'Source code on GitHub', href: 'https://github.com/darkluvslulu/LUAV' }],
    facts: [
      { label: 'Platform', value: 'Windows 11 (x64)' },
      { label: 'Built with', value: 'C#, .NET 10, Avalonia' },
      { label: 'Licence', value: 'AGPL-3.0, with a commercial licence option' },
    ],
    related: ['matter', 'faultline'],
    theme: { bg: '#08080a', surface: '#141416', fg: '#f2f2f4', muted: '#8f8f97', accent: '#c8a9f4', motif: 'shield' },
  },
  {
    slug: 'sora',
    name: 'SORA',
    category: 'Community',
    summary: 'An exclusive Discord community where membership is earned, not given.',
    positioning: 'Membership isn’t given. It’s earned.',
    description: [
      'SORA is an exclusive Discord community and an independent community venture within ROZE Group. It is not an open server: prospective members are vetted, and access is granted only once they have been accepted.',
      'That selectivity is the point. A carefully curated membership makes room for trust, mutual respect and real connection — a space with its own culture, held to standards its members share.',
      'Its identity is quiet and nocturnal: lavender light over midnight navy, softened by frosted glass.',
    ],
    focusTitle: 'What SORA stands for',
    focusIntro: 'The principles every member is accepted on — and expected to uphold.',
    focus: [
      'Selective membership — access is earned through vetting, never by simply signing up',
      'Trust and mutual respect — the foundation of every interaction',
      'Community standards — clear expectations, held by every member',
      'A curated membership — chosen with care, so the community stays what it is',
    ],
    status: 'Vetted membership',
    statusNote: 'Joining is not open to everyone. Prospective members apply, are vetted and must be accepted before receiving access.',
    links: [],
    linksEmpty: 'There is no public invite. Access is granted only to accepted members.',
    takesApplications: true,
    facts: [
      { label: 'Type', value: 'Private community' },
      { label: 'Platform', value: 'Discord' },
      { label: 'Access', value: 'Vetted and earned' },
    ],
    showImagery: false,
    related: ['faultline', 'tempo'],
    theme: { bg: '#0e1226', surface: '#18203a', fg: '#eef0ff', muted: '#a3a9cc', accent: '#c8a9f4', motif: 'orbit' },
  },
  {
    slug: 'faultline',
    name: 'FAULTLINE',
    category: 'Game development',
    summary: 'Game development and interactive entertainment with a grounded, cinematic tone.',
    positioning: 'Grounded worlds. Real weight.',
    description: [
      'FAULTLINE is ROZE’s game development venture, focused on interactive entertainment with a realistic, cinematic direction.',
      'The studio identity favours restraint: muted tones, physical texture and atmosphere over spectacle.',
    ],
    focus: ['Game development', 'Interactive entertainment', 'Grounded, cinematic art direction'],
    status: 'Early research',
    statusNote: 'Early stage. No titles have been announced.',
    links: [],
    related: ['sora', 'lumora'],
    theme: { bg: '#141210', surface: '#211d19', fg: '#ede6dc', muted: '#a59a8b', accent: '#c98a52', motif: 'strata' },
  },
  {
    slug: 'lumora',
    name: 'LUMORA',
    category: 'Film & entertainment',
    summary: 'A movie and entertainment platform with a premium, cinematic experience.',
    positioning: 'The feeling of the cinema, at home.',
    description: [
      'LUMORA is a movie and entertainment platform venture. Its direction is a premium, cinematic viewing experience with a focus on presentation.',
      'The identity is dark and luminous — light emerging from darkness, like a screen in a quiet room.',
    ],
    focus: ['Film and entertainment platform', 'Cinematic presentation', 'Premium viewing experience'],
    status: 'In development',
    statusNote: 'In development. Availability and content have not been announced.',
    links: [],
    related: ['faultline', 'sora'],
    theme: { bg: '#0b0a0d', surface: '#18151b', fg: '#f6efe6', muted: '#a99f97', accent: '#e8c48a', motif: 'aperture' },
  },
]

export const getVenture = (slug: string | undefined): Venture | undefined =>
  ventures.find((v) => v.slug === slug)
