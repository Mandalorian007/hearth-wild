/**
 * Slice B (Shalefall): something comes down the road behind you (`StageDef.front`, traversal
 * §3). Not built yet: the state slot and the two calls the sim makes are here so that slice
 * owns this file alone. Events go out as `{ type: 'front', what, x, y }`.
 */
import type { StageDef } from '../../content/regions';
import type { CombatState } from './types';

/** Plain data only (the whole fight is JSON). */
export interface FrontState {
  /** Where its leading edge is. */
  x: number;
  /** Seconds until it starts once triggered (-1: not triggered). */
  wait: number;
  catches: number;
}

/** Called once by `createCombat`. */
export function createFront(_stage: StageDef): FrontState | null {
  return null;
}

/** Called every sub-step after the traveller has moved, before the Hollows do. */
export function stepFront(_s: CombatState, _dt: number): void {}
