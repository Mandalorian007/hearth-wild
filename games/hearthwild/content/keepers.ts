/** Keepers and their work (rules-hearth). Data only. */
import type { BuildingId, JobId, KeeperId, ResourceId, Stock } from '../rules/types';

export interface KeeperDef {
  /** Berries eaten at supper (big keepers eat 2). */
  appetite: number;
  /** Plans that unlock when this keeper comes home. */
  unlocks: readonly BuildingId[];
  /** Works through the night by nature and sleeps in the morning instead. */
  nocturnal: boolean;
}

export const KEEPER_DEFS: Record<KeeperId, KeeperDef> = {
  twigjack: { appetite: 1, unlocks: ['sawmill'], nocturnal: false },
  tumblemoss: { appetite: 1, unlocks: ['gardenBed'], nocturnal: false },
  pailican: { appetite: 1, unlocks: ['still'], nocturnal: false },
  grubble: { appetite: 2, unlocks: ['quarry'], nocturnal: false },
  kilnback: { appetite: 2, unlocks: ['forge'], nocturnal: true },
  glimmoth: { appetite: 1, unlocks: ['dynamo', 'mendingBench'], nocturnal: true },
};

export interface JobDef {
  /** The building this work happens at, if any. */
  site: BuildingId | null;
  /** Goods made per full work day at a level 1 site, left waiting at the site. */
  outputs: readonly { res: ResourceId; perDay: number }[];
  /** Taken from the store for each unit of the first output. */
  inputs: Partial<Stock>;
  /** How much the hearth wants this done, 0..1 (see rules/hearth/keepers.ts for the cases). */
  need: number;
  /** A lower need used when the job is less pressing (stock is high, the fire is banked…). */
  needLow: number;
}

export const JOB_DEFS: Record<JobId, JobDef> = {
  hauling: { site: null, outputs: [], inputs: {}, need: 1, needLow: 0.5 },
  lumber: {
    site: 'sawmill',
    outputs: [{ res: 'wood', perDay: 16 }],
    inputs: {},
    need: 0.6,
    needLow: 0.35,
  },
  planting: {
    site: 'gardenBed',
    outputs: [{ res: 'berries', perDay: 4 }],
    inputs: {},
    need: 0.8,
    needLow: 0.8,
  },
  gathering: {
    site: null,
    outputs: [{ res: 'berries', perDay: 7 }],
    inputs: {},
    need: 0.96,
    needLow: 0.4,
  },
  watering: { site: 'gardenBed', outputs: [], inputs: {}, need: 0.7, needLow: 0.7 },
  brewing: {
    site: 'still',
    outputs: [{ res: 'tonics', perDay: 4 }],
    inputs: { berries: 3 },
    need: 0.9,
    needLow: 0.9,
  },
  quarrying: {
    site: 'quarry',
    outputs: [
      { res: 'stone', perDay: 7 },
      { res: 'ore', perDay: 4 },
    ],
    inputs: {},
    need: 0.6,
    needLow: 0.6,
  },
  building: { site: null, outputs: [], inputs: {}, need: 1, needLow: 1 },
  smelting: {
    site: 'forge',
    // Kilnback smelts through the night (0.3 of a day): about 4 ingots a night.
    outputs: [{ res: 'ingots', perDay: 8 }],
    inputs: { ore: 2 },
    need: 0.9,
    needLow: 0.5,
  },
  kindling: { site: null, outputs: [], inputs: {}, need: 0.6, needLow: 0.2 },
  charging: { site: 'dynamo', outputs: [], inputs: {}, need: 0.8, needLow: 0.8 },
  nightWatch: { site: null, outputs: [], inputs: {}, need: 0.6, needLow: 0.6 },
};

/** How much an auto keeper wants to help raise a waiting plan, and to finish queued gear. */
export const RAISE_NEED = 0.75;
export const CRAFT_NEED = 0.95;

/**
 * Fetching loose goods: a hauler with nothing to carry from worksites walks out to the
 * deadwood and loose stone in the meadow and brings a little back. It is the last thing a
 * keeper chooses (below every other need), and slow next to the traveller's hands: `load`
 * goods per round trip of two `legSeconds`, against two goods per pick by hand.
 */
export const FORAGE = {
  need: 0.3,
  legSeconds: 10,
  load: 2,
  res: ['wood', 'stone'] as readonly ResourceId[],
} as const;

/** Dynamo charge gained per work day of charging at level 1 (one night of lamps costs 1). */
export const CHARGE_PER_DAY = 1.5;

/** Skill is counted in good work days; these open Tier II and Tier III. */
export const SKILL = {
  tier2: 4,
  tier3: 10,
  /** Seconds of useful work in a day for it to count. */
  minWorkSeconds: 60,
  /** A hungry or unrested keeper learns at this rate. */
  uncaredRate: 0.5,
} as const;
