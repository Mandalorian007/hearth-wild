/**
 * Making a friend (game-design §4, pitch ch. 3): reading the creature. One temperament per
 * keeper, applied in `rules/befriend.ts`. Times in seconds, distances in world px, trust 0..1.
 *
 * The creature turns between two looks. Curious: it faces you, and a berry offered now is taken
 * gladly. Wary: it looks away, and the thing to do is stand still (which itself earns a little
 * trust). Move on it or push a second berry at it while it is wary and it startles. Before each
 * turn there is a tell, `tell` seconds long.
 */
import type { KeeperId } from '../rules/types';

/**
 * What is particular to one creature, past its numbers:
 * - `plain`: nothing. The first friend teaches the reading.
 * - `close`: a short reach. It wants you right beside it.
 * - `steady`: every look lasts exactly as long as the last one. You can count it.
 * - `setDown`: it will not eat from the hand. Set the berry down and step back out of the ring.
 * - `slow`: long wary looks, and standing through them is most of the work.
 * - `drawn`: it comes to a lantern held still, and goes back when you move.
 */
export type Quirk = 'plain' | 'close' | 'steady' | 'setDown' | 'slow' | 'drawn';

export interface Temperament {
  quirk: Quirk;
  /** How long a curious look lasts: inclusive range. */
  curious: readonly [number, number];
  /** How long a wary look lasts. */
  wary: readonly [number, number];
  /** The tell: this long before a look ends, it shows. */
  tell: number;
  /** How long it stays startled. */
  settle: number;
  /** Seconds of walking it bears in one wary look before it startles. */
  nerve: number;
  /** You must stand this close (to where it is now) to offer. The gold ring on the ground. */
  reach: number;
  /** Trust for a berry offered while it is curious. */
  good: number;
  /** Extra trust for each well-timed offer before this one, in a row (berries only). */
  streak: number;
  /** Trust for a berry pushed at it while it is wary. */
  grudging: number;
  /** Trust per second for standing still while it is wary: a little, never the main way. */
  patience: number;
  /** Trust lost when it startles. */
  slip: number;
  /** `drawn` only: how fast it comes toward a still lantern, px per second. */
  come: number;
}

export const BEFRIEND_RULES = {
  /** Where the traveller starts, how near they can stand, how fast they walk. */
  startGap: 690,
  minGap: 150,
  walk: 300,
  /** Every meadow opens on a short wary look, so the first thing learned is to wait. */
  firstWary: 2.2,
  /** How long it chews a berry it was glad of. Then it looks away and thinks it over. */
  chew: 1.5,
  /** Well-timed berries in a row that still add to the next one. */
  streakCap: 3,
  /**
   * An open hand (no berries left) is worth this much of a first berry, and does not grow with
   * the streak: a well-timed berry is worth about three open hands, more in a row. Berries are
   * the quick way (about 30 s); the hand is the slow one that never runs out (about 85-90 s,
   * just ahead of the creature getting used to you at 100 s).
   */
  openHand: 0.34,
  /**
   * Grace at both edges of the curious look, in the traveller's favour: an offer this long
   * before it turns to look, or this long after it has turned away, still lands.
   */
  grace: 0.15,
  /** An open hand pushed at it while it is wary is worth this much trust. */
  grudgingHand: 0.01,
  /** Offering while it is startled: trust lost, and it stays startled at least this long. */
  shy: 0.03,
  shyHold: 0.9,
  /** The wary look after a startle is this much of a usual one. */
  afterStartle: 0.6,
  /** `setDown`: a berry set down keeps the curious look open at least this long. */
  laidWindow: 2.6,
  /** `setDown`: step this far outside the ring and it comes for the berry. */
  stepOut: 30,
  /** `drawn`: it stops this far from the traveller, goes back this fast when they move. */
  comeTo: 200,
  comeBack: 260,
  /** It gets used to you whatever you do: trust is at least this line, from 0 to full. */
  usedFrom: 20,
  usedFull: 100,
  /** The rings on the ground are this much flatter than round; gaps are measured to match. */
  squash: 0.5,
} as const;

export const BEFRIEND: Record<KeeperId, Temperament> = {
  /** The gentlest: wide curious looks, long tells, forgiving of a step too many. */
  twigjack: {
    quirk: 'plain',
    curious: [4.5, 6],
    wary: [4, 5],
    tell: 1,
    settle: 1.6,
    nerve: 0.9,
    reach: 260,
    good: 0.16,
    streak: 0.03,
    grudging: 0.04,
    patience: 0.005,
    slip: 0.05,
    come: 0,
  },
  /** Half asleep and unhurried. It wants you right beside it before it will eat. */
  tumblemoss: {
    quirk: 'close',
    curious: [4.6, 5.8],
    wary: [4.6, 5.8],
    tell: 1.1,
    settle: 2.2,
    nerve: 1.2,
    reach: 200,
    good: 0.17,
    streak: 0.035,
    grudging: 0.05,
    patience: 0.0045,
    slip: 0.05,
    come: 0,
  },
  /** Tilts its head on the same beat, every time. Keeping the beat pays more each time. */
  pailican: {
    quirk: 'steady',
    curious: [2.6, 2.6],
    wary: [3.8, 3.8],
    tell: 0.7,
    settle: 1.6,
    nerve: 0.6,
    reach: 260,
    good: 0.14,
    streak: 0.045,
    grudging: 0.03,
    patience: 0.005,
    slip: 0.06,
    come: 0,
  },
  /** Minds its pebbles. Will not eat from the hand: set the berry down and step back. */
  grubble: {
    quirk: 'setDown',
    curious: [3.2, 4.2],
    wary: [3.6, 4.8],
    tell: 0.8,
    settle: 1.8,
    nerve: 0.5,
    reach: 260,
    good: 0.17,
    streak: 0.03,
    grudging: 0.04,
    patience: 0.0045,
    slip: 0.06,
    come: 0,
  },
  /** In no hurry at all: long wary looks, and standing through them is most of the work. */
  kilnback: {
    quirk: 'slow',
    curious: [2.8, 3.4],
    wary: [6, 7.4],
    tell: 0.9,
    settle: 2.4,
    nerve: 0.4,
    reach: 260,
    good: 0.17,
    streak: 0.035,
    grudging: 0.03,
    patience: 0.0065,
    slip: 0.06,
    come: 0,
  },
  /** Drawn to a lantern held still. Quick looks, short tells, gone at a footstep. */
  glimmoth: {
    quirk: 'drawn',
    curious: [1.7, 2.2],
    wary: [2.6, 3.4],
    tell: 0.5,
    settle: 1.2,
    nerve: 0.3,
    reach: 260,
    good: 0.13,
    streak: 0.035,
    grudging: 0.03,
    patience: 0.005,
    slip: 0.06,
    come: 90,
  },
};
