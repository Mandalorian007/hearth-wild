/**
 * Making a friend (game-design §4): reading the creature. Pure and deterministic.
 *
 * The creature turns between two looks, with a tell before each turn:
 * - curious: it faces you. A berry offered now is taken gladly, and each well-timed berry in a
 *   row is worth more than the last. It chews, then looks away to think it over.
 * - wary: it looks away. Standing still earns a little trust. An offer pushed at it now is not
 *   taken: the berry stays in the hand, nothing is earned, and the quiet trickle stops for the
 *   rest of that look. A second push in the same look, or walking about, and it startles.
 * - startled: it hops back and trust slips a little. It settles by itself; offering again
 *   while it is startled only makes it worse.
 *
 * A berry leaves the pack only when it is taken gladly (or set down, for the one that will not
 * eat from the hand). No press at the wrong moment ever spends one, so a press made by habit
 * costs no berry. In a first meadow the first mistimed offer also does not count as a push, and
 * the page says why (`taught`).
 *
 * It cannot be failed. With no berries an open hand is worth about a third of a berry (it does
 * not grow with the streak and does not count toward it, as berries do), standing still through
 * the wary looks is worth a little, and whatever the traveller does the creature gets used to
 * them: trust never sits below a line that rises to full (`BEFRIEND_RULES.usedFrom`..`usedFull`).
 * Trust reads full only once they are friends.
 *
 * One look, one truth. `mood` is the look, and everything shown is read from it through
 * `viewBefriend` in the same step: which way it faces, the thought over its head, the word on
 * the chip, and whether an offer would be taken. The window an offer is really taken in
 * (`takes`) is that look plus `BEFRIEND_RULES.grace` at both edges, in the traveller's favour.
 * Before the first curious look, and while it is turning back ("not yet"), a press is ignored
 * and nothing is spent.
 *
 * Trust never rises on a press that was not taken: such a press earns nothing itself, and it
 * stills the standing-still trickle (`hushed`) until the look ends, so the bar cannot tick up
 * beside a mistake.
 */
import { BEFRIEND, BEFRIEND_RULES, type Temperament } from '../content/befriend';
import { createRng, range } from './rng';
import type { KeeperId, Rng } from './types';

/** `glad` is the happy beat: chewing a berry it wanted. */
export type BefriendMood = 'curious' | 'wary' | 'startled' | 'glad';

export type BefriendEvent =
  /** The look changed. */
  | { type: 'mood'; mood: BefriendMood }
  /** The tell: the look it has now is about to end. */
  | { type: 'tell'; from: 'curious' | 'wary' }
  /** Well timed: taken gladly. `streak` counts this one; `hand` is an open hand, no berry. */
  | { type: 'glad'; gain: number; streak: number; hand: boolean }
  /** Offered while it looked away: not taken. The berry stays in the hand; nothing is earned. */
  | { type: 'kept'; hand: boolean }
  /** `setDown`: the berry lay under the traveller's feet and was snatched without thanks. */
  | { type: 'grudging'; gain: number; hand: boolean }
  /** It startled: you walked on it (`rushed`) or pushed a second offer at it (`pushed`). */
  | { type: 'startle'; why: 'rushed' | 'pushed'; loss: number }
  /** Offered while it was startled. */
  | { type: 'shied'; loss: number }
  /** `setDown`: the berry is on the ground; step back out of the ring. */
  | { type: 'laid' }
  /**
   * The first mistimed offer of a first meadow: it did not take it. Nothing was spent and no
   * trust moved; the page says why, once.
   */
  | { type: 'taught'; mood: 'wary' | 'startled' }
  /** An offer that did nothing and cost nothing: out of reach, or its mouth is full. */
  | { type: 'tooFar' }
  | { type: 'busy' }
  /** Pressed before it was time: it has not looked yet, or it is just turning back. Free. */
  | { type: 'early'; why: 'arriving' | 'turning' }
  | { type: 'done' };

/** What the traveller does in one step. The scene reuses one object. */
export interface BefriendInput {
  /** The offer button was pressed this step (an edge, not a hold). */
  offer: boolean;
  /** The traveller is walking. */
  moving: boolean;
  /** How far the traveller stands from the creature's own spot, px. */
  gap: number;
}

