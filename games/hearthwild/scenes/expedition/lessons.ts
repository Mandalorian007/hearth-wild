/**
 * Words for things that would otherwise pass in silence. Which hit gets a word of explanation (a
 * Warden's blow takes a lot of flame at once; the first one that lands says what it was and how
 * to keep clear of the next), and what a blessing press did when it did not do the usual thing.
 */
import type { AttackId, SlotState } from '../../rules/combat';

/** Blows only a Warden deals, other than its dash (which has words of its own). */
const WARDEN_BLOWS: ReadonlySet<AttackId | 'burning'> = new Set<AttackId>([
  'rootPatch',
  'lash',
  'wave',
  'wardenSlam',
  'boulder',
  'flameCone',
  'ember',
  'chain',
  'bolt',
]);

/** The line to teach once when a blow from `source` lands, or null for an ordinary hit. */
export function hurtLesson(source: AttackId | 'burning'): string | null {
  if (source === 'wardenDash') return 'expedition.hurt.wardenDash';
  return WARDEN_BLOWS.has(source) ? 'expedition.hurt.wardenBlow' : null;
}

/**
 * What a blessing key press says, or null when it just casts. A slot still cooling does nothing,
 * so it always says it is not ready. A dimmed blessing still casts, one tier lower and never below
 * I: the first time, it says so and what undoes it. `dimmedTold`: that was said already this stage.
 */
export function blessingPressNote(
  slot: Readonly<SlotState> | null | undefined,
  dimmedTold: boolean,
): 'expedition.slot.cooling' | 'expedition.slot.dimmed' | null {
  if (!slot) return null;
  if (slot.cooldown > 0) return 'expedition.slot.cooling';
  if (slot.dimmed && !dimmedTold) return 'expedition.slot.dimmed';
  return null;
}
