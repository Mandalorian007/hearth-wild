/**
 * The six Wardens, their companion Hollows and the Ringwright (game-design §3, pitch ch. 10).
 * A Warden is a keeper who took a ring: each uses the cold mirror of their region's blessing.
 * Breaking a Warden means emptying their guard: the ring cracks, they kneel, nobody dies (D-007).
 *
 * A Warden fight is a duel (D-049, docs/design/wardens.md): the guard is closed until the
 * traveller answers a move. Every move has one answer (step it, break what guards it, or turn
 * it on the Warden), and an answered move leaves the Warden open for a set time.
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
  'hedge',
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
  'fork',
  'summonFlits',
  'windFire',
  'leafSpark',
  'waterStone',
] as const;
export type MoveId = (typeof MOVES)[number];

/** What a Warden's companion Hollow does in a phase. */
export type CompanionMode = 'held' | 'free' | 'refuses';

export interface WardenPhase {
  /** The phase ends when guard falls to this fraction of the whole (0 = the last phase). */
  until: number;
  /** Shown once, each alone, when the phase begins: the phase's new move, with a longer rest. */
  intro?: readonly MoveId[];
  /** Moves used in order, then round again. */
  moves: readonly MoveId[];
  /** Seconds the Warden waits, guard closed, between an opening (or a miss) and its next move. */
  rest: number;
  /** Seconds an answered move opens the guard in this phase, in place of the move's own. */
  open?: number;
  /** Every telegraph of this phase takes this much longer (the Ringwright's cracked rings). */
  slow?: number;
  /** `held`: kept back at the edge, strikes nothing. `refuses`: stands and will not strike. */
  companion?: CompanionMode;
  /** As this phase begins the Warden calls its stilled Hollow back up (line `warden.<id>.call`). */
  call?: boolean;
  /** In this phase the Hollow carries the Warden's cold wick: the guard is shielded by it. */
  carrier?: boolean;
  /** The Ringwright only: which stolen ring this phase spends (it cracks when the phase ends). */
  ring?: ElementId;
  /** The Ringwright only: which of the three acts this phase belongs to (1..3). */
  act?: number;
  /**
   * The line said as this phase begins: `warden.<id>.<line>`. Default `phase<n>`; null says
   * nothing (a ring cracking has a line of its own).
   */
  line?: string | null;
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
   * The lantern grows along the road, so a later Warden's blow has to cost a like share of it.
   */
  power: number;
  radius: number;
  speed: number;
  /** The distance they like to keep from the traveller. */
  range: number;
  /**
   * It tires: after this many moves in a row that earned no opening, the guard opens for
   * `tireOpen` seconds anyway. A player who cannot yet answer still moves the bar, slowly,
   * and pays for it in flame. The first Warden tires sooner and for longer (D-049.2).
   */
  tireAfter: number;
  tireOpen: number;
  phases: readonly WardenPhase[];
  companion: CompanionDef;
  /** Flits that stand with the Warden from the start. */
  flits: number;
  /** What follows the ring breaking. */
  ending: 'kneel' | 'ringReturn' | 'choice';
  /** Light and flame returned when the ring breaks. */
  light: number;
  flame: number;
}

