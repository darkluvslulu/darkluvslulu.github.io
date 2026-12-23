import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const linkButton = 'min-h-11 text-sm text-accent hover:text-fg disabled:opacity-50 md:min-h-8'
export const quietButton = 'min-h-11 text-sm text-fg-muted hover:text-fg disabled:opacity-50 md:min-h-8'
export const selectClass = 'min-h-11 w-full rounded-control border border-edge bg-bg px-3 text-sm focus:border-accent focus-visible:outline-none'

export const ErrorNote = ({ children, className = '' }: { children: ReactNode; className?: string }) =>
  children ? <p role="alert" className={`text-sm text-[#f0a3ab] ${className}`}>{children}</p> : null

/** A page of the portal: one scrolling column with room to breathe. */
export function Pane({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className="min-h-0 flex-1 overflow-y-auto"><div className={`mx-auto px-4 py-6 md:px-8 md:py-10 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>{children}</div></div>
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    box.current?.showModal()
    // Removed while still open, a dialog wouldn't hand the focus back by itself.
    return () => { if (opener instanceof HTMLElement) opener.focus() }
  }, [])
  return (
    <dialog
      ref={box}
      aria-label={title}
      onClose={onClose}
      // A press on the dimmed page around it lands on the dialog itself.
      onPointerDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}
      className="staff-dialog m-auto max-h-[92dvh] w-[min(28rem,94vw)] overflow-y-auto rounded-card border border-edge bg-bg-2 p-0 text-fg backdrop:bg-black/75"
    >
      <div className="p-5 md:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="min-w-0 truncate text-lg">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => box.current?.close()} className="-mr-2 grid size-11 shrink-0 place-items-center text-fg-muted hover:text-fg"><X aria-hidden="true" className="size-4" strokeWidth={1.75} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
