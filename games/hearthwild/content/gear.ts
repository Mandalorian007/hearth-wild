/** Gear made at the hearth: lantern staff, cloak, pack (rules-hearth). Data only. */
import type { BuildingId, GearId, KeeperId, Stock } from '../rules/types';

// `GearId` lives with the other shared ids in rules/types.ts; re-exported so nothing breaks.
export { GEAR, type GearId } from '../rules/types';

export interface GearLevelDef {
  cost: Partial<Stock>;
  /** Seconds of work to finish, at one effort a second. */
  effort: number;
  /**
   * Who makes it faster, and the bench it is made at. Both must be at the hearth to start it.
   * `null`: nobody is needed (the first staff, bound at the store's workbench in the opening).
   */
  maker: KeeperId | null;
  at: BuildingId;
  /** Level the `at` building must have reached. */
  atLevel: number;
  /** What the step is worth: staff step, flame added by the cloak, pack size. */
  value: number;
}

/** `GEAR_DEFS[gear][level - 1]` is the step that reaches `level`. Level 0 is what you set out with. */
export const GEAR_DEFS: Record<GearId, readonly GearLevelDef[]> = {
  // 1 bound staff (the workbench at the store, there from the first day: wood only and nobody
  // needed, so it is started in the opening and ready at the first homecoming, D-049.5),
  // 2–3 forge-lit I–II (ingots, tempered at the forge).
  // There is no forge-lit III: the forge only comes home after the Cinder Steps, so a third
  // tempering could never be finished before the last page (economy, proven in campaign.test).
  staff: [
    { cost: { wood: 6 }, effort: 60, maker: null, at: 'storeShelf', atLevel: 1, value: 1 },
    {
      cost: { ingots: 4, wood: 4 },
      effort: 80,
      maker: 'kilnback',
      at: 'forge',
      atLevel: 1,
      value: 2,
    },
    { cost: { ingots: 8 }, effort: 130, maker: 'kilnback', at: 'forge', atLevel: 1, value: 3 },
  ],
  // 1 travelling cloak, 2–3 mosswoven I–II.
  cloak: [
    { cost: { fibre: 6 }, effort: 60, maker: 'tumblemoss', at: 'gardenBed', atLevel: 1, value: 20 },
    {
      cost: { fibre: 10, berries: 6 },
      effort: 90,
      maker: 'tumblemoss',
      at: 'gardenBed',
      atLevel: 1,
      value: 40,
    },
    {
      cost: { fibre: 14, tonics: 2 },
      effort: 120,
      maker: 'tumblemoss',
      at: 'gardenBed',
      atLevel: 1,
      value: 60,
    },
  ],
  // Bigger packs come with the store shelf's levels.
  pack: [
    {
      cost: { wood: 8, fibre: 6 },
      effort: 45,
      maker: 'twigjack',
      at: 'storeShelf',
      atLevel: 2,
      value: 6,
    },
    {
      cost: { wood: 6, fibre: 8, berries: 20 },
      effort: 60,
      maker: 'twigjack',
      at: 'storeShelf',
      atLevel: 3,
      value: 8,
    },
  ],
};

/** Pack size with no upgrade (game-design §3). */
export const BASE_PACK = 4;

/**
 * The bench you start and leave (D-049.5, docs/design/gear-and-craft.md §2). A started piece
 * gains `rate` effort every second on its own, day and night, at home or away; its maker adds
 * its own pace on top. Starting one is a short hold: a confirm, never labour.
 */
export const BENCH = {
  /** Effort a second a bench puts into its piece with nobody at it. */
  rate: 0.5,
  /** Seconds the traveller holds to start a piece. */
  startHoldSeconds: 1,
} as const;
