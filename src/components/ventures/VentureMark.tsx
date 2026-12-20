import type { VentureTheme } from '../../types/venture'

/**
 * Abstract, static artwork expressing each venture's own identity.
 * Deliberately not product screenshots: no product imagery has been published yet.
 */
export function VentureMark({ theme, className = '' }: { theme: VentureTheme; className?: string }) {
  const { accent, fg, surface, motif } = theme
  const id = `vm-${motif}`
  return (
    <svg viewBox="0 0 400 300" className={className} role="presentation" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor={accent} stopOpacity="0.35" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fg} stopOpacity="0.22" />
          <stop offset="1" stopColor={fg} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {motif === 'frost' && (
        <g>
          <rect width="400" height="300" fill={`url(#${id}-glow)`} />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={90 + i * 34} y={60 + i * 26} width="180" height="130" rx="22" fill={surface} fillOpacity={0.55 - i * 0.1} stroke={fg} strokeOpacity="0.14" />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={182} y={140 + i * 16} width={70 - i * 12} height="6" rx="3" fill={accent} fillOpacity={0.7 - i * 0.12} />
          ))}
        </g>
      )}
      {motif === 'grid' && (
        <g>
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`v${i}`} x1={i * 40} y1="0" x2={i * 40} y2="300" stroke={fg} strokeOpacity="0.06" />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 40 + 10} x2="400" y2={i * 40 + 10} stroke={fg} strokeOpacity="0.06" />
          ))}
          <rect x="160" y="90" width="80" height="80" fill="none" stroke={accent} strokeOpacity="0.8" />
          <rect x="200" y="130" width="80" height="80" fill={accent} fillOpacity="0.12" stroke={accent} strokeOpacity="0.35" />
          <circle cx="200" cy="130" r="3" fill={accent} />
        </g>
      )}
      {motif === 'shield' && (
        <g>
          <rect width="400" height="300" fill={`url(#${id}-glow)`} opacity="0.6" />
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M200 ${50 + i * 18} L${270 - i * 16} ${80 + i * 14} V${150 - i * 4} C${270 - i * 16} ${200 - i * 10} ${236 - i * 6} ${232 - i * 12} 200 ${250 - i * 16} C${164 + i * 6} ${232 - i * 12} ${130 + i * 16} ${200 - i * 10} ${130 + i * 16} ${150 - i * 4} V${80 + i * 14} Z`}
              fill="none"
              stroke={i === 0 ? accent : fg}
              strokeOpacity={i === 0 ? 0.85 : 0.12}
            />
          ))}
        </g>
      )}
      {motif === 'orbit' && (
        <g>
          <rect width="400" height="300" fill={`url(#${id}-glow)`} />
          {[46, 78, 112].map((r, i) => (
            <ellipse key={r} cx="200" cy="150" rx={r * 1.4} ry={r * 0.6} fill="none" stroke={fg} strokeOpacity={0.16 - i * 0.03} transform={`rotate(-14 200 150)`} />
          ))}
          <circle cx="200" cy="150" r="22" fill={accent} fillOpacity="0.9" />
          <circle cx="292" cy="118" r="6" fill={fg} fillOpacity="0.8" />
          <circle cx="98" cy="196" r="4" fill={accent} />
        </g>
      )}
      {motif === 'strata' && (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const y = 60 + i * 24
            const shift = i >= 4 ? 14 : 0
            return (
              <g key={i}>
                <path d={`M0 ${y} L196 ${y + (i % 2) * 4}`} stroke={fg} strokeOpacity={0.1 + (i % 3) * 0.04} strokeWidth="10" />
                <path d={`M204 ${y + shift} L400 ${y + shift + (i % 2) * 4}`} stroke={fg} strokeOpacity={0.1 + (i % 3) * 0.04} strokeWidth="10" />
              </g>
            )
          })}
          <path d="M200 30 L194 120 L206 170 L198 280" stroke={accent} strokeWidth="2" fill="none" />
        </g>
      )}
      {motif === 'aperture' && (
        <g>
          <rect x="60" y="70" width="280" height="160" rx="6" fill={`url(#${id}-fade)`} />
          <rect x="60" y="70" width="280" height="160" rx="6" fill="none" stroke={fg} strokeOpacity="0.16" />
          <path d="M200 300 L120 230 H280 Z" fill={accent} fillOpacity="0.12" />
          <circle cx="200" cy="150" r="30" fill="none" stroke={accent} strokeOpacity="0.85" />
          <circle cx="200" cy="150" r="6" fill={accent} />
        </g>
      )}
    </svg>
  )
}
