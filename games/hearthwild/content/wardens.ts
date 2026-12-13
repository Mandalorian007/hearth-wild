/**
 * The six Wardens, their companion Hollows and the Ringwright (game-design §3, pitch ch. 10).
 * A Warden is a keeper who took a ring: each uses the cold mirror of their region's blessing.
 * Breaking a Warden means emptying their guard: the ring cracks, they kneel, nobody dies (D-007).
 */
import type { ElementId, KeeperId, RegionId } from '../rules/types';
import type { HollowKind } from './enemies';

export const WARDENS = [
  'gale',
  'briar',
  'sluice',
  'cairn',
  'ashmother',
  'glass',
  'ringwright',
] as const;
export type WardenId = (typeof WARDENS)[number];

export const MOVES = [
  'dash',
  'dash2',
  'rootPatches',
  'lash',
  'wave',
  'crossWave',
  'summonWick',
  'shellUp',
  'slam',
  'boulders',
  'cone',
  'sweep',
  'embers',
  'chain',
  'bolt',
  'summonFlits',
] as const;
export type MoveId = (typeof MOVES)[number];

export interface WardenPhase {
  /** The phase ends when guard falls to this fraction of the whole (0 = the last phase). */
  until: number;
  /** Moves used in order, then round again. */
  moves: readonly MoveId[];
  /** Seconds the Warden stands open between moves. */
  rest: number;
  /** The Ringwright only: which stolen ring this phase spends (it cracks when the phase ends). */
  ring?: ElementId;
}

export interface CompanionDef {
  /** The Hollow is kin to this keeper: the scene draws it as that species, hollowed. */
  kin: KeeperId | null;
  /** Which Hollow kind it fights like. */
  base: HollowKind;
  hp: number;
  /** Damage factor over the base kind. */
  damage: number;
  /** Size factor over the base kind. */
  scale: number;
  /** Shalefall: flinches for half a second before its first strike of each phase. */
  hesitates: boolean;
}

export interface WardenDef {
  id: WardenId;
  region: RegionId | null;
  element: ElementId | null;
  guard: number;
  /**
   * How hard this Warden's moves land: a factor over the damage in `MOVE_RULES` (rounded).
   * The lantern grows along the road and the fights are short, so a later Warden's blow has
   * to cost a like share of it.
   */
  power: number;
  radius: number;
  speed: number;
  /** The distance they like to keep from the traveller. */
  range: number;
  phases: readonly WardenPhase[];
  companion: CompanionDef;
  /** Flits that stand with the Warden from the start (Glass's chain). */
  flits: number;
  /** What follows the ring breaking. */
  ending: 'kneel' | 'ringReturn' | 'choice';
  /** Light and flame returned when the ring breaks. */
  light: number;
  flame: number;
}