export interface BefriendState {
  keeper: KeeperId;
  rng: Rng;
  /** 0..1. Below 1 until `done`. */
  trust: number;
  mood: BefriendMood;
  /** Seconds left of this look, and how long it is in all. */
  moodFor: number;
  moodLen: number;
  /** The tell is showing: a curious or wary look is about to end. */
  turning: boolean;
  /** Well-timed berries in a row (open hands neither count nor break it). */
  streak: number;
  /** Seconds walked during this wary look. */
  walked: number;
  /** An offer was already pushed at it during this wary look: the next one startles it. */
  pushed: boolean;
  /** A press this look was not taken: standing still earns nothing until the look ends. */
  hushed: boolean;
  /** `drawn`: how far it has come toward the traveller, px. */
  come: number;
  /** `setDown`: a berry lies on the ground, and whether it was a berry or an open hand. */
  laid: boolean;
  laidHand: boolean;
  /** A first meadow: the first mistimed offer is still owed its free lesson. */
  lesson: boolean;
  /** Berries left in the pack, and how many were given. */
  berries: number;
  berriesSpent: number;
  /** Curious looks begun. None yet: it has not looked at the traveller, and offers wait. */
  looks: number;
  /** Seconds of grace left after a curious look ran out: an offer now still lands. */
  late: number;
  /** The glad beat it is in was for an open hand, not a berry. */
  gladHand: boolean;
  /** Counts for the plate and the tests. */
  offers: number;
  wellTimed: number;
  startles: number;
  /** Berries eaten without thanks: set down and left under the traveller's feet. */
  wasted: number;
  /** Offers pushed at it while it looked away or was startled (after any free lesson). */
  mistimed: number;
  done: boolean;
  /** Seconds since the meadow began. */
  elapsed: number;
  /** Events of the last step (the array is reused). */
  events: BefriendEvent[];
}

/**
 * `lesson`: this is the traveller's first meadow, so the first mistimed offer costs nothing
 * (the rule is taught before it is charged for).
 */
export function createBefriend(
  keeper: KeeperId,
  seed: number,
  berries = 0,
  lesson = false,
): BefriendState {
  const first = Math.min(BEFRIEND_RULES.firstWary, BEFRIEND[keeper].wary[0]);
  return {
    keeper,
    rng: createRng(seed),
    trust: 0,
    mood: 'wary',
    moodFor: first,
    moodLen: first,
    turning: false,
    streak: 0,
    walked: 0,
    pushed: false,
    hushed: false,
    come: 0,
    laid: false,
    laidHand: false,
    lesson,
    berries: Math.max(0, Math.floor(berries)),
    berriesSpent: 0,
    looks: 0,
    late: 0,
    gladHand: false,
    offers: 0,
    wellTimed: 0,
    startles: 0,
    wasted: 0,
    mistimed: 0,
    done: false,
    elapsed: 0,
    events: [],
  };
}

/** The trust to show, in whole percent: 100 only once they are friends. */
export function trustPercent(s: BefriendState): number {
  return s.done ? 100 : Math.min(99, Math.floor(s.trust * 100));
}

/** Whether a traveller `gap` px from the creature's spot is close enough to offer. */
export function inReach(s: BefriendState, gap: number): boolean {
  return gap - s.come <= BEFRIEND[s.keeper].reach;
}

/** The least trust it has by now, whatever was done: it gets used to you. */
export function usedTo(elapsed: number): number {
  const r = BEFRIEND_RULES;
  return Math.max(0, Math.min(1, (elapsed - r.usedFrom) / (r.usedFull - r.usedFrom)));
}

/** What the creature shows this step. Every part is read from the one look, `mood`. */
export interface BefriendView {
  /** The word on the chip. */
  look: BefriendMood | 'friends';
  /** It faces the traveller. */
  faces: boolean;
  /**
   * The thought over its head: a berry (it wants one, and the pack has one), an open hand (it
   * is curious and the pack is empty), dots (wait), an ink mark, a heart.
   */
  thought: 'berry' | 'hand' | 'dots' | 'mark' | 'heart' | 'none';
  /** An offer made now, in reach, is taken gladly. True exactly while the look is curious. */
  open: boolean;
  /** How much of this look is left, 1 → 0. */
  left: number;
  /** How far through the tell, 0 → 1 (0 while there is none). */
  tell: number;
}

export function createBefriendView(): BefriendView {
  return { look: 'wary', faces: false, thought: 'dots', open: false, left: 1, tell: 0 };
}

