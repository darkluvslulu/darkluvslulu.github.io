import type { VentureProgress, VentureTheme } from '../../types/venture'
import { Reveal } from '../ui/Reveal'

/** What is finished, what is waiting for review and what comes next, in the venture's own palette. */
export function VentureProgressSection({ progress, theme: t }: { progress: VentureProgress; theme: VentureTheme }) {
  const stages = [
    { title: 'Built', note: 'In the main version now.', items: progress.built, fill: t.accent },
    { title: 'In review', note: 'Written, but not merged yet.', items: progress.inReview ?? [], fill: `${t.accent}66` },
    { title: 'Next', note: 'Planned. No dates promised.', items: progress.next, fill: 'transparent' },
  ].filter((s) => s.items.length > 0)

  return (
    <section className="container-page border-t py-20 md:py-28" style={{ borderColor: `${t.fg}14` }} aria-labelledby="progress-title">
      <Reveal>
        <h2 id="progress-title" className="text-title" style={{ color: t.fg }}>Where it stands</h2>
        <p className="mt-4 max-w-xl" style={{ color: t.muted }}>Checked against the public repository on {progress.checked}.</p>
      </Reveal>
      <div className="mt-12 space-y-12 md:space-y-16">
        {stages.map((s) => (
          <Reveal key={s.title} className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-4">
              <h3 className="flex items-center gap-3 text-lg font-medium" style={{ color: t.fg }}>
                <span aria-hidden="true" className="size-2.5 rounded-full border" style={{ background: s.fill, borderColor: t.accent }} />
                {s.title}
              </h3>
              <p className="mt-2 text-sm" style={{ color: t.muted }}>{s.note}</p>
            </div>
            <ul className="space-y-4 md:col-span-8">
              {s.items.map((item) => <li key={item} className="text-lg" style={{ color: t.fg }}>{item}</li>)}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