export const WARDEN_DEFS: Record<WardenId, WardenDef> = {
  /** Wind: the run-through. Step the lane; she skids past and kneels. */
  gale: {
    id: 'gale',
    region: 'highDraught',
    element: 'wind',
    guard: 720,
    power: 1,
    radius: 26,
    speed: 170,
    range: 360,
    tireAfter: 2,
    tireOpen: 3.5,
    phases: [
      { until: 0.5, moves: ['dash'], rest: 1.5, companion: 'held' },
      { until: 0, intro: ['dash2'], moves: ['dash2', 'dash'], rest: 1.5 },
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
  /** Leaf: caught in its own roots. Stand with a bramble between you and the lash. */
  briar: {
    id: 'briar',
    region: 'greenwake',
    element: 'leaf',
    guard: 1300,
    power: 1.15,
    radius: 26,
    speed: 130,
    range: 300,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 0.6, moves: ['rootPatches'], rest: 1.6 },
      { until: 0.3, intro: ['lash'], moves: ['rootPatches', 'lash'], rest: 1.5 },
      {
        until: 0,
        intro: ['hedge'],
        moves: ['hedge', 'lash', 'rootPatches'],
        rest: 1.4,
        call: true,
      },
    ],
    companion: {
      kin: 'tumblemoss',
      base: 'spitter',
      hp: 110,
      damage: 0.5,
      scale: 1.4,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Water: the flood that puts out its own lights. */
  sluice: {
    id: 'sluice',
    region: 'lowFens',
    element: 'water',
    guard: 1550,
    power: 1.5,
    radius: 26,
    speed: 130,
    range: 260,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 0.65, moves: ['wave'], rest: 1.6 },
      { until: 0.3, intro: ['crossWave'], moves: ['crossWave', 'wave'], rest: 1.5 },
      {
        until: 0,
        intro: ['summonWick'],
        moves: ['summonWick', 'wave', 'crossWave', 'wave'],
        rest: 1.4,
        // Its Hollow comes back carrying the cold wick: the first wick of the round walks.
        call: true,
        carrier: true,
      },
    ],
    companion: {
      kin: 'pailican',
      base: 'stalker',
      hp: 140,
      damage: 0.9,
      scale: 1.4,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Stone: the shell. Out, in, strike; then crack it; then let his own stones do it. */
  cairn: {
    id: 'cairn',
    region: 'shalefall',
    element: 'stone',
    guard: 1800,
    power: 1.05,
    radius: 30,
    speed: 110,
    range: 150,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 0.65, moves: ['slam'], rest: 1.6 },
      { until: 0.3, intro: ['shellUp'], moves: ['shellUp', 'slam', 'slam'], rest: 1.5 },
      {
        until: 0,
        intro: ['boulders'],
        moves: ['shellUp', 'boulders', 'slam'],
        rest: 1.4,
        companion: 'refuses',
      },
    ],
    companion: {
      kin: 'grubble',
      base: 'brute',
      hp: 170,
      damage: 0.6,
      scale: 1.15,
      hesitates: true,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /** Fire: the turning breath. She is answered by going toward her, and round. */
  ashmother: {
    id: 'ashmother',
    region: 'cinderSteps',
    element: 'fire',
    guard: 1400,
    power: 0.85,
    radius: 26,
    speed: 130,
    range: 190,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 0.65, moves: ['cone'], rest: 1.6 },
      { until: 0.3, intro: ['sweep'], moves: ['sweep', 'cone'], rest: 1.5 },
      { until: 0, intro: ['embers'], moves: ['embers', 'sweep', 'cone'], rest: 1.4, call: true },
    ],
    companion: {
      kin: 'kilnback',
      base: 'brute',
      hp: 180,
      damage: 0.4,
      scale: 1.2,
      hesitates: true,
    },
    flits: 0,
    ending: 'ringReturn',
    light: 6,
    flame: 20,
  },
  /** Spark: the chain. Quick bolts, short openings; break a link and it jumps back at her. */
  glass: {
    id: 'glass',
    region: 'stormfield',
    element: 'spark',
    guard: 1850,
    power: 1,
    radius: 26,
    speed: 150,
    range: 280,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 0.65, moves: ['bolt'], rest: 1.2 },
      {
        until: 0.3,
        intro: ['summonFlits', 'chain'],
        moves: ['summonFlits', 'chain', 'bolt'],
        rest: 1.3,
      },
      {
        until: 0,
        intro: ['fork'],
        moves: ['summonFlits', 'fork', 'chain', 'bolt'],
        rest: 1.2,
        call: true,
      },
    ],
    companion: {
      kin: 'glimmoth',
      base: 'stalker',
      hp: 140,
      damage: 0.9,
      scale: 1.3,
      hesitates: false,
    },
    flits: 0,
    ending: 'kneel',
    light: 6,
    flame: 20,
  },
  /**
   * All six, in three acts. Acts 1 and 2 are a recital: each ring is that Warden's signature
   * and the answer already learned opens it. Act 3 plays the rings in pairs.
   */
  ringwright: {
    id: 'ringwright',
    region: null,
    element: null,
    guard: 2800,
    power: 1.6,
    radius: 28,
    speed: 140,
    range: 260,
    tireAfter: 3,
    tireOpen: 1.2,
    phases: [
      { until: 2150 / 2400, moves: ['dash2'], rest: 1.5, open: 3, ring: 'wind', act: 1 },
      {
        until: 1900 / 2400,
        moves: ['rootPatches', 'lash'],
        rest: 1.5,
        ring: 'leaf',
        act: 1,
        line: null,
      },
      {
        until: 1650 / 2400,
        intro: ['summonWick'],
        moves: ['wave', 'summonWick'],
        rest: 1.5,
        open: 3,
        ring: 'water',
        act: 1,
        line: null,
      },
      {
        until: 1400 / 2400,
        intro: ['shellUp'],
        moves: ['slam', 'shellUp'],
        rest: 1.5,
        open: 3,
        ring: 'stone',
        act: 2,
        line: 'phase2',
        call: true,
      },
      {
        until: 1150 / 2400,
        moves: ['sweep'],
        rest: 1.5,
        open: 3,
        ring: 'fire',
        act: 2,
        line: null,
      },
      {
        until: 900 / 2400,
        intro: ['summonFlits'],
        moves: ['chain', 'bolt', 'summonFlits'],
        rest: 1.5,
        open: 3,
        ring: 'spark',
        act: 2,
        line: null,
      },
      {
        until: 0,
        intro: ['windFire', 'leafSpark', 'waterStone'],
        moves: ['windFire', 'leafSpark', 'waterStone'],
        rest: 1.4,
        open: 3.5,
        slow: 0.2,
        act: 3,
        line: null,
        call: true,
      },
    ],
    companion: { kin: null, base: 'brute', hp: 200, damage: 0.7, scale: 1.3, hesitates: true },
    flits: 0,
    ending: 'choice',
    light: 12,
    flame: 0,
  },
};

