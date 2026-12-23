import { useEffect } from 'react'
import { useRose } from './useRose'

/** One person's own rose: a closed bud that opens (0 to 1) as the team says yes. */
export default function BudView({ hue, open, lit }: { hue: number; open: number; lit: boolean }) {
  const { box, rose, failed } = useRose()
  useEffect(() => {
    rose.current?.setOpen(open)
    rose.current?.setPeople(Array.from({ length: 28 }, (_, i) => ({ id: `petal-${i}`, hue: (hue + (i % 5) * 7) % 360, here: lit })))
  }, [rose, hue, open, lit])
  return failed ? null : <div ref={box} aria-hidden="true" className="relative size-full" />
}
