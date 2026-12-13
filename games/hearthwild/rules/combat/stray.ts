/**
 * Slice C (Stormfield): a frightened small creature that follows the light home
 * (`StageDef.stray`, traversal §3). Not built yet: the state slot and the two calls the sim
 * makes are here so that slice owns this file alone. Events go out as
 * `{ type: 'stray', what, x, y }`.
 */
import type { StageDef } from '../../content/regions';
import type { CombatState } from './types';

/** Plain data only (the whole fight is JSON). */
export interface StrayState {
  x: number;
  y: number;
  /** 0 hiding, 1 following, 2 home. */
  mood: number;
}

/** Called once by `createCombat`. */
export function createStray(_stage: StageDef): StrayState | null {
  return null;
}

/** Called every sub-step after the traveller has moved, before the Hollows do. */
export function stepStray(_s: CombatState, _dt: number): void {}
