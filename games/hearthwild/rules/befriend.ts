/**
 * Making a friend (game-design §4): the ring of trust. Pure and deterministic.
 *
 * Hold to offer a berry: the ring closes while you hold and the creature is calm. Every few
 * seconds it startles; keep holding through that and the ring springs open by a third. Let
 * go, give it a breath to settle, then hold again. It cannot be failed for good: a ring
 * sprung fully open just starts over with another berry.
 */
import { BEFRIEND, BEFRIEND_RULES } from '../content/befriend';
import { chance, createRng, range } from './rng';
import type { KeeperId, Rng } from './types';

export type BefriendEvent =
  /** A berry is offered (one per attempt). */
  | { type: 'attemptStart'; attempt: number }
  | { type: 'startle' }
  /** Held through a startle: the ring sprang open by a third. */
  | { type: 'sprung'; trust: number }
  | { type: 'settled' }
  /** The ring sprang fully open: the next hold is a new attempt. */
  | { type: 'restart' }
  | { type: 'done' };

export interface BefriendState {
  keeper: KeeperId;
  rng: Rng;
  /** How far the ring has closed, 0..1. */
  trust: number;
  /** Calm: the ring is gold and closes while held. Startled: pale; let go. */
  mood: 'calm' | 'startled';
  /** True while a berry is on offer (an attempt is under way). */
  offering: boolean;
  holding: boolean;
  /** Seconds of unbroken calm holding. */
  held: number;
  /** Seconds of calm holding until the next startle. */
  startleIn: number;
  /** While startled and held: seconds until the ring springs. */
  springIn: number;
  /** While startled and let go: 0..1 toward settling. */
  settle: number;
  /** How far the creature stands from the traveller, px. */
  distance: number;
  attempts: number;
  berriesSpent: number;
  done: boolean;
  /** Seconds since the meadow began. */
  elapsed: number;
  /** Events of the last step (the array is reused). */
  events: BefriendEvent[];
}

export function createBefriend(keeper: KeeperId, seed: number): BefriendState {
  const rng = createRng(seed);
  const p = BEFRIEND[keeper];
  return {
    keeper,
    rng,
    trust: 0,
    mood: 'calm',
    offering: false,
    holding: false,
    held: 0,
    startleIn: Math.max(BEFRIEND_RULES.firstCalm, range(rng, p.startle[0], p.startle[1])),
    springIn: 0,
    settle: 0,
    distance: BEFRIEND_RULES.far,
    attempts: 0,
    berriesSpent: 0,
    done: false,
    elapsed: 0,
    events: [],
  };
}

/** Advance by `dt` seconds with the offer key held or not. Returns this step's events. */
export function stepBefriend(s: BefriendState, holding: boolean, dt: number): BefriendEvent[] {
  s.events.length = 0;
  if (s.done) return s.events;
  const p = BEFRIEND[s.keeper];
  const r = BEFRIEND_RULES;
  s.elapsed += dt;
  s.holding = holding;

  if (s.mood === 'calm') {
    if (holding) {
      if (!s.offering) {
        s.offering = true;
        s.attempts += 1;
        s.berriesSpent += 1;
        s.events.push({ type: 'attemptStart', attempt: s.attempts });
      }
      s.held += dt;
      s.trust += (p.rate + Math.min(p.drawnCap, p.drawn * s.held)) * dt;
      s.startleIn -= dt;
      if (s.trust >= 1) {
        s.trust = 1;
        s.done = true;
        s.events.push({ type: 'done' });
      } else if (s.startleIn <= 0) {
        s.mood = 'startled';
        s.springIn = r.grace;
        s.settle = 0;
        s.held = 0;
        s.events.push({ type: 'startle' });
      }
    } else {
      s.held = 0;
      s.trust = Math.max(0, s.trust - r.drift * dt);
    }
  } else if (holding) {
    // Held through a startle: the ring springs open, and again if you keep at it.
    s.settle = 0;
    s.springIn -= dt;
    if (s.springIn <= 0) {
      s.springIn = r.springAgain;
      s.trust = Math.max(0, s.trust - r.spring);
      s.events.push({ type: 'sprung', trust: s.trust });
      if (s.trust === 0 && s.offering) {
        s.offering = false;
        s.events.push({ type: 'restart' });
      }
    }
  } else {
    s.settle += dt / p.settle;
    if (s.settle >= 1) {
      s.settle = 0;
      s.mood = 'calm';
      s.startleIn = chance(s.rng, p.twice)
        ? range(s.rng, 0.7, 1.2)
        : range(s.rng, p.startle[0], p.startle[1]);
      s.events.push({ type: 'settled' });
    }
  }
  s.distance = r.far + (r.near - r.far) * s.trust + (s.mood === 'startled' ? r.hop : 0);
  return s.events;
}

/** A simple player for tests and tuning: lets go `reaction` s after a startle, waits `breath` s once settled. */
export interface BefriendPolicy {
  reaction: number;
  breath: number;
}

export interface BefriendRun {
  done: boolean;
  seconds: number;
  attempts: number;
  berriesSpent: number;
  sprung: number;
}

/** Play the meadow with a policy (or by holding forever: `policy = null`). */
export function runBefriend(
  keeper: KeeperId,
  seed: number,
  policy: BefriendPolicy | null,
  limit = 300,
): BefriendRun {
  const s = createBefriend(keeper, seed);
  const dt = 1 / 30;
  let since = 0; // seconds in the current mood
  let mood = s.mood;
  let sprung = 0;
  while (!s.done && s.elapsed < limit) {
    let hold = true;
    if (policy)
      hold =
        s.mood === 'calm' ? since >= policy.breath || s.attempts === 0 : since < policy.reaction;
    for (const e of stepBefriend(s, hold, dt)) if (e.type === 'sprung') sprung += 1;
    if (s.mood !== mood) {
      mood = s.mood;
      since = 0;
    } else {
      since += dt;
    }
  }
  return {
    done: s.done,
    seconds: s.elapsed,
    attempts: s.attempts,
    berriesSpent: s.berriesSpent,
    sprung,
  };
}
