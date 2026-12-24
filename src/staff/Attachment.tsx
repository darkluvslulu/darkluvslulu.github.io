import { useEffect, useRef, useState } from 'react'
import { linkTo } from './media'
import { VoiceMessage } from './VoiceMessage'

interface Props {
  path: string
  type: string
  width: number
  height: number
  /** Voice messages only. */
  wave?: string | undefined
  author: string
}

/** A picture, video or voice message. Its space is reserved up front, so the chat never jumps. */
export function Attachment({ path, type, width, height, wave, author }: Props) {
  // undefined while loading, null when it can't be shown.
  const [url, setUrl] = useState<string | null>()
  const retried = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let live = true
    void linkTo(path).then((next) => { if (live) setUrl(next) })
    return () => { live = false }
  }, [path])

  // Links expire after an hour, so a failure gets one retry with a new one.
  const onError = () => {
    if (retried.current) return setUrl(null)
    retried.current = true
    void linkTo(path, true).then(setUrl)
  }

  if (type.startsWith('audio/')) return <VoiceMessage url={url} seconds={width} wave={wave} author={author} onError={onError} />
  const isVideo = type.startsWith('video/')
  const scale = Math.min(1, 384 / width, 352 / height)
  const box = { aspectRatio: `${width} / ${height}`, width: `min(100%, ${Math.max(120, Math.round(width * scale))}px)` }
  const frame = 'mt-1 mb-1 block overflow-hidden rounded-xl border border-line bg-surface'

  if (url === null) {
    return <p className="my-1 text-sm text-fg-muted">This {isVideo ? 'video can’t be played in this browser' : 'picture can’t be shown'}, or it has been deleted.</p>
  }
  if (!url) return <div aria-hidden="true" className={frame} style={box} />
  if (isVideo) {
    return <video controls playsInline preload="metadata" src={url} onError={onError} aria-label={`Video from ${author}`} className={`${frame} object-contain`} style={box} />
  }
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label={`Picture from ${author}, view larger`} className={`${frame} cursor-zoom-in`} style={box}>
        <img src={url} alt="" loading="lazy" decoding="async" onError={onError} className="size-full object-contain" />
      </button>
      {/* The browser handles Escape, focus and the backdrop; its picture loads only once opened. */}
      <dialog
        ref={dialog}
        aria-label={`Picture from ${author}`}
        onClick={() => dialog.current?.close()}
        className="m-auto max-h-none max-w-none cursor-zoom-out bg-transparent p-0 backdrop:bg-black/85"
      >
        <img src={url} alt={`Shared by ${author}`} loading="lazy" className="max-h-[92dvh] max-w-[94vw] object-contain" />
        <button type="button" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:right-4 focus:rounded-pill focus:bg-fg focus:px-4 focus:py-2 focus:text-sm focus:text-bg">Close</button>
      </dialog>
    </>
  )
}
