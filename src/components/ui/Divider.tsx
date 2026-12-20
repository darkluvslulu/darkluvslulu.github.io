/**
 * Section divider: a hairline that fades in from both ends to a soft lavender
 * centre, with a small glowing point in the middle. Decorative only.
 */
export function Divider() {
  return (
    <div aria-hidden="true" className="container-page">
      <div className="relative h-px">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(201,182,242,0.08)_20%,rgba(201,182,242,0.4)_50%,rgba(201,182,242,0.08)_80%,transparent)]" />
        <div className="absolute top-1/2 left-1/2 h-px w-48 -translate-1/2 bg-[radial-gradient(closest-side,rgba(192,132,252,0.9),transparent)] blur-[2px]" />
        <div className="absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full bg-[#e4dcfa] shadow-[0_0_10px_2px_rgba(192,132,252,0.6)]" />
      </div>
    </div>
  )
}