/** Fill `out` with what the creature shows now. Allocates nothing. */
export function viewBefriend(s: BefriendState, out: BefriendView): BefriendView {
  const t = BEFRIEND[s.keeper];
  out.left = s.moodLen > 0 ? Math.max(0, Math.min(1, s.moodFor / s.moodLen)) : 0;
  out.tell = s.turning ? Math.max(0.01, Math.min(1, 1 - s.moodFor / t.tell)) : 0;
  if (s.done) {
    out.look = 'friends';
    out.faces = true;
    out.thought = 'none';
    out.open = false;
    out.left = 0;
    out.tell = 0;
    return out;
  }
  out.look = s.mood;
  out.faces = s.mood !== 'wary';
  out.open = s.mood === 'curious' && !s.laid;
  if (s.mood === 'curious') out.thought = (s.laid ? !s.laidHand : s.berries > 0) ? 'berry' : 'hand';
  else if (s.mood === 'glad') out.thought = 'heart';
  else if (s.mood === 'startled') out.thought = 'mark';
  else out.thought = s.walked / Math.max(0.01, t.nerve) > 0.05 ? 'mark' : 'dots';
  return out;
}

/**
 * Whether an offer made now (in reach) is taken gladly: the curious look, and a moment of
 * grace before it begins and after it ends.
 */
export function takes(s: BefriendState): boolean {
  if (s.done || s.laid) return false;
  if (s.mood === 'curious') return true;
  return s.mood === 'wary' && (s.late > 0 || s.moodFor <= BEFRIEND_RULES.grace);
}

function look(s: BefriendState, mood: BefriendMood, seconds: number): void {
  if (mood === 'curious') s.looks += 1;
  s.late = 0;
  s.mood = mood;
  s.moodFor = seconds;
  s.moodLen = seconds;
  s.turning = false;
  s.walked = 0;
  s.pushed = false;
  s.hushed = false;
  s.events.push({ type: 'mood', mood });
}

function startle(s: BefriendState, t: Temperament, why: 'rushed' | 'pushed'): void {
  const loss = Math.min(s.trust, t.slip);
  s.trust -= loss;
  s.streak = 0;
  s.startles += 1;
  s.come = Math.max(0, s.come - 90);
  look(s, 'startled', t.settle);
  s.events.push({ type: 'startle', why, loss });
}

/** Take one from the pack if there is one. True when the hand is empty. */
function spend(s: BefriendState): boolean {
  s.offers += 1;
  if (s.berries <= 0) return true;
  s.berries -= 1;
  s.berriesSpent += 1;
  return false;
}

function glad(s: BefriendState, t: Temperament, hand: boolean): void {
  const r = BEFRIEND_RULES;
  // A berry grows with the streak; an open hand is a third of a first berry, every time.
  const gain = hand ? t.good * r.openHand : t.good + t.streak * Math.min(r.streakCap, s.streak);
  s.trust += gain;
  if (!hand) s.streak += 1;
  s.wellTimed += 1;
  s.laid = false;
  s.gladHand = hand;
  look(s, 'glad', r.chew);
  s.events.push({ type: 'glad', gain, streak: s.streak, hand });
}

/** `setDown`: what lay under the traveller's feet is snatched as it turns away. */
function grudging(s: BefriendState, t: Temperament, hand: boolean): void {
  // A berry eaten without thanks is worth a little; an empty hand shown too close, nothing.
  const gain = hand ? 0 : t.grudging;
  s.trust += gain;
  s.streak = 0;
  s.laid = false;
  if (hand) s.mistimed += 1;
  else s.wasted += 1;
  s.events.push({ type: 'grudging', gain, hand });
}

