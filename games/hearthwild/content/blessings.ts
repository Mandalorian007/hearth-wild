/**
 * The traveller's own numbers and the six blessings at three tiers (game-design §3).
 * Data only: applied in `rules/combat`. Tier arrays are indexed by `tier - 1`.
 */
import type { BlessingId, ElementId, KeeperId } from '../rules/types';

type PerTier = readonly [number, number, number];

/** The traveller in the blight: movement, the lantern strike, the sidestep and the pack. */
export const TRAVELLER = {
  radius: 22,
  speed: 330,
  /** Move speed factor while a swing is in progress. */
  swingMoveFactor: 0.45,
  /** Three-swing combo: damage, total time and the moment the swing lands (seconds). */
  swings: [
    { damage: 12, duration: 0.28, hitAt: 0.09 },
    { damage: 12, duration: 0.28, hitAt: 0.09 },
    { damage: 20, duration: 0.42, hitAt: 0.14 },
  ],
  /** After a swing ends, how long the next one still continues the combo. */
  comboWindow: 0.45,
  /** Half of the 150° strike arc, radians. */
  strikeHalfArc: (Math.PI * 5) / 12,
  strikeReach: 140,
  /** The hearth's practice Hollow turns the swing within this range (the hearth scene reads it). */
  softAimRange: 230,
  /**
   * Auto-target: a strike turns to the best Hollow or Warden within `range` (edge distance),
   * anywhere around the traveller. "Best" is nearest, leaning toward where the player points
   * (`lean` px per radian away from the walk or aim direction), with the Warden preferred
   * (`warden` px closer than it is), and a stilled-soon companion or a frost-shielded Hollow
   * put behind anything that can be hurt.
   */
  autoAim: { range: 250, lean: 45, warden: 170, companion: 90, shielded: 220 },
  /**
   * The step-in: a swing at a target just out of reach carries the traveller toward it, so a
   * strike that looks as if it should land does. At most `distance` px, ending `stop` px
   * short of the staff's full reach, travelled at `speed` px/s before the swing lands.
   */
  stepIn: { distance: 130, stop: 28, speed: 1500 },
  /** How far the third swing of a combo knocks a small Hollow back, px. */
  knock: 40,
  /** Strike damage factor by `ExpeditionKit.staffLevel` (0 untempered … 3 forge-lit II). */
  staffDamage: [1, 1.15, 1.35, 1.55],
  sidestep: { distance: 220, duration: 0.18, invulnerable: 0.25, cooldown: 0.7 },
  /** Mercy after a hit lands: no second hit for this long. */
  hurtMercy: 0.45,
  berry: { flame: 30, over: 1.5 },
  tonic: { flame: 60, over: 1.5, strikeBonus: 0.2, buff: 20 },
  /** A tonic is chosen over a berry when at least this much flame is missing. */
  tonicWhenMissing: 60,
  /** Flame returned by each Hollow broken. */
  flamePerBreak: 3,
  /** The hearth's gather time at a node, and how close you must stand (the hearth scene reads it). */
  gather: { hold: 0.5, reach: 90 },
  /**
   * Gathering in the blight: a press picks at once and holding keeps picking as you walk (the
   * hearth's rule), from this close.
   */
  stageGather: { reach: 125 },
  /** Hold-to-return-the-ring time (Cinder Steps), and reach. */
  returnRing: { hold: 1.2, reach: 130 },
} as const;

export interface BlessingMeta {
  id: BlessingId;
  element: ElementId;
  keeper: KeeperId;
  /** Seconds before it can be cast again. */
  cooldown: number;
}

export const BLESSING_META: Record<BlessingId, BlessingMeta> = {
  galeStep: { id: 'galeStep', element: 'wind', keeper: 'twigjack', cooldown: 4 },
  rootSnare: { id: 'rootSnare', element: 'leaf', keeper: 'tumblemoss', cooldown: 10 },
  tideWall: { id: 'tideWall', element: 'water', keeper: 'pailican', cooldown: 8 },
  stoneSkin: { id: 'stoneSkin', element: 'stone', keeper: 'grubble', cooldown: 12 },
  kilnBreath: { id: 'kilnBreath', element: 'fire', keeper: 'kilnback', cooldown: 9 },
  chainSpark: { id: 'chainSpark', element: 'spark', keeper: 'glimmoth', cooldown: 7 },
};

/** How long the lending keeper's echo stands behind the traveller after a cast. */
export const ECHO_SECONDS = 0.6;

export const GALE_STEP = {
  distance: 420,
  duration: 0.22,
  /** Half-width of the cut along the dash. */
  half: 48,
  damage: [18, 26, 36] as PerTier,
  /** From this tier the dash leaves a gale that slows Hollows. */
  galeFromTier: 3,
  galeSeconds: 2.5,
  galeSlow: 0.45,
} as const;

export const ROOT_SNARE = {
  radius: 260,
  seconds: [2.5, 3.5, 4.5] as PerTier,
  /** Extra strike damage against a rooted Hollow. */
  strikeBonus: 0.25,
  /** Wardens shake roots off faster: fraction of the duration they are held. */
  wardenFactor: 0.4,
} as const;

export const TIDE_WALL = {
  /** Half of the 320 px wave width. */
  half: 160,
  travel: 520,
  speed: 1100,
  push: 240,
  damage: [10, 16, 24] as PerTier,
  soakSeconds: 5,
  /** Soaked Hollows move this much slower. */
  soakSlow: 0.3,
  /** Wardens and companions are pushed this fraction of the distance. */
  heavyPushFactor: 0.35,
} as const;

export const STONE_SKIN = {
  hits: [1, 2, 3] as PerTier,
  seconds: 12,
  /** From this tier the shell staggers nearby Hollows when it cracks. */
  staggerFromTier: 2,
  staggerRadius: 240,
  staggerSeconds: 1.2,
} as const;

export const KILN_BREATH = {
  /** Half of the 90° cone, radians. */
  half: Math.PI / 4,
  reach: 300,
  damage: [30, 44, 60] as PerTier,
  burnPerSecond: 4,
  burnSeconds: 3,
} as const;

export const CHAIN_SPARK = {
  range: 420,
  jumpRange: 320,
  /** Extra Hollows the bolt jumps to after the first. */
  jumps: [3, 4, 5] as PerTier,
  damage: [16, 22, 30] as PerTier,
  soakedFactor: 2,
} as const;

/** Status numbers shared by blessings and the cold mirrors the Wardens use. */
export const STATUS = {
  /** Move speed factor for a soaked or slowed traveller. */
  travellerSlow: 0.65,
  /** Move speed factor inside brambles. */
  brambleSlow: 0.3,
  /** Burning ground and a burning traveller tick at this interval. */
  burnTick: 0.5,
} as const;
