/**
 * Slow, soft glows drifting behind the page. Decorative only.
 * - Pure CSS (transform + opacity), no JS per frame, no blur filters.
 * - Pauses entirely under prefers-reduced-motion (glows stay, static).
 * - Sits behind content; sections with their own background cover it.
 */
export function AmbientBackground() {
  return (
    <div aria-hidden="true" className="ambient pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="ambient-glow ambient-glow--a" />
      <div className="ambient-glow ambient-glow--b" />
      <div className="ambient-glow ambient-glow--c" />
      <div className="ambient-grain" />
    </div>
  )
}
