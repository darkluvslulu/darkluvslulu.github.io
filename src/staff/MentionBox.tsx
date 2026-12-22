export function MentionBox({ names, active, onPick }: { names: string[]; active: number; onPick: (name: string) => void }) {
  return (
    <ul id="mention-list" role="listbox" aria-label="People to mention" className="absolute bottom-full left-12 z-10 mb-2 w-64 max-w-[70vw] rounded-xl border border-line bg-surface p-1 shadow-card">
      {names.map((n, i) => (
        // Pressing must not take focus away from the message box.
        <li key={n} id={`mention-${i}`} role="option" aria-selected={i === active} onPointerDown={(e) => { e.preventDefault(); onPick(n) }} className={`flex min-h-10 cursor-pointer items-center truncate rounded-lg px-3 text-sm ${i === active ? 'bg-line' : 'hover:bg-line/60'}`}>@{n}</li>
      ))}
    </ul>
  )
}
