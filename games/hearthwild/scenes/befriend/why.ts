/**
 * The line beside the trust bar, kept true. Two rules, both pure:
 *
 * - `stillTrue`: a line that was said stays only while what it is about is still so. "It was
 *   not looking" goes the moment it looks; "Too far away" goes when the traveller is in reach.
 *   A timer may take a line down sooner; nothing keeps one up past its cause.
 * - `standing`: with nothing just said, what standing here is doing. It never carries a number,
 *   and it says trust is growing only while it is.
 */
import type { BefriendMood } from '../../rules/befriend';

/** What a said line is checked against, read from the state each step. */
export interface WhyFacts {
  mood: BefriendMood;
  done: boolean;
  /** Curious looks begun. */
  looks: number;
  /** The traveller is in reach. */
  near: boolean;
  /** A berry (or a hand) is set down. */
  laid: boolean;
}

const P = 'befriend.why.';

/** Whether the line `id`, said earlier, is still true of the meadow now. */
export function stillTrue(id: string, f: WhyFacts): boolean {
  if (f.done) return false;
  switch (id.startsWith(P) ? id.slice(P.length) : id) {
    // It has not looked yet.
    case 'early':
      return f.looks === 0 && f.mood === 'wary';
    // It was looking away when the hand went out.
    case 'notYet':
    case 'kept':
    case 'keptHand':
    case 'taught':
    case 'taughtHand':
    case 'snatched':
    case 'snatchedFlat':
    case 'snatchedHand':
      return f.mood === 'wary';
    // It is startled.
    case 'taughtStartled':
    case 'taughtStartledHand':
    case 'shied':
      return f.mood === 'startled';
    // It startled: true until it has looked at the traveller again.
    case 'rushed':
    case 'pushed':
    case 'noLoss':
      return f.mood === 'startled' || f.mood === 'wary';
    case 'tooFar':
      return !f.near;
    case 'busy':
      return f.mood === 'glad';
    case 'busyLaid':
    case 'laid':
      return f.laid;
    // It took something gladly: true while it chews and thinks it over.
    case 'glad':
    case 'streak':
    case 'hand':
      return f.mood === 'glad' || f.mood === 'wary';
    default:
      return true;
  }
}

/** What the standing line is read from. */
export interface StandingFacts {
  mood: BefriendMood;
  done: boolean;
  moving: boolean;
  /** A press this look was not taken: standing still earns nothing until the look ends. */
  hushed: boolean;
  /** Trust sits on the line that rises by itself (it is getting used to the traveller). */
  onFloor: boolean;
  /** The pack is empty and nothing has been taken gladly yet, early in the meadow. */
  emptyHanded: boolean;
}

/** The line to show when nothing was just said ('' for none). Never one with a number. */
export function standing(f: StandingFacts): string {
  if (f.done) return '';
  // Said first and plainly: there are no berries, and a hand will do.
  if (f.emptyHanded && f.mood !== 'startled') return `${P}noBerries`;
  if (f.mood === 'wary') {
    if (f.moving) return `${P}steps`;
    if (!f.hushed) return `${P}patience`;
    return f.onFloor ? `${P}usedTo` : `${P}hushed`;
  }
  return f.onFloor ? `${P}usedTo` : '';
}

/**
 * The whole percents a line may print: what the bar itself moved by this step. Zero means the
 * bar did not move, and the line must not print a number.
 */
export function shownDelta(before: number, after: number): number {
  return Math.abs(Math.round(after) - Math.round(before));
}
