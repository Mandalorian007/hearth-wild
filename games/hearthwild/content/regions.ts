/**
 * Stage data for the road (game-design §3): three stages per region (two glades and the
 * Warden's ground) and two for the Ringworks (the yard and the Ringwright). Each region's stages
 * live in their own file under `regions/`, built with the helpers and types of `regions/kit.ts`;
 * this file gathers them and holds the one table of Light (`REGION_LIGHT`). The kit a traveller
 * carries is not stated here: it is whatever the hearth made (`rules/kit.ts`), and
 * `rules/campaign.ts` plays the whole game to prove every stage against it.
 */
import type { DestinationId, Stock } from '../rules/types';
import { REGIONS } from '../rules/types';
import { CINDER_STEPS } from './regions/cinder-steps';
import { GREENWAKE } from './regions/greenwake';
import { HIGH_DRAUGHT } from './regions/high-draught';
import type { StageDef } from './regions/kit';
import { LOW_FENS } from './regions/low-fens';
import { RINGWORKS } from './regions/ringworks';
import { SHALEFALL } from './regions/shalefall';
import { STORMFIELD } from './regions/stormfield';

export type {
  BrambleDef,
  CircleDef,
  EdgeKind,
  EncounterDef,
  ForkDef,
  FrontDef,
  GateDef,
  HintDef,
  NodeDef,
  NodeYield,
  Point,
  PropDef,
  PropKind,
  PulseDef,
  PulseKind,
  PulseShape,
  SpawnDef,
  StageDef,
  StoneDef,
  StoneSkin,
  StrayDef,
  WallDef,
} from './regions/kit';
export { REGION_NODES } from './regions/kit';

export const STAGES: Record<DestinationId, readonly StageDef[]> = {
  highDraught: HIGH_DRAUGHT,
  greenwake: GREENWAKE,
  lowFens: LOW_FENS,
  shalefall: SHALEFALL,
  cinderSteps: CINDER_STEPS,
  stormfield: STORMFIELD,
  ringworks: RINGWORKS,
};

/** Every stage in road order. */
export const ALL_STAGES: readonly StageDef[] = [...REGIONS, 'ringworks' as const].flatMap(
  (d) => STAGES[d],
);

export function stageById(id: string): StageDef | undefined {
  return ALL_STAGES.find((s) => s.id === id);
}

/** Everything there is to gather on the way to `destination`: the sum of its stage nodes. */
export function regionLoot(destination: DestinationId): Partial<Stock> {
  const loot: Partial<Stock> = {};
  for (const stage of STAGES[destination]) {
    for (const n of stage.nodes) loot[n.resource] = (loot[n.resource] ?? 0) + n.amount;
  }
  return loot;
}

/**
 * Light a whole expedition usually returns (the middle of what the bot brings home; the
 * campaign test holds the real figure to within a band of this). Used wherever the road
 * is not actually played.
 */
export const REGION_LIGHT: Record<DestinationId, number> = {
  highDraught: 28,
  greenwake: 36,
  lowFens: 43,
  shalefall: 39,
  cinderSteps: 43,
  stormfield: 56,
  ringworks: 43,
};
