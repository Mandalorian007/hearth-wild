/**
 * The gold ring on the ground under something your hands can work, drawn the same way in a
 * glade and at the hearth: a bright ring while it waits, and while Use is held a pale track
 * with a deep gold arc that fills from the top as the work goes (a pick, lighting the
 * hearthstone, a hand lent at a build or a bench). No allocation.
 */
import type { Stage } from '../art';

const GOLD = '#ffd983';
const GOLD_DEEP = '#f2a93b';

/** Half sizes of the ring round a thing to gather, in world px (both scenes use these). */
export const GATHER_RING = { rx: 92, ry: 40 } as const;

/** `u` is the hold, 0..1: 0 draws the waiting ring. */
export function holdRing(
  ground: Stage['ground'],
  x: number,
  y: number,
  rx: number,
  ry: number,
  u: number,
): void {
  if (u > 0) {
    ground.ring(x, y, rx, ry, GOLD, 6, 0, 0, 0, 0.4);
    ground.ring(x, y, rx + 5, ry + 3, GOLD_DEEP, 11, 0, 0, 0, 1, Math.min(1, u));
  } else {
    ground.ring(x, y, rx, ry, GOLD, 6, 0, 0, 0, 0.95);
  }
}