export const WARDEN_RULES = {
  /** A Warden reels this long when a phase ends: an open moment for the traveller. */
  phaseStagger: 1.5,
  /** A Warden's line stays on the page this long. */
  lineSeconds: 2.2,
  /** No move begins for this long after a Warden wakes: its opening line is being read. */
  openingQuiet: 2,
  /** No move begins for this long after a round ends: the phase line, and a breath after it. */
  phaseQuiet: 3.2,
  /** The Ringwright's rings crack with a short line of their own: shown, and quiet, this long. */
  ringLineSeconds: 2,
  ringQuiet: 2.2,
  /** The rest after a phase's intro move is this much longer: the new move stands alone. */
  introRest: 1.5,
  /** A stilled companion walks this far off to the side, over this long. */
  aside: 520,
  asideSeconds: 0.9,
  /** After that it keeps this far from the traveller and the Warden, shuffling off at this speed. */
  keepAside: 380,
  asideSpeed: 170,
  /** A companion that refuses to strike only gives this much room. */
  refuseAside: 150,
  /** A Warden reels this long when its companion is stilled: the reward for stilling it. */
  companionDown: 3,
  /** Seconds a Warden takes to gather itself, guard closed, after a move that hurt. */
  recover: 0.7,
  /** A cracked stone shell leaves the Warden reeling this long: an opening. */
  shellBrokenStagger: 3,
  /** Shell layers: each full combo cracks one; Tide Wall or Kiln Breath cracks them all. */
  shellLayers: 2,
  /** Seconds before a broken shell can be raised again. */
  shellAgain: 9,
  /** The flinch of a companion Hollow that hesitates. */
  hesitate: 0.5,
  /** Answered from too far away (Ashmother): the guard opens only this long. */
  openFar: 1,
  /** A lash caught in the Warden's own bramble: open this long, and strikes land this much harder. */
  snagOpen: 3,
  snagBonus: 0.25,
  /** A wave that drowned the Warden's own cold wick: open this long. */
  drownOpen: 3.5,
  /** The last cold wick broken by hand: the Warden reels this long. */
  wickBrokenStagger: 2.5,
  /** A boulder landing on the one who threw it: reels this long (or a shell layer cracks). */
  boulderStagger: 3,
  /** A chain with a link broken before it fires jumps back: open this long. */
  linkOpen: 3,
  /**
   * The Warden's own blow lands on its own Hollow: the Hollow is thrown this far and lies this
   * long, the guard opens this long and strikes land this much harder.
   */
  caughtOpen: 4,
  caughtBonus: 0.25,
  caughtDown: 9,
  caughtThrow: 150,
  /** A Hollow called back up strikes nothing for this long after the round's line. */
  calledPause: 0.8,
  /** The `hit` line: the first time, then at most this often (seconds). */
  hitLineEvery: 12,
  /** The `low` line is said once, when the guard falls to this share. */
  lowLine: 0.25,
} as const;

