/**
 * The saved hearth as the flow reads it, and the kit an expedition starts with (contract C9).
 * The kit rule itself is `rules/kit.ts` (`kitFromHearth`).
 */
import { createHearth, type HearthState } from '../rules/hearth';
import { kitFromHearth } from '../rules/kit';
import type { ProgressState } from '../rules/progress';
import type { ExpeditionKit } from '../rules/types';

/** Seed for a hearth nobody has visited yet (the hearth scene makes its own on first visit). */
export const NEW_HEARTH_SEED = 1;

/** Loose on purpose: enough to tell a hearth state from anything else that was saved here. */
export function isHearthState(v: unknown): v is HearthState {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Partial<HearthState>;
  return (
    s.version === 1 &&
    typeof s.day === 'number' &&
    typeof s.stock === 'object' &&
    s.stock !== null &&
    Array.isArray(s.keepers) &&
    Array.isArray(s.buildings) &&
    Array.isArray(s.loadout) &&
    typeof s.pack === 'object' &&
    s.pack !== null &&
    typeof s.gear === 'object' &&
    s.gear !== null
  );
}

/** The saved hearth, or a new one when nothing (or nothing usable) is saved. Never the save's own object. */
export function hearthFrom(saved: unknown, seed: number = NEW_HEARTH_SEED): HearthState {
  return isHearthState(saved) ? structuredClone(saved) : createHearth(seed);
}

/** What the traveller sets out with, from the saved hearth (null = a new hearth). */
export function kitFromSave(saved: unknown, progress: ProgressState): ExpeditionKit {
  return kitFromHearth(hearthFrom(saved), progress);
}
