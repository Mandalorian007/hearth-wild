/**
 * Facts for "what next?": what a plan still lacks, which keeper has no place to work, and
 * which gear can be made. The ledger and the homecoming report build their advice on these,
 * and the objective chip can too, so every voice in the game says the same true thing.
 */
import { GEAR, GEAR_DEFS } from '../../content/gear';
import { JOB_DEFS } from '../../content/keepers';
import {
  type BuildingId,
  type GearId,
  JOBS_OF_KEEPER,
  type KeeperId,
  RESOURCES,
  type ResourceId,
  type Stock,
} from '../types';
import { gearLock, planCost, planLock } from './actions';
import type { HearthState, LineRef } from './types';

/** What a cost still lacks from the store, by resource; null when the store can pay. */
export function shortfall(state: HearthState, cost: Partial<Stock>): Partial<Stock> | null {
  let lacks: Partial<Stock> | null = null;
  for (let i = 0; i < RESOURCES.length; i++) {
    const res = RESOURCES[i]!;
    const need = (cost[res] ?? 0) - state.stock[res];
    if (need <= 0) continue;
    lacks ??= {};
    lacks[res] = need;
  }
  return lacks;
}

/** What a new plan of this kind still lacks; null when the store can pay for it. */
export function planShortfall(state: HearthState, kind: BuildingId): Partial<Stock> | null {
  return shortfall(state, planCost(state, kind));
}

/** A plan of this kind is set down and not raised yet. */
export function planWaiting(state: HearthState, kind: BuildingId): boolean {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.kind === kind && !b.built) return true;
  }
  return false;
}

export interface WorkAdvice {
  keeper: KeeperId;
  building: BuildingId;
  /** What the plan still lacks; null when it can be set down now. */
  short: Partial<Stock> | null;
}

/**
 * Keepers with a job that has nowhere to happen: the building is not standing or set down,
 * and its plan can be chosen. In the order the keepers came home, one row per building.
 */
export function workAdvice(state: HearthState): WorkAdvice[] {
  const rows: WorkAdvice[] = [];
  for (const k of state.keepers) {
    for (const job of JOBS_OF_KEEPER[k.id]) {
      const site = JOB_DEFS[job].site;
      if (!site || rows.some((r) => r.building === site)) continue;
      if (state.buildings.some((b) => b.kind === site)) continue;
      if (planLock(state, site) !== null) continue;
      rows.push({ keeper: k.id, building: site, short: planShortfall(state, site) });
    }
  }
  return rows;
}

export interface GearAdvice {
  gear: GearId;
  /** The level the next step reaches. */
  level: number;
  maker: KeeperId | null;
  at: BuildingId;
  /** What the step still lacks; null when the store can pay. */
  short: Partial<Stock> | null;
  /** Why it cannot be asked for at all yet (maker or bench missing), else null. */
  locked: LineRef | null;
}

/**
 * The next step of every piece of gear that is not finished or already in the making, in
 * gear order. A row with `locked === null && short === null` can be asked for right now.
 */
export function gearAdvice(state: HearthState): GearAdvice[] {
  const rows: GearAdvice[] = [];
  for (const gear of GEAR) {
    const level = state.gear[gear];
    const def = GEAR_DEFS[gear][level];
    if (!def || state.gearQueue.some((j) => j.gear === gear)) continue;
    rows.push({
      gear,
      level: level + 1,
      maker: def.maker,
      at: def.at,
      short: shortfall(state, def.cost),
      locked: gearLock(state, gear),
    });
  }
  return rows;
}

/**
 * The first piece that could be started but for goods, and the first good it lacks: what the
 * chip names when there is nothing else to do about it at home (H-5).
 */
export function gearWaits(
  state: HearthState,
): { gear: GearId; level: number; res: ResourceId; short: number } | null {
  for (const g of gearAdvice(state)) {
    if (g.locked !== null || !g.short) continue;
    for (const res of RESOURCES) {
      const short = g.short[res] ?? 0;
      if (short > 0) return { gear: g.gear, level: g.level, res, short };
    }
  }
  return null;
}

/** Every piece is at its top level: nothing more is made at any bench (H-7). */
export function gearAllDone(state: HearthState): boolean {
  for (const gear of GEAR) if (state.gear[gear] < GEAR_DEFS[gear].length) return false;
  return true;
}

export type Suggestion =
  | { kind: 'setPlan'; keeper: KeeperId; building: BuildingId }
  | { kind: 'makeGear'; gear: GearId; level: number; at: BuildingId }
  | { kind: 'gatherForPlan'; keeper: KeeperId; building: BuildingId; short: Partial<Stock> }
  | { kind: 'gatherForGear'; gear: GearId; level: number; short: Partial<Stock> };

/**
 * What the hearth would have the traveller do for the road ahead, most useful first: set
 * down a work plan the store can pay for, ask for gear it can pay for, then what to gather
 * for the first plan and the first piece of gear that are short. Empty when all is in hand.
 */
export function suggest(state: HearthState): Suggestion[] {
  const out: Suggestion[] = [];
  const work = workAdvice(state);
  const gear = gearAdvice(state).filter((g) => g.locked === null);
  for (const w of work) {
    if (!w.short) out.push({ kind: 'setPlan', keeper: w.keeper, building: w.building });
  }
  for (const g of gear) {
    if (!g.short) out.push({ kind: 'makeGear', gear: g.gear, level: g.level, at: g.at });
  }
  const shortWork = work.find((w) => w.short);
  if (shortWork?.short) {
    out.push({
      kind: 'gatherForPlan',
      keeper: shortWork.keeper,
      building: shortWork.building,
      short: shortWork.short,
    });
  }
  const shortGear = gear.find((g) => g.short);
  if (shortGear?.short) {
    out.push({
      kind: 'gatherForGear',
      gear: shortGear.gear,
      level: shortGear.level,
      short: shortGear.short,
    });
  }
  return out;
}
