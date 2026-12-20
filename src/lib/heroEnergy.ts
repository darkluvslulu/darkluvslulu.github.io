/**
 * How "awake" the hero background is: 0 at rest, ~0.5 while the prompt bar is
 * focused, 1 while the assistant is thinking or streaming. Written by the
 * prompt bar, read every frame by the gravity shader (which eases towards it).
 * A plain mutable object, so updating it never re-renders React.
 */
export const heroEnergy = { target: 0 }