/**
 * How long each move leaves the guard open when it is answered (it ended without touching the
 * traveller). 0: the move asks nothing and earns nothing (it does not count toward tiring).
 * `near`: the full opening only if the traveller ends within this many px; else `openFar`.
 */
export const MOVE_OPEN: Record<MoveId, { open: number; near?: number }> = {
  dash: { open: 2.5 },
  dash2: { open: 3 },
  rootPatches: { open: 2 },
  lash: { open: 1.8 },
  hedge: { open: 2 },
  wave: { open: 2.5 },
  crossWave: { open: 3 },
  summonWick: { open: 0 },
  shellUp: { open: 0 },
  slam: { open: 2.5 },
  boulders: { open: 1.2 },
  cone: { open: 2.5, near: 220 },
  sweep: { open: 3, near: 220 },
  embers: { open: 0 },
  chain: { open: 1.2 },
  bolt: { open: 1.6 },
  fork: { open: 2 },
  summonFlits: { open: 0 },
  windFire: { open: 3.5 },
  leafSpark: { open: 3.5 },
  waterStone: { open: 3.5 },
};

/** Numbers for each cold-mirror move. Lengths in px, times in seconds. */
export const MOVE_RULES = {
  dash: { windup: 0.9, length: 480, half: 50, damage: 14, after: 0.3 },
  /**
   * The run-through: a dash, a turn on the spot, and a second dash `second` seconds later.
   * Both lanes show from the start. The second runs back past where the traveller stood,
   * `offset` px to one side, so which way to step is read off the picture.
   */
  dash2: { second: 0.7, offset: 95, length2: 400 },
  rootPatches: {
    windup: 0.95,
    radius: 105,
    damage: 6,
    hold: 1.0,
    /** Patches per phase (index = phase, clamped). */
    count: [2, 2, 3],
    spread: [150, 280],
    /** The patch stays as dull bramble, the Warden's own: it slows, and it snags a lash. */
    stay: 8,
    after: 0.2,
  },
  lash: { windup: 0.7, length: 420, half: 46, damage: 14, after: 0.2 },
  /** A ring of patches closing round the traveller, one place left empty, and one in the middle. */
  hedge: { windup: 1.1, ring: 200, places: 6, after: 0.2 },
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
  /** A wave from the Warden and a second across it, half a second behind; both show at once. */
  crossWave: { gap: 0.5, sideStart: 420 },
  /** `total`: the most Wicks one fight calls up (summons are finite). */
  summonWick: { time: 0.8, distance: 320, turn: (Math.PI * 7) / 18, total: 2 },
  shellUp: { time: 0.8 },
  slam: { windup: 1.0, radius: 230, damage: 20, after: 0.3 },
  /** Lobbed one at a time at where the traveller stands, `gap` seconds apart. */
  boulders: { windup: 1.0, radius: 115, damage: 16, count: 3, gap: 1.0, after: 0.2 },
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
  /** Three cones turning one way round, each a beat behind the last; all show at once. */
  sweep: { windup: 0.9, gap: 0.4, turn: Math.PI / 3 },
  /** `clear`: no ember lands nearer the Warden than this, so there is always a way in close. */
  embers: {
    windup: 0.95,
    radius: 100,
    damage: 12,
    count: 4,
    gap: 0.25,
    spread: 240,
    clear: 250,
    after: 0.2,
  },
  /** From the Warden through each Flit in turn, then on to where the traveller stands. */
  chain: { windup: 1.5, half: 32, damage: 16, links: 2, past: 160, after: 0.3 },
  bolt: { windup: 0.7, length: 620, half: 36, damage: 14, after: 0.2 },
  /** Two bolts in a V with the traveller in the middle: the safe place is between them. */
  fork: { windup: 0.8, spread: Math.PI / 11, clear: 44, after: 0.2 },
  /** `total`: the most times one fight calls flits (summons are finite). */
  summonFlits: { time: 0.7, count: 2, distance: 190, most: 2, total: 3 },
  /** The Ringwright's pairs: the second ring's part lands this long after the first's. */
  pair: { gap: 0.5 },
} as const;
