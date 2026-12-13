/**
 * The five Hollow kinds and each region's small twist (game-design §3).
 * Every attack is a frost telegraph on the ground whose shape is exactly the area hit.
 */
import type { DestinationId } from '../rules/types';

export const HOLLOW_KINDS = ['stalker', 'flit', 'spitter', 'brute', 'wick'] as const;
export type HollowKind = (typeof HOLLOW_KINDS)[number];

export interface HollowDef {
  kind: HollowKind;
  hp: number;
  damage: number;
  radius: number;
  /** Move speed, px/s. */
  speed: number;
  /** Light returned when broken: inclusive range. */
  light: readonly [number, number];
  /** Seconds the telegraph fills before the attack lands. */
  windup: number;
  /** Seconds it stands open after attacking. */
  recover: number;
  /** Heavy attacks get the longer telegraph (≥ 0.9 s). */
  heavy: boolean;
  /** Distance at which it stops closing in. */
  engage: number;
  /** Seconds between attacks: inclusive range. */
  pause: readonly [number, number];
  /** Attack geometry: lunge length / peck offset / longest lob / unused. */
  reach: number;
  /** Attack geometry: half-width of the lunge, or the radius of the circle. */
  size: number;
}

export const HOLLOW_DEFS: Record<HollowKind, HollowDef> = {
  /** Circles, then lunges along a telegraphed line. */
  stalker: {
    kind: 'stalker',
    hp: 30,
    damage: 10,
    radius: 26,
    speed: 190,
    light: [1, 1],
    windup: 0.6,
    recover: 0.9,
    heavy: false,
    engage: 270,
    pause: [0.6, 1.3],
    reach: 340,
    size: 36,
  },
  /** Fast and fragile, comes in threes, pecks a small circle. */
  flit: {
    kind: 'flit',
    hp: 12,
    damage: 5,
    radius: 16,
    speed: 300,
    light: [0, 1],
    windup: 0.5,
    recover: 0.8,
    heavy: false,
    engage: 170,
    pause: [0.4, 1.0],
    reach: 100,
    size: 68,
  },
  /** Keeps its distance and lobs a slow frost shard at a telegraphed circle. */
  spitter: {
    kind: 'spitter',
    hp: 24,
    damage: 12,
    radius: 24,
    speed: 150,
    light: [0, 1],
    windup: 1.0,
    recover: 0.6,
    heavy: true,
    engage: 460,
    pause: [1.8, 2.6],
    reach: 640,
    size: 90,
  },
  /** Slow; a big telegraphed slam; staggered by a full combo. */
  brute: {
    kind: 'brute',
    hp: 90,
    damage: 22,
    radius: 44,
    speed: 105,
    light: [1, 2],
    windup: 1.1,
    recover: 1.5,
    heavy: true,
    engage: 150,
    pause: [0.5, 0.9],
    reach: 0,
    size: 200,
  },
  /** A cold lamp: shields nearby Hollows with frost until it is broken. */
  wick: {
    kind: 'wick',
    hp: 40,
    damage: 0,
    radius: 24,
    speed: 0,
    light: [1, 1],
    windup: 0,
    recover: 0,
    heavy: false,
    engage: 0,
    pause: [0, 0],
    reach: 0,
    size: 0,
  },
};

/**
 * The road's lesson before its first Warden: one big Stalker that charges down a long frost
 * lane (the Warden's own dash, slower and lighter). It is tough enough that the charge comes
 * before a traveller who only strikes can break it, and it stands open after it.
 */
export const CHARGER = {
  hp: 170,
  damage: 12,
  scale: 1.35,
  windup: 1.3,
  length: 480,
  half: 50,
  /** Seconds after rising before its first charge. */
  firstPause: 0.3,
  pause: [2.2, 3.0],
  recover: 1.4,
} as const;

export const HOLLOW_RULES = {
  /** A Hollow rises out of the ground for this long before it acts. */
  rise: 0.7,
  /** Hollows within this distance of a Wick are frost-shielded. */
  wickRadius: 300,
  /** A Brute is staggered this long by a full combo. */
  bruteStagger: 1.4,
  /** How long the lunge / hop itself takes after the telegraph lands. */
  lungeSeconds: 0.14,
  /** Shalefall plating: plain strikes do this fraction until a heavy hit cracks it. */
  platedFactor: 0.6,
} as const;

/**
 * How much tougher Hollows are along the road (the hearth makes you stronger too). `pause`
 * scales the wait between one Hollow's attacks: below 1 the pack presses harder.
 */
export const HOLLOW_SCALE: Record<
  DestinationId,
  { hp: number; damage: number; pause: number; respite: number }
> = {
  highDraught: { hp: 1, damage: 0.8, pause: 1.25, respite: 1.6 },
  greenwake: { hp: 1, damage: 1, pause: 1.1, respite: 1 },
  lowFens: { hp: 1.1, damage: 1.1, pause: 1, respite: 1 },
  shalefall: { hp: 1.2, damage: 1.15, pause: 0.85, respite: 0.8 },
  cinderSteps: { hp: 1.6, damage: 1.3, pause: 0.3, respite: 0.2 },
  stormfield: { hp: 1.45, damage: 1.35, pause: 1, respite: 0.6 },
  ringworks: { hp: 1.8, damage: 1.7, pause: 0.45, respite: 0.3 },
};

/**
 * `respite` above: after a blow lands on the traveller, no Hollow begins a new attack for
 * that many seconds (a pack cannot chain a standing player down; Wardens keep their rhythm).
 *
 * The very first glade of the road teaches, so it is gentler still: Hollows there wait
 * `firstPause` seconds after rising before their first attack, the breath after a blow is
 * `respite`, and no pack comes hunting a traveller who is standing still to read.
 */
export const FIRST_GLADE = {
  destination: 'highDraught' as DestinationId,
  stage: 0,
  firstPause: 2.4,
  respite: 2.6,
} as const;

export function isFirstGlade(stage: { destination: DestinationId; index: number }): boolean {
  return stage.destination === FIRST_GLADE.destination && stage.index === FIRST_GLADE.stage;
}

export const TWISTS = ['gusts', 'thorns', 'puddles', 'plated', 'cinders', 'discharge'] as const;
export type TwistId = (typeof TWISTS)[number];

/** One small, telegraphed twist per region: the stolen element showing in its Hollows. */
export const TWIST_OF: Record<DestinationId, TwistId | null> = {
  highDraught: 'gusts',
  greenwake: 'thorns',
  lowFens: 'puddles',
  shalefall: 'plated',
  cinderSteps: 'cinders',
  stormfield: 'discharge',
  ringworks: null,
};

export const TWIST_RULES = {
  /** High Draught: a telegraphed gust crosses the fight and shoves everything in it. */
  gusts: { every: 9, windup: 1.0, half: 170, length: 1500, shove: 200, travellerShove: 150 },
  /** Greenwake: a broken Hollow leaves a thorn patch that holds you if you step in it. */
  thorns: { radius: 72, armIn: 0.8, seconds: 5, hold: 1.0 },
  /** Low Fens: where an attack lands, a slowing puddle stays. */
  puddles: { radius: 88, seconds: 6 },
  /** Shalefall: stone plating until a heavy hit cracks it (see HOLLOW_RULES.platedFactor). */
  plated: {},
  /** Cinder Steps: where an attack lands, the ground burns for a while. */
  cinders: { radius: 78, armIn: 0.5, seconds: 4, damage: 3 },
  /** Stormfield: a broken Hollow discharges after a telegraphed beat. */
  discharge: { radius: 130, windup: 0.8, damage: 8 },
} as const;
