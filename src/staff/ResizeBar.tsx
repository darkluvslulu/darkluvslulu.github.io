import { useRef, useState } from 'react'
import { CALL_SMALLEST, callBelow, callHeight, saveVoice, useVoice } from './voice'

const callAbove = (bar: Element) => bar.previousElementSibling as HTMLElement

/** The edge under a call, placed right after it. Drag it, or use the arrow keys; a double click goes back to the normal size. */
export function ResizeBar() {
  const { callSize } = useVoice()
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ y: number; height: number; size: number }>(undefined)

  const fit = (px: number) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const most = Math.max(CALL_SMALLEST * rem, window.innerHeight - callBelow() * rem)
    return (Math.min(most, Math.max(CALL_SMALLEST * rem, px)) / window.innerHeight) * 100
  }
  const finish = () => {
    if (!drag.current) return
    const { size } = drag.current
    drag.current = undefined
    setDragging(false)
    if (size) saveVoice({ callSize: size })
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize the call"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(callSize || 55)}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      className="group relative z-20 -my-2 flex h-4 shrink-0 cursor-row-resize touch-none items-center justify-center outline-none select-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { y: e.clientY, height: callAbove(e.currentTarget).offsetHeight, size: 0 }
        setDragging(true)
      }}
      onPointerMove={(e) => {
        const from = drag.current
        if (!from || (!from.size && Math.abs(e.clientY - from.y) < 3)) return
        from.size = fit(from.height + e.clientY - from.y)
        // Straight to the element, so that dragging doesn't redraw the whole call.
        callAbove(e.currentTarget).style.height = callHeight(from.size)
      }}
      onPointerUp={finish}
      onLostPointerCapture={finish}
      onDoubleClick={() => saveVoice({ callSize: 0 })}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowDown' ? 32 : e.key === 'ArrowUp' ? -32 : 0
        if (!step) return
        e.preventDefault()
        saveVoice({ callSize: fit(callAbove(e.currentTarget).offsetHeight + step) })
      }}
    >
      <span aria-hidden="true" className={`h-1 rounded-full transition-[background-color,width] ${dragging ? 'w-16 bg-accent' : 'w-10 bg-edge group-hover:w-16 group-hover:bg-accent group-focus-visible:w-16 group-focus-visible:bg-accent'}`} />
    </div>
  )
}
