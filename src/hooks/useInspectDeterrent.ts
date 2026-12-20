import { useEffect } from 'react'

/**
 * Casual deterrent only: disables the page context menu and the common
 * DevTools / View Source shortcuts. It cannot stop anyone determined (browser
 * menus, a pre-opened DevTools, disabling JS, or fetching the page all work),
 * and everything this site ships is public anyway — never rely on it for security.
 *
 * Editable fields keep their context menu so copy, paste and spell-check work.
 */

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select, [contenteditable="true"]') !== null)

// KeyboardEvent.code is layout-independent and unaffected by Option on macOS
// (Option+I produces "ˆ" as e.key, but e.code is still "KeyI").
const DEVTOOLS_KEYS = new Set(['KeyI', 'KeyJ', 'KeyC'])

function isBlockedShortcut(e: KeyboardEvent): boolean {
  if (e.key === 'F12') return true
  // Windows / Linux: Ctrl+Shift+I/J/C, Ctrl+U
  if (e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.shiftKey && DEVTOOLS_KEYS.has(e.code)) return true
    if (!e.shiftKey && e.code === 'KeyU') return true
  }
  // macOS: Cmd+Option+I/J/C/U
  if (e.metaKey && e.altKey && !e.ctrlKey && (DEVTOOLS_KEYS.has(e.code) || e.code === 'KeyU')) return true
  return false
}

export function useInspectDeterrent() {
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (!isEditable(e.target)) e.preventDefault()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (isBlockedShortcut(e)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('contextmenu', onContextMenu)
    // Capture phase so it runs before any other handler.
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      document.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [])
}
