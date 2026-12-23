/**
 * The first page a visitor lands on is prerendered HTML and must be fully
 * visible on frame 1, so entrance animations are skipped for it (on the server
 * and during hydration alike, which keeps the markup identical). Once the
 * visitor moves on to another page, entrances animate as normal.
 */
let painted = false

export const isFirstPaint = () => !painted
export const markPainted = () => {
  painted = true
}
