/**
 * The expedition kit: what the traveller carries out of the hearth and into the blight.
 * This is the one place the hearth's state becomes combat's input; scenes call
 * `kitFromHearth` when the traveller takes the road, after `setLoadout` and `packForRoad`.
 * Pure: reads both states, changes neither, returns a fresh kit.
 */
import { roadPack } from './hearth/actions';
import { expeditionKit } from './hearth/selectors';
import type { HearthState } from './hearth/types';
import type { ProgressState } from './progress';
import { type ExpeditionKit, KEEPER_OF_BLESSING, MAX_SLOTS } from './types';

/**
 * The kit for the next expedition.
 *
 * - Flame is the base lantern plus the cloak; the staff is the staff step made at the hearth.
 * - One entry per open slot, in slot order; an open slot nothing was chosen for is `null`.
 *   A blessing arrives at its keeper's tier, one lower and `dimmed` while that keeper is
 *   hungry or unrested (unless a mending bench mended it at dawn).
 * - A blessing is carried only if its keeper is both at the hearth and befriended in the
 *   story, so a hearth save and a progress save that disagree can never arm the traveller
 *   with a blessing the story has not given yet.
 * - Food is what the road sign put in the pack (`packForRoad`).
 */
export function kitFromHearth(hearth: HearthState, progress: ProgressState): ExpeditionKit {
  const kit = expeditionKit(hearth);
  const loadout = kit.loadout.slice(0, MAX_SLOTS).map((slot) => {
    if (!slot) return null;
    return progress.befriended.includes(KEEPER_OF_BLESSING[slot.blessing]) ? { ...slot } : null;
  });
  return {
    maxFlame: kit.maxFlame,
    staffLevel: kit.staffLevel,
    loadout,
    berries: Math.max(0, Math.floor(kit.berries)),
    tonics: Math.max(0, Math.floor(kit.tonics)),
  };
}

/**
 * The kit as it is at home, where the pack is empty: the same kit, with the food the road sign
 * would pack right now (`roadPack`). At home a bite comes from the store by that one rule, and
 * a practice bite uses none of it (rules/hearth/practice.ts gives it back).
 */
export function kitAtHome(hearth: HearthState, progress: ProgressState): ExpeditionKit {
  const kit = kitFromHearth(hearth, progress);
  const food = roadPack(hearth);
  kit.berries = food.berries;
  kit.tonics = food.tonics;
  return kit;
}
