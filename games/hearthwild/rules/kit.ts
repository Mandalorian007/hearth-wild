/**
 * The expedition kit: what the traveller carries out of the hearth and into the blight.
 * This is the one place the hearth's state becomes combat's input; scenes call
 * `kitFromHearth` when the traveller takes the road, after `setLoadout` and `fillPack`.
 * Pure: reads both states, changes neither, returns a fresh kit.
 */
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
 * - Food is what `fillPack` put in the pack.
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
