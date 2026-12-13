/**
 * Slice B (stone and fire): how the falling stone, the vent and the kiln are drawn. Nothing
 * yet: add a `PulseDraw` under each key here and `draw-traversal.ts` picks it up.
 */
import type { PulseDraw } from './draw-traversal';

export const STONE_FIRE_DRAW: { stone?: PulseDraw; vent?: PulseDraw; kiln?: PulseDraw } = {};
