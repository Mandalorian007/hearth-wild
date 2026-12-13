/**
 * Making a friend (game-design §4, pitch ch. 3): one personality rhythm per keeper.
 * Applied in `rules/befriend.ts`. Times in seconds; trust runs 0..1.
 */
import type { KeeperId } from '../rules/types';

export interface BefriendPersonality {
  /** Trust gained per second while you hold and the creature is calm. */
  rate: number;
  /** Seconds of calm holding between startles: inclusive range. */
  startle: readonly [number, number];
  /** How long it takes to settle once you have let go. */
  settle: number;
  /** After a startle, this chance of a second one right behind it. */
  twice: number;
  /** Extra rate per second of unbroken holding (drawn in by the lantern), and its cap. */
  drawn: number;
  drawnCap: number;
}

export const BEFRIEND_RULES = {
  /** How long you have to let go once it startles before the ring springs open. */
  grace: 0.9,
  /** The ring springs open by this much if you hold through a startle. */
  spring: 1 / 3,
  /** While startled and still held, it springs again this often. */
  springAgain: 1.3,
  /** Trust lost per second when you are not holding and it is calm. */
  drift: 0.012,
  /** Seconds of calm holding before the first startle can happen at all. */
  firstCalm: 1.5,
  /** Creature distance from the traveller, px: at no trust and at full trust. */
  far: 330,
  near: 70,
  /** How far it hops back when it startles. */
  hop: 60,
  /** You must stand this close to offer. */
  offerRange: 420,
} as const;

export const BEFRIEND: Record<KeeperId, BefriendPersonality> = {
  /** Skittish and quick: comes close, backs off, comes close again. */
  twigjack: { rate: 0.047, startle: [2.2, 4.2], settle: 1.1, twice: 0, drawn: 0, drawnCap: 0 },
  /** Sleepy and trusting: seldom startles, takes a long breath to settle. */
  tumblemoss: { rate: 0.041, startle: [4.5, 7], settle: 2.2, twice: 0, drawn: 0, drawnCap: 0 },
  /** Curious and regular: you can almost count it. */
  pailican: { rate: 0.044, startle: [3.6, 4.2], settle: 1.5, twice: 0, drawn: 0, drawnCap: 0 },
  /** Wary of its pebbles: often startles twice in a row. */
  grubble: { rate: 0.045, startle: [3.5, 6], settle: 1.3, twice: 0.5, drawn: 0, drawnCap: 0 },
  /** Slow and stubborn: long calm stretches, but the ring closes slowly. */
  kilnback: { rate: 0.031, startle: [7, 11], settle: 2.6, twice: 0, drawn: 0, drawnCap: 0 },
  /** Drawn to the lantern: the longer it sits still, the faster it comes; flighty. */
  glimmoth: {
    rate: 0.012,
    startle: [2.6, 4.6],
    settle: 1.0,
    twice: 0,
    drawn: 0.018,
    drawnCap: 0.05,
  },
};
