/**
 * Vocabulary shared by every workstream (contract C1, PM-owned).
 * Pure data and types: no engine, no DOM. Ask the PM before adding to it.
 */

export const ELEMENTS = ['wind', 'leaf', 'water', 'stone', 'fire', 'spark'] as const;
export type ElementId = (typeof ELEMENTS)[number];

export const KEEPERS = [
  'twigjack',
  'tumblemoss',
  'pailican',
  'grubble',
  'kilnback',
  'glimmoth',
] as const;
export type KeeperId = (typeof KEEPERS)[number];

export const BLESSINGS = [
  'galeStep',
  'rootSnare',
  'tideWall',
  'stoneSkin',
  'kilnBreath',
  'chainSpark',
] as const;
export type BlessingId = (typeof BLESSINGS)[number];

/** The six regions, in road order (pitch ch. 10). */
export const REGIONS = [
  'highDraught',
  'greenwake',
  'lowFens',
  'shalefall',
  'cinderSteps',
  'stormfield',
] as const;
export type RegionId = (typeof REGIONS)[number];
/** A place the road leads: a region or the finale. */
export type DestinationId = RegionId | 'ringworks';

export const RESOURCES = ['berries', 'wood', 'stone', 'fibre', 'ore', 'ingots', 'tonics'] as const;
export type ResourceId = (typeof RESOURCES)[number];
export type Stock = Record<ResourceId, number>;

export const BUILDINGS = [
  'nest',
  'storeShelf',
  'gardenBed',
  'sawmill',
  'still',
  'quarry',
  'forge',
  'dynamo',
  'mendingBench',
  'trough',
] as const;
export type BuildingId = (typeof BUILDINGS)[number];

export const JOBS = [
  'lumber',
  'planting',
  'gathering',
  'watering',
  'brewing',
  'quarrying',
  'building',
  'smelting',
  'kindling',
  'charging',
  'nightWatch',
] as const;
export type JobId = (typeof JOBS)[number];

/** Blessing tier, from the lending keeper's mastery (I, II, III). */
export type Tier = 1 | 2 | 3;

export const ELEMENT_OF_KEEPER: Record<KeeperId, ElementId> = {
  twigjack: 'wind',
  tumblemoss: 'leaf',
  pailican: 'water',
  grubble: 'stone',
  kilnback: 'fire',
  glimmoth: 'spark',
};

export const BLESSING_OF_KEEPER: Record<KeeperId, BlessingId> = {
  twigjack: 'galeStep',
  tumblemoss: 'rootSnare',
  pailican: 'tideWall',
  grubble: 'stoneSkin',
  kilnback: 'kilnBreath',
  glimmoth: 'chainSpark',
};

export const KEEPER_OF_BLESSING: Record<BlessingId, KeeperId> = {
  galeStep: 'twigjack',
  rootSnare: 'tumblemoss',
  tideWall: 'pailican',
  stoneSkin: 'grubble',
  kilnBreath: 'kilnback',
  chainSpark: 'glimmoth',
};

export const ELEMENT_OF_REGION: Record<RegionId, ElementId> = {
  highDraught: 'wind',
  greenwake: 'leaf',
  lowFens: 'water',
  shalefall: 'stone',
  cinderSteps: 'fire',
  stormfield: 'spark',
};

/** The keeper that comes home when a region's Warden is broken. */
export const KEEPER_OF_REGION: Record<RegionId, KeeperId> = {
  highDraught: 'twigjack',
  greenwake: 'tumblemoss',
  lowFens: 'pailican',
  shalefall: 'grubble',
  cinderSteps: 'kilnback',
  stormfield: 'glimmoth',
};

/**
 * The work each keeper can do (game-design §5). Twigjack has one job, its sawmill: nobody
 * hauls, because what a building makes is in the store as it is made (D-055).
 */
export const JOBS_OF_KEEPER: Record<KeeperId, readonly JobId[]> = {
  twigjack: ['lumber'],
  tumblemoss: ['planting', 'gathering'],
  pailican: ['watering', 'brewing'],
  grubble: ['quarrying', 'building'],
  kilnback: ['smelting', 'kindling'],
  glimmoth: ['charging', 'nightWatch'],
};

/** Most blessings a traveller can ever carry (slots open with Hearth rank, D-009). */
export const MAX_SLOTS = 4;

/** One carried blessing as combat sees it. */
export interface CarriedBlessing {
  blessing: BlessingId;
  /** Effective tier after dimming (a dimmed Tier II arrives here as 1). */
  tier: Tier;
  /** True when the lending keeper is hungry or unrested: shown dimmer everywhere. */
  dimmed: boolean;
}

/** Gear made at the hearth: the lantern staff, the cloak and the pack. */
export const GEAR = ['staff', 'cloak', 'pack'] as const;
export type GearId = (typeof GEAR)[number];

/**
 * What the hearth hands the traveller for an expedition (C2 → C3).
 * Built by `kitFromHearth(hearth, progress)` (rules/kit.ts); consumed by `createCombat`.
 */
export interface ExpeditionKit {
  /** Lantern flame capacity (base 100 + cloak). */
  maxFlame: number;
  /** Staff step: 0 untempered, 1 bound, 2–3 forge-lit I–II. */
  staffLevel: number;
  /** Carried blessings by slot; `null` is an open but empty slot. Length = open slots. */
  loadout: (CarriedBlessing | null)[];
  berries: number;
  tonics: number;
}

/** Seeded random source. State is a single number so it serialises with its owner. */
export interface Rng {
  seed: number;
}
