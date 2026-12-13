/**
 * Hearth numbers (rules-hearth): time, light, rank, the Hollow's cold, the meadow grid and its wild
 * nodes. What the road hands out is in content/regions.ts (`REGION_NODES`, `REGION_LIGHT`).
 * Data only.
 */
import type { ResourceId } from '../rules/types';

export const HEARTH = {
  /** One full day at home, in sim seconds (game-design §5: about 5 minutes). */
  daySeconds: 300,
  /** The sim advances in fixed ticks of this many seconds. */
  tickSeconds: 1,
  /** Fractions of the day: work until dusk, supper until night, sleep until dawn. */
  duskAt: 0.6,
  nightAt: 0.7,
  /** When a Hollow may test the light, and when it has gone again. */
  hollowAt: 0.82,
  hollowGoneAt: 0.92,
  /** A keeper that worked through the night sleeps until this fraction of the next day. */
  napUntil: 0.3,
  /** The one lamp-lit night shift ends here; then that keeper sleeps too. */
  nightShiftUntil: 0.85,
  /** A new hearth starts in the late afternoon ("A hearth at dusk"). */
  startAt: 0.5,
  /** `simulateAway` brings the traveller home mid-morning, with the keepers at work. */
  arriveAt: 0.2,

  /** Chance that a Hollow tests the light on a given night (once a keeper lives here). */
  hollowChance: 0.65,

  /** Warm circle around the hearthstone, in world px: at level 1, and more for each level (D-049). */
  warmBase: 700,
  warmPerRank: 80,
  /** Extra radius at full kindling (Kilnback). */
  warmKindle: 280,
  /** Kindling gained per work day of kindling, and lost per day always. */
  kindlePerDay: 2.5,
  kindleDecayPerDay: 0.6,

  /**
   * A Hollow that reaches a making building outside the light leaves it cold: this share of a
   * work day of what it makes (at its level, at least one of each) is lost, the next it makes.
   * A quarter day: 3 wood at a sawmill, 1 berry at a bed, 1 tonic, 2 stone and 1 ore, 2 ingots.
   */
  snuffShare: 0.25,
  /** The traveller's hands (how long a pick takes and from how near is in content/gather.ts). */
  handGather: 2,
  /** Effort per second the traveller adds while holding E at a building site. */
  travellerBuildRate: 2,
  /** Effort per second the traveller adds while holding E at a bench where gear is being made. */
  travellerCraftRate: 2,
  /** Fewer berries than this for the road and the hearth says so before the traveller leaves. */
  fewBerries: 3,
  /** Grubble on the building job raises plans this many times faster. */
  builderMult: 3,
  /** A hungry or unrested keeper works at this pace. */
  uncaredPace: 0.5,

  /** Stock the keepers keep in mind when choosing work. */
  woodTarget: 40,
  fibreTarget: 8,
  tonicTarget: 6,
  /** Berries Pailican leaves in the store for supper before brewing. */
  brewReserve: 12,

  /** Base lantern flame; the cloak adds to it. */
  baseFlame: 100,
  /** An auto keeper keeps its work unless another need beats it by this much. */
  switchMargin: 0.15,
} as const;

/** The placement grid: square cells around the hearthstone at the origin (world px = cell × `cell`). */
export const GRID = {
  cell: 150,
  minX: -12,
  maxX: 12,
  minY: -7,
  maxY: 7,
} as const;

/** Cells kept clear around the hearthstone (top-left cell + size). */
export const HEARTHSTONE_CLEARING = { x: -2, y: -2, w: 4, h: 4 } as const;
/**
 * The road south, worn pale from the hearthstone to the sign (scenes/hearth drawGround): the
 * cell columns it runs through, from row `y0` down. Nothing is built on it.
 */
export const ROAD_CELLS = { x0: -1, x1: 0, y0: 1 } as const;
/** Where the store that comes with the hearth stands. */
export const STORE_SPOT = { x: 2, y: -1 } as const;

export interface WildNodeDef {
  id: number;
  res: ResourceId;
  /** Grid cell (1×1). */
  x: number;
  y: number;
  max: number;
  /** Units regrown per day. */
  regrowPerDay: number;
}

/** Berry bushes, deadwood, loose stone and reeds for hand gathering (game-design §5). */
export const WILD_NODES: readonly WildNodeDef[] = [
  { id: 0, res: 'berries', x: -5, y: -3, max: 5, regrowPerDay: 2 },
  { id: 1, res: 'berries', x: 5, y: 3, max: 5, regrowPerDay: 2 },
  { id: 2, res: 'berries', x: -3, y: 5, max: 5, regrowPerDay: 2 },
  { id: 3, res: 'wood', x: 7, y: -4, max: 5, regrowPerDay: 2 },
  { id: 4, res: 'wood', x: -8, y: 2, max: 5, regrowPerDay: 2 },
  { id: 5, res: 'stone', x: 8, y: 4, max: 4, regrowPerDay: 1 },
  { id: 6, res: 'stone', x: -7, y: -5, max: 4, regrowPerDay: 1 },
  { id: 7, res: 'fibre', x: 4, y: -6, max: 4, regrowPerDay: 2 },
  { id: 8, res: 'fibre', x: -4, y: 6, max: 4, regrowPerDay: 2 },
];

/** Warmth from each source; rank is a threshold on the total (game-design §5 "Hearth rank"). */
export const WARMTH = {
  perLight: 1,
  perKeeper: 20,
  /** Per level of each building raised (the store's first level came with the hearth). */
  perBuildingLevel: 10,
  /** Per mastery step above Apprentice. */
  perMastery: 15,
  /** Per gear step made at the hearth. */
  perGearLevel: 5,
} as const;

/** `RANK_AT[i]` is the warmth needed for rank `i + 1`. */
export const RANK_AT: readonly number[] = [0, 60, 150, 280, 400, 500, 640, 800];

/** Ranks that open blessing slots 2, 3 and 4 (D-009). Slot 1 opens with the first keeper. */
export const SLOT_RANKS: readonly number[] = [2, 4, 6];

/** Hearth days an expedition takes (game-design §5). */
export const AWAY_DAYS = { expedition: 2, fell: 1 } as const;