/** Advance by `dt` seconds. Returns this step's events (the array is reused). */
export function stepBefriend(s: BefriendState, input: BefriendInput, dt: number): BefriendEvent[] {
  s.events.length = 0;
  if (s.done) return s.events;
  const t = BEFRIEND[s.keeper];
  const r = BEFRIEND_RULES;
  s.elapsed += dt;

  // Drawn to a lantern held still; back where it was at a footstep.
  if (t.come > 0 && s.mood !== 'startled') {
    if (input.moving) s.come = Math.max(0, s.come - r.comeBack * dt);
    else s.come = Math.max(s.come, Math.min(input.gap - r.comeTo, s.come + t.come * dt));
    if (s.come < 0) s.come = 0;
  }
  const near = inReach(s, input.gap);

  // The press is read before the look turns: a berry offered on the last beat still lands.
  if (input.offer) {
    // Before it has ever looked at the traveller, a press is only "not yet", near or far.
    if (s.looks === 0 && s.mood === 'wary' && !takes(s)) {
      s.events.push({ type: 'early', why: 'arriving' });
    } else if (!near) s.events.push({ type: 'tooFar' });
    else if (s.mood === 'glad' || s.laid) s.events.push({ type: 'busy' });
    else if (takes(s)) {
      // Grace: a press a moment early turns it; a press a moment late catches it turning away.
      if (s.mood === 'wary') {
        look(s, 'curious', s.late > 0 ? 0 : range(s.rng, t.curious[0], t.curious[1]));
      }
      const hand = spend(s);
      if (t.quirk === 'setDown') {
        s.laid = true;
        s.laidHand = hand;
        if (s.moodFor < r.laidWindow) {
          s.moodFor = r.laidWindow;
          s.moodLen = Math.max(s.moodLen, r.laidWindow);
          s.turning = false;
        }
        s.events.push({ type: 'laid' });
      } else glad(s, t, hand);
    } else if (s.mood === 'wary' && (s.looks === 0 || s.turning)) {
      // Not yet: it has not looked at the traveller, or it is just turning back. Nothing spent,
      // and a first meadow's free lesson is kept for a real mistake.
      s.events.push({ type: 'early', why: s.looks === 0 ? 'arriving' : 'turning' });
    } else if (s.lesson) {
      // The rule, before it costs anything: the hand comes back with the berry still in it.
      s.lesson = false;
      s.events.push({ type: 'taught', mood: s.mood === 'wary' ? 'wary' : 'startled' });
    } else if (s.mood === 'wary') {
      if (s.pushed) startle(s, t, 'pushed');
      else {
        // Not taken: the berry stays in the hand. The next push in this look startles it.
        s.pushed = true;
        s.mistimed += 1;
        s.events.push({ type: 'kept', hand: s.berries <= 0 });
      }
    } else {
      const loss = Math.min(s.trust, r.shy);
      s.trust -= loss;
      s.mistimed += 1;
      s.moodFor = Math.max(s.moodFor, r.shyHold);
      s.moodLen = Math.max(s.moodLen, s.moodFor);
      s.events.push({ type: 'shied', loss });
    }
    // A press that was not taken stills the trickle: the bar never ticks up beside it.
    if (s.mood === 'wary') s.hushed = true;
  }

  // The look runs its time.
  if (s.late > 0) s.late = Math.max(0, s.late - dt);
  s.moodFor -= dt;
  if (s.mood === 'wary') {
    if (input.moving) {
      s.walked += dt;
      if (s.walked >= t.nerve) startle(s, t, 'rushed');
    } else if (!s.hushed) {
      s.trust += t.patience * dt;
    }
  }
  if (s.mood === 'curious' && s.laid && input.gap - s.come > t.reach + r.stepOut) {
    // It comes for the berry once the traveller is out of the ring.
    glad(s, t, s.laidHand);
  }
  if (s.moodFor <= 0) {
    if (s.mood === 'curious') {
      // A berry still lying under the traveller's feet is snatched as it turns away.
      const snatched = s.laid;
      if (snatched) grudging(s, t, s.laidHand);
      look(s, 'wary', range(s.rng, t.wary[0], t.wary[1]));
      if (!snatched) s.late = r.grace;
    } else if (s.mood === 'wary') {
      look(s, 'curious', range(s.rng, t.curious[0], t.curious[1]));
    } else if (s.mood === 'glad') {
      look(s, 'wary', range(s.rng, t.wary[0], t.wary[1]));
    } else {
      look(s, 'wary', range(s.rng, t.wary[0], t.wary[1]) * r.afterStartle);
    }
  } else if (!s.turning && (s.mood === 'curious' || s.mood === 'wary') && s.moodFor <= t.tell) {
    s.turning = true;
    s.events.push({ type: 'tell', from: s.mood });
  }

  const floor = usedTo(s.elapsed);
  if (s.trust < floor) s.trust = floor;
  if (s.trust >= 1) {
    s.trust = 1;
    s.done = true;
    s.laid = false;
    s.turning = false;
    s.events.push({ type: 'done' });
  }
  return s.events;
}

/**
 * A scripted traveller, for tests and tuning. It walks a straight line to the creature and
 * reads the looks as well as its numbers say.
 */
