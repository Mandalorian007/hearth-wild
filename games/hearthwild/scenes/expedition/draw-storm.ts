/**
 * Slice C (storm and the hall): how a bolt is drawn. Nothing yet: add a `PulseDraw` under
 * `bolt` here and `draw-traversal.ts` picks it up.
 */
import type { PulseDraw } from './draw-traversal';

export const STORM_DRAW: { bolt?: PulseDraw } = {};
