/**
 * The saved hearth as the flow reads it, and the kit an expedition starts with (contract C9).
 *
 * The kit comes from `rules/kit.ts` (`kitFromHearth(hearth, progress)`, economy workstream)
 * whenever that module is in the tree; it is found by file glob, so this file builds with or
 * without it. Without it the same rule is applied here over the hearth rules' own
 * `expeditionKit`: a blessing is carried only if its keeper is befriended in the story.
 */
import { createHearth, expeditionKit, type HearthState } from '../rules/hearth';
import type { ProgressState } from '../rules/progress';
import { type ExpeditionKit, KEEPER_OF_BLESSING, MAX_SLOTS } from '../rules/types';

type KitFromHearth = (hearth: HearthState, progress: ProgressState) => ExpeditionKit;

const RULES_KIT = Object.values(
  import.meta.glob('../rules/kit.ts', { eager: true }) as Record<
    string,
    { kitFromHearth?: unknown }
  >,
)[0]?.kitFromHearth;

const localKit: KitFromHearth = (hearth, progress) => {
  const kit = expeditionKit(hearth);
  return {
    maxFlame: kit.maxFlame,
    staffLevel: kit.staffLevel,
    loadout: kit.loadout
      .slice(0, MAX_SLOTS)
      .map((slot) =>
        slot && progress.befriended.includes(KEEPER_OF_BLESSING[slot.blessing])
          ? { ...slot }
          : null,
      ),
    berries: Math.max(0, Math.floor(kit.berries)),
    tonics: Math.max(0, Math.floor(kit.tonics)),
  };
};

const kitRule: KitFromHearth =
  typeof RULES_KIT === 'function' ? (RULES_KIT as KitFromHearth) : localKit;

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
  return kitRule(hearthFrom(saved), progress);
}