export interface BefriendPolicy {
  /** Seconds after a curious look begins (and it is in reach) before the berry is offered. */
  reaction: number;
  /** Keeps walking this long after a look turns wary (99 = never stops). */
  overrun: number;
  /** Pushes a berry this many seconds into every wary look (0 = never). */
  eager: number;
  /** On every second wary look, pushes again a second later. */
  pushy: boolean;
  /** Presses offer this often whatever the look (0 = never). */
  mash: number;
  /** Offers at all. A traveller who never does walks up and waits. */
  offers: boolean;
  /** Seconds before stepping back from a berry set down. */
  stepBack: number;
}

/** Reads every look and every tell. */
export const ATTENTIVE: BefriendPolicy = {
  reaction: 0.45,
  overrun: 0,
  eager: 0,
  pushy: false,
  mash: 0,
  offers: true,
  stepBack: 0.2,
};
/** Slow to notice, a step too many, pushes a berry at every wary look and sometimes two. */
export const CLUMSY: BefriendPolicy = {
  reaction: 1.3,
  overrun: 0.45,
  eager: 1,
  pushy: true,
  mash: 0,
  offers: true,
  stepBack: 1.4,
};
/** Hammers the button and never stops walking. */
export const MASHER: BefriendPolicy = {
  reaction: 0,
  overrun: 99,
  eager: 0,
  pushy: false,
  mash: 0.35,
  offers: true,
  stepBack: 99,
};
/** Walks up when it is safe to, then stands and hammers the button. */
export const HAMMER: BefriendPolicy = { ...MASHER, overrun: 0 };
/** Walks up when it is safe to and then only waits. */
export const PATIENT: BefriendPolicy = {
  reaction: 0,
  overrun: 0,
  eager: 0,
  pushy: false,
  mash: 0,
  offers: false,
  stepBack: 0,
};

export interface BefriendRun {
  done: boolean;
  seconds: number;
  berriesSpent: number;
  offers: number;
  wellTimed: number;
  startles: number;
  wasted: number;
  mistimed: number;
}

/** Play the meadow with a policy and `berries` in the pack. */
export function runBefriend(
  keeper: KeeperId,
  seed: number,
  policy: BefriendPolicy,
  berries = 99,
  limit = 300,
): BefriendRun {
  const s = createBefriend(keeper, seed, berries);
  const t = BEFRIEND[keeper];
  const r = BEFRIEND_RULES;
  const dt = 1 / 30;
  const input: BefriendInput = { offer: false, moving: false, gap: r.startGap };
  const stand = Math.max(r.minGap, t.reach - 40);
  let since = 0; // seconds in this look
  let mood = s.mood;
  let pressed = 0; // seconds since the last press
  let laidFor = 0;
  let waryLooks = 1;
  while (!s.done && s.elapsed < limit) {
    let dir = 0;
    let offer = false;
    const near = inReach(s, input.gap);
    laidFor = s.laid ? laidFor + dt : 0;
    if (s.laid) {
      if (laidFor >= policy.stepBack && input.gap - s.come <= t.reach + r.stepOut + 12) dir = 1;
    } else if (input.gap - s.come > stand && (t.come === 0 || !near)) {
      if (policy.overrun >= 99) dir = -1;
      else if (s.mood === 'curious' && !(policy.overrun === 0 && s.turning)) dir = -1;
      else if (s.mood === 'wary' && since < policy.overrun) dir = -1;
    }
    if (policy.mash > 0) offer = pressed >= policy.mash;
    else if (policy.offers && !s.laid && near && pressed >= 0.5) {
      if (s.mood === 'curious') offer = dir === 0 && since >= policy.reaction;
      else if (s.mood === 'wary' && policy.eager > 0) {
        if (!s.pushed) offer = since >= policy.eager;
        else offer = policy.pushy && waryLooks % 2 === 0 && since >= policy.eager + 1;
      }
    }
    input.moving = dir !== 0;
    input.gap = Math.max(r.minGap, input.gap + dir * r.walk * dt);
    input.offer = offer;
    pressed = offer ? 0 : pressed + dt;
    stepBefriend(s, input, dt);
    if (s.mood !== mood) {
      mood = s.mood;
      since = 0;
      if (mood === 'wary') waryLooks += 1;
    } else since += dt;
  }
  return {
    done: s.done,
    seconds: s.elapsed,
    berriesSpent: s.berriesSpent,
    offers: s.offers,
    wellTimed: s.wellTimed,
    startles: s.startles,
    wasted: s.wasted,
    mistimed: s.mistimed,
  };
}
