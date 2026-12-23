import { Fragment, type ReactNode } from 'react'
import { mentionPattern } from './text'

/** Text with links, **bold**, `code`, ```blocks``` and @mentions. React escapes everything else. */
export function MessageBody({ text, names, me }: { text: string; names: string[]; me: string }) {
  const pattern = mentionPattern(names)
  const plain = (part: string) => part.split(pattern).map((p, i) => {
    if (i % 2 === 0) return p
    const forMe = [`@${me}`.toLowerCase(), '@everyone'].includes(p.toLowerCase())
    return <span key={i} className={`rounded px-1 font-medium ${forMe ? 'bg-accent/30 text-fg' : 'bg-accent/10 text-accent'}`}>{p}</span>
  })
  const inline = (part: string): ReactNode[] => part.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g).map((p, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{plain(p)}</Fragment>
    if (p.startsWith('`')) return <code key={i} className="rounded bg-surface px-1.5 py-0.5 text-[0.85em]">{p.slice(1, -1)}</code>
    if (p.startsWith('**')) return <strong key={i} className="font-semibold">{plain(p.slice(2, -2))}</strong>
    return <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2 hover:text-fg">{p}</a>
  })
  return text.split(/```(?:[\w+-]*\n)?([\s\S]+?)```/g).map((p, i) => i % 2 === 0
    ? <Fragment key={i}>{inline(p)}</Fragment>
    : <code key={i} className="my-1.5 block overflow-x-auto rounded-xl border border-line bg-deep p-3 font-mono text-[0.8125rem] leading-relaxed whitespace-pre">{p.replace(/\n$/, '')}</code>)
}