export const WARDEN_DEFS: Record<WardenId, WardenDef> = {
  /** Wind: telegraphed dashes across the field. */
  gale: {
    id: 'gale',
    region: 'highDraught',
    element: 'wind',
    guard: 720,
    power: 1.15,
    radius: 26,
    speed: 170,
    range: 360,
    phases: [
      { until: 0.5, moves: ['dash'], rest: 2.3 },
      { until: 0, moves: ['dash2', 'dash'], rest: 2.0 },
    ],
    companion: {
      kin: 'twigjack',
      base: 'stalker',
      // One full combo stills it, and it stands small: the first Warden's companion must
      // never read as the thing to break.
      hp: 44,
      damage: 1,
      scale: 1.1,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Leaf: root patches that hold you if you stand in them, then a lash. */
  briar: {
    id: 'briar',
    region: 'greenwake',
    element: 'leaf',
    guard: 980,
    power: 1.15,
    radius: 26,
    speed: 130,
    range: 330,
    phases: [
      { until: 0.6, moves: ['rootPatches', 'lash'], rest: 2.2 },
      { until: 0.25, moves: ['rootPatches', 'lash', 'lash'], rest: 1.9 },
      { until: 0, moves: ['rootPatches', 'lash', 'rootPatches', 'lash', 'lash'], rest: 1.6 },
    ],
    companion: {
      kin: 'tumblemoss',
      base: 'spitter',
      hp: 60,
      damage: 1,
      scale: 1.4,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Water: rolling waves that push you into puddles; a cold wick in the last phase. */
  sluice: {
    id: 'sluice',
    region: 'lowFens',
    element: 'water',
    guard: 1080,
    power: 1.5,
    radius: 26,
    speed: 130,
    range: 380,
    phases: [
      { until: 0.6, moves: ['wave'], rest: 2.2 },
      { until: 0.3, moves: ['crossWave', 'wave'], rest: 2.0 },
      { until: 0, moves: ['summonWick', 'crossWave', 'wave', 'wave'], rest: 1.8 },
    ],
    companion: {
      kin: 'pailican',
      base: 'stalker',
      hp: 80,
      damage: 1.1,
      scale: 1.4,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Stone: a shell you must crack (a full combo, or Tide Wall / Kiln Breath). */
  cairn: {
    id: 'cairn',
    region: 'shalefall',
    element: 'stone',
    guard: 1250,
    power: 1.2,
    radius: 30,
    speed: 110,
    range: 220,
    phases: [
      { until: 0.5, moves: ['shellUp', 'slam', 'boulders', 'slam'], rest: 2.1 },
      { until: 0, moves: ['shellUp', 'boulders', 'slam', 'boulders'], rest: 1.8 },
    ],
    companion: {
      kin: 'grubble',
      base: 'brute',
      hp: 110,
      damage: 0.9,
      scale: 1.15,
      hesitates: true,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Fire: sweeping flame cones and burning ground. */
  ashmother: {
    id: 'ashmother',
    region: 'cinderSteps',
    element: 'fire',
    guard: 1500,
    power: 1,
    radius: 26,
    speed: 130,
    range: 300,
    phases: [
      { until: 0.65, moves: ['cone'], rest: 2.0 },
      { until: 0.3, moves: ['sweep', 'cone'], rest: 1.8 },
      { until: 0, moves: ['embers', 'sweep', 'cone'], rest: 1.6 },
    ],
    companion: {
      kin: 'kilnback',
      base: 'brute',
      hp: 120,
      damage: 0.9,
      scale: 1.2,
      hesitates: false,
    },
    flits: 0,
    ending: 'ringReturn',
    light: 6,
    flame: 20,
  },
  /** Spark: chain bolts between her Hollows; break a Hollow to break the chain. */
  glass: {
    id: 'glass',
    region: 'stormfield',
    element: 'spark',
    guard: 2000,
    power: 1,
    radius: 26,
    speed: 150,
    range: 380,
    phases: [
      { until: 0.65, moves: ['chain', 'bolt'], rest: 1.9 },
      { until: 0.3, moves: ['summonFlits', 'chain', 'bolt', 'bolt'], rest: 1.7 },
      { until: 0, moves: ['summonFlits', 'chain', 'bolt', 'chain', 'bolt'], rest: 1.5 },
    ],
    companion: {
      kin: 'glimmoth',
      base: 'stalker',
      hp: 90,
      damage: 1.1,
      scale: 1.3,
      hesitates: false,
    },
    flits: 2,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** All six: one ring a phase, each cracking as it is spent, then everything at once. */
  ringwright: {
    id: 'ringwright',
    region: null,
    element: null,
    guard: 2400,
    power: 2,
    radius: 28,
    speed: 140,
    range: 340,
    phases: [
      { until: 0.87, moves: ['dash'], rest: 1.8, ring: 'wind' },
      { until: 0.74, moves: ['rootPatches', 'lash'], rest: 1.8, ring: 'leaf' },
      { until: 0.61, moves: ['wave'], rest: 1.8, ring: 'water' },
      { until: 0.48, moves: ['shellUp', 'slam', 'boulders'], rest: 1.8, ring: 'stone' },
      { until: 0.35, moves: ['cone', 'sweep'], rest: 1.7, ring: 'fire' },
      { until: 0.22, moves: ['summonFlits', 'chain', 'bolt'], rest: 1.7, ring: 'spark' },
      { until: 0, moves: ['dash', 'rootPatches', 'wave', 'cone', 'bolt', 'slam'], rest: 1.2 },
    ],
    companion: { kin: null, base: 'brute', hp: 140, damage: 0.8, scale: 1.3, hesitates: true },
    flits: 0,
    ending: 'choice',
    light: 12,
    flame: 0,
  },
};

export const WARDEN_RULES = {
  /** A Warden reels this long when a phase ends: an open moment for the traveller. */
  phaseStagger: 1.5,
  /** A Warden's line (its opening, a round change) stays on the page this long. */
  lineSeconds: 3.2,
  /** No move begins for this long after a Warden wakes: its opening line is being read. */
  openingQuiet: 2,
  /** No move begins for this long after a round ends: the line, and a breath after it. */
  phaseQuiet: 4.2,
  /** The Ringwright's rings crack with a short line of their own: shown, and quiet, this long. */
  ringLineSeconds: 2,
  ringQuiet: 2,
  /** A stilled companion walks this far off to the side, over this long. */
  aside: 520,
  asideSeconds: 0.9,
  /** After that it keeps this far from the traveller and the Warden, shuffling off at this speed. */
  keepAside: 380,
  asideSpeed: 170,
  /** A Warden reels this long when its companion is stilled: the reward for stilling it. */
  companionDown: 3,
  /** Seconds a Warden stays open after a move, before resting. */
  recover: 0.7,
  /** A cracked stone shell leaves the Warden reeling this long. */
  shellBrokenStagger: 2.5,
  /** Shell layers: each full combo cracks one; Tide Wall or Kiln Breath cracks them all. */
  shellLayers: 2,
  /** Seconds before a broken shell can be raised again. */
  shellAgain: 9,
  /** The flinch of a companion Hollow that hesitates. */
  hesitate: 0.5,
} as const;

/** Numbers for each cold-mirror move. Lengths in px, times in seconds. */
export const MOVE_RULES = {
  dash: { windup: 0.9, length: 480, half: 50, damage: 14, after: 0.3 },
  /** Two dashes in a row; the second is quicker. */
  dash2: { windup: 0.9, second: 0.7, length: 480, half: 50, damage: 14, after: 0.3 },
  rootPatches: {
    windup: 0.95,
    radius: 105,
    damage: 6,
    hold: 1.0,
    /** Patches per phase (index = phase, clamped). */
    count: [2, 3, 3],
    spread: [150, 280],
    /** The patch stays as thorns that hold whoever steps in. */
    stay: 2.5,
    after: 0.2,
  },
  lash: { windup: 0.7, length: 420, half: 46, damage: 14, after: 0.2 },
  wave: {
    windup: 1.0,
    length: 760,
    half: 160,
    damage: 10,
    push: 260,
    soak: 4,
    puddleRadius: 110,
    puddleSeconds: 7,
    after: 0.2,
  },
  /** A wave from the Warden and a second across it, half a second behind. */
  crossWave: { gap: 0.5, sideStart: 420 },
  /** `total`: the most Wicks one fight calls up (summons are finite). */
  summonWick: { time: 0.8, distance: 150, total: 2 },
  shellUp: { time: 0.8 },
  slam: { windup: 1.0, radius: 230, damage: 20, after: 0.3 },
  boulders: {
    windup: 1.0,
    radius: 115,
    damage: 16,
    count: [2, 3],
    gap: 0.3,
    spread: 230,
    after: 0.2,
  },
  cone: {
    windup: 0.9,
    reach: 440,
    half: Math.PI / 4,
    damage: 16,
    burn: 3,
    burnPerSecond: 3,
    groundRadius: 85,
    groundSeconds: 4.5,
    groundDamage: 3,
    after: 0.3,
  },
  /** Three cones fanning round, each a beat behind the last. */
  sweep: { windup: 0.9, gap: 0.4, turn: (Math.PI * 7) / 18 },
  embers: { windup: 0.95, radius: 100, damage: 12, count: 4, gap: 0.25, spread: 240, after: 0.2 },
  chain: { windup: 1.1, half: 32, damage: 16, after: 0.3 },
  bolt: { windup: 0.7, length: 620, half: 36, damage: 14, after: 0.2 },
  /** `total`: the most times one fight calls flits (summons are finite). */
  summonFlits: { time: 0.7, count: 2, distance: 170, most: 4, total: 3 },
} as const;
