import { useState } from 'react'
import { greeting } from './text'

const KEY = 'roze-welcomed'

/** The rose, once per visit. It never gets in the way of a click. */
export function Welcome({ name }: { name: string }) {
  const [show, setShow] = useState(() => {
    try { return sessionStorage.getItem(KEY) === null } catch { return false }
  })
  if (!show) return null
  const done = () => { try { sessionStorage.setItem(KEY, '1') } catch { /* shown again next time */ } setShow(false) }
  return (
    <div aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) done() }} className="welcome pointer-events-none fixed inset-0 z-40 grid place-items-center bg-bg">
      <div className="text-center">
        <img src={`${import.meta.env.BASE_URL}brand/rose.webp`} alt="" className="welcome-rose mx-auto h-[min(44dvh,24rem)] w-auto" />
        <p className="welcome-words mt-8 px-6 font-display text-3xl md:text-4xl">{greeting()}, {name}.</p>
      </div>
    </div>
  )
}
