/**
 * Words for things that would otherwise pass in silence. Which hit gets a word of explanation (a
 * Warden's blow takes a lot of flame at once; the first one that lands says what it was and how
 * to keep clear of the next), and what a blessing press did when it did not do the usual thing.
 */
import type { AttackId, SlotState } from '../../rules/combat';

/** Blows that cost a lot at once (a Warden's, and the charger's that teaches them). */
const NAMED_BLOWS: ReadonlySet<AttackId | 'burning'> = new Set<AttackId>([
  'wardenDash',
  'charge',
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

/**
 * The line to teach once when a blow from `source` lands, or null for an ordinary hit. Each
 * attack names itself and its own way out (a lane, a ring, a fan), so the second one is read.
 */
export function hurtLesson(source: AttackId | 'burning'): string | null {
  return NAMED_BLOWS.has(source) ? `expedition.hurt.${source}` : null;
}

/**
 * What to do about a Warden's move, said while its frost is on the ground the first time it
 * is used, and again each time until that move has been answered once. Null for anything that
 * is not a Warden's blow.
 */
export function answerLesson(attack: AttackId): string | null {
  return attack !== 'charge' && NAMED_BLOWS.has(attack) ? `expedition.answer.${attack}` : null;
}

/** An opening that was earned by answering the move (not by the Warden tiring or a Hollow going down). */
export function answersMove(cause: string): boolean {
  return cause !== 'tired' && cause !== 'companion' && cause !== 'wick';
}

/** The slice of the fight a lesson's staleness is read from. */
interface Standing {
  status: string;
  telegraphs: readonly { attack: AttackId }[];
  hollows: readonly { kind: string; broken: boolean; state: string; charger?: boolean }[];
}

function stands(s: Standing, kind: string): boolean {
  for (const h of s.hollows) {
    if (h.broken || h.state === 'still' || h.state === 'warmed' || h.state === 'kneel') continue;
    if (kind === 'charger' ? h.charger : h.kind === kind) return true;
  }
  return false;
}

/** The Hollow a lesson is about; it has nothing to say once none of them stands. */
const ABOUT: Readonly<Record<string, string>> = {
  'hint.flits': 'flit',
  'hint.spitter': 'spitter',
  'hint.wick': 'wick',
  'hint.brute': 'brute',
  'expedition.lesson.charge': 'charger',
};

/**
 * A lesson that is no longer true of what is on screen: the Hollow it names is gone, the frost
 * it points at has landed, or the fight is over. The scene takes it down at once.
 */
export function hintStale(id: string, s: Standing): boolean {
  if (id === '') return false;
  const lesson =
    id.startsWith('hint.') ||
    id.startsWith('twist.') ||
    id.startsWith('expedition.hurt.') ||
    id.startsWith('expedition.answer.') ||
    id.startsWith('expedition.lesson.');
  if (!lesson) return false;
  if (s.status !== 'active') return id !== 'hint.eat';
  if (id === 'hint.sidestep') {
    for (const tg of s.telegraphs) if (tg.attack !== 'gust') return false;
    return true;
  }
  if (id.startsWith('expedition.answer.')) {
    // An answer is about the frost on the ground: it goes when that frost has landed.
    for (const tg of s.telegraphs) if (id.endsWith(`.${tg.attack}`)) return false;
    return true;
  }
  const about = ABOUT[id];
  return about ? !stands(s, about) : false;
}

/** The share of the flame at which "your flame is low" is said: early enough to act on. */
export const LOW_FLAME = 0.4;

/** The flame is low (and not out): the page says what to do about it. */
export function flameLow(flame: number, maxFlame: number): boolean {
  return flame > 0 && flame <= maxFlame * LOW_FLAME;
}

/** "Hold to gather" is only offered when no Warden stands: a Warden fight is no time for it. */
export function gatherOffered(guard: string): boolean {
  return guard === 'absent' || guard === 'down';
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
