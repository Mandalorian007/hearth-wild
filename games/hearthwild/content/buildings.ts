/** Buildings and plans (rules-hearth). Data only. */
import type { BuildingId, Stock } from '../rules/types';

export interface UpgradeDef {
  cost: Partial<Stock>;
  /** Keeper-seconds of work to raise it. */
  effort: number;
  /** Hearth rank needed (D-009: ranks unlock upgrades). */
  rank: number;
}

export interface BuildingDef {
  /** Footprint in grid cells. */
  w: number;
  h: number;
  cost: Partial<Stock>;
  /** Keeper-seconds of work to raise it. */
  effort: number;
  /**
   * Hearth rank needed for the 1st, 2nd, 3rd… of this kind; its length is how many may stand.
   * Every workshop stands once and is made better by its levels (the garden bed too: it was
   * three beds once). Nests are the exception: one per keeper at home.
   */
  rankFor: readonly number[];
  /** Unlocks at this hearth rank instead of with a keeper. */
  unlockRank?: number;
  /** Goods that can wait here before work stops, at level 1. */
  siteCap: number;
  /** Levels above 1, in order. */
  upgrades: readonly UpgradeDef[];
  /** Output (or capacity) multiplier per level, index = level - 1. */
  levelMult: readonly number[];
}

export const BUILDING_DEFS: Record<BuildingId, BuildingDef> = {
  nest: {
    w: 1,
    h: 1,
    cost: { wood: 4 },
    effort: 20,
    rankFor: [1],
    siteCap: 0,
    upgrades: [],
    levelMult: [1],
  },
  storeShelf: {
    w: 2,
    h: 2,
    cost: {},
    effort: 0,
    rankFor: [1],
    siteCap: 0,
    upgrades: [
      { cost: { wood: 10, stone: 8 }, effort: 60, rank: 3 },
      { cost: { wood: 14, stone: 12 }, effort: 90, rank: 4 },
    ],
    levelMult: [1, 2, 3.5],
  },
  gardenBed: {
    w: 2,
    h: 2,
    cost: { wood: 6, fibre: 4 },
    effort: 40,
    rankFor: [1],
    siteCap: 24,
    upgrades: [
      // Level 2 costs what a second bed did. Level 3 costs 26 goods, where the third bed and
      // its one level cost 28, more of them stone and fibre than wood. Twice, then three and a
      // half times, the berries: two beds, then three with one built up, as the hearth kept them.
      { cost: { wood: 6, fibre: 4 }, effort: 40, rank: 2 },
      { cost: { wood: 8, stone: 8, fibre: 10 }, effort: 90, rank: 4 },
    ],
    levelMult: [1, 2, 3.5],
  },
  sawmill: {
    w: 3,
    h: 2,
    cost: { wood: 12, stone: 6 },
    effort: 60,
    rankFor: [1],
    siteCap: 24,
    upgrades: [{ cost: { wood: 10, stone: 8 }, effort: 70, rank: 3 }],
    levelMult: [1, 1.5],
  },
  still: {
    w: 2,
    h: 2,
    cost: { wood: 10, stone: 6, fibre: 4 },
    effort: 50,
    rankFor: [1],
    siteCap: 12,
    upgrades: [{ cost: { wood: 10, stone: 10, fibre: 6 }, effort: 60, rank: 4 }],
    levelMult: [1, 1.5],
  },
  quarry: {
    w: 3,
    h: 2,
    cost: { wood: 14, stone: 8 },
    effort: 70,
    rankFor: [1],
    siteCap: 24,
    upgrades: [{ cost: { wood: 16, stone: 14 }, effort: 80, rank: 5 }],
    levelMult: [1, 1.5],
  },
  forge: {
    w: 3,
    h: 2,
    cost: { stone: 16, ore: 6, wood: 8 },
    effort: 80,
    rankFor: [1],
    siteCap: 16,
    upgrades: [{ cost: { stone: 20, ingots: 8 }, effort: 90, rank: 6 }],
    levelMult: [1, 1.5],
  },
  dynamo: {
    w: 2,
    h: 2,
    cost: { ingots: 10, stone: 12, wood: 6 },
    effort: 80,
    rankFor: [1],
    siteCap: 0,
    upgrades: [{ cost: { ingots: 12, stone: 12 }, effort: 90, rank: 7 }],
    // Level 2 holds two nights of lamplight and charges faster.
    levelMult: [1, 2],
  },
  mendingBench: {
    w: 2,
    h: 2,
    cost: { ingots: 8, wood: 10, fibre: 6 },
    effort: 60,
    rankFor: [1],
    siteCap: 0,
    upgrades: [],
    levelMult: [1],
  },
  trough: {
    w: 2,
    h: 1,
    cost: { wood: 8, stone: 8 },
    effort: 40,
    rankFor: [3],
    unlockRank: 3,
    siteCap: 0,
    upgrades: [],
    levelMult: [1],
  },
};

/** Goods of each kind the store holds per shelf level 1 (× `levelMult`). Hauling stops at the cap. */
export const STORE_CAP = 80;
/** Keepers learn this much faster once a trough stands. */
export const TROUGH_SKILL_MULT = 1.25;
