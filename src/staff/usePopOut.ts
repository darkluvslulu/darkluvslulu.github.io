import { useEffect, useState } from 'react'
import { currentTheme, paintTheme } from './looks'

interface PictureApi { requestWindow: (size: { width: number; height: number }) => Promise<Window> }
const api = () => (window as unknown as { documentPictureInPicture?: PictureApi }).documentPictureInPicture

/** A small window that stays on top of other apps. Chrome, Edge and similar browsers on computers only. */
export function usePopOut() {
  const [popped, setPopped] = useState<Window>()
  useEffect(() => () => popped?.close(), [popped])
  const open = async () => {
    const next = await api()?.requestWindow({ width: 460, height: 380 }).catch(() => undefined)
    if (!next) return
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) next.document.head.append(sheet.cloneNode(true))
    next.document.title = 'ROZE call'
    next.document.documentElement.lang = 'en'
    paintTheme(currentTheme(), next.document)
    next.document.body.className = 'flex h-dvh flex-col bg-bg text-fg'
    next.addEventListener('pagehide', () => setPopped(undefined))
    setPopped(next)
  }
  return { popped, open, close: () => popped?.close(), possible: api() !== undefined }
}
