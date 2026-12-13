/**
 * What to do next at home (hearth-scene): the one objective on the chip, worked out from the
 * hearth's state so it is always true. Pure; the scene turns a `Goal` into words and a place.
 *
 * The first visit runs the fixed beat sheet (game-design §6); after that the goal is whatever
 * the hearth most needs from the traveller before the road.
 */
import { HEARTH } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import { REGION_NODES } from '../../content/regions';
import {
  availablePlans,
  blessingStatus,
  craftAt,
  gearRows,
  type HearthState,
  hungerShort,
  type LedgerRow,
  ledgerRows,
  nestOf,
  openSlots,
  packCapacity,
  packRoom,
  planCost,
  planLock,
  suggest,
  topUpRoom,
  underWork,
  waitingTotal,
} from '../../rules/hearth';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type BuildingId,
  type DestinationId,
  type GearId,
  JOBS_OF_KEEPER,
  type KeeperId,
  REGIONS,
  RESOURCES,
  type RegionId,
  type ResourceId,
} from '../../rules/types';

/** The first visit, in order. */
export const TUTORIAL_STEPS = [
  'carryFlame',
  'lightHearthstone',
  'pickBerries',
  'strikeHollow',
  'takeRoad',
] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

export type Goal =
  | { step: 'carryFlame' | 'lightHearthstone' | 'strikeHollow' }
  | { step: 'pickBerries'; have: number; need: number }
  | { step: 'placePlan'; building: BuildingId }
  | { step: 'raisePlan'; building: BuildingId; uid: number }
  | { step: 'openPlans'; keeper: KeeperId }
  | { step: 'gatherFor'; building: BuildingId; res: ResourceId; short: number }
  | { step: 'chooseBlessing' }
  | { step: 'carryBlessing'; blessing: BlessingId }
  | { step: 'fillPack' }
  | { step: 'feed'; keeper: KeeperId; from: 'pack' | 'bush' }
  | { step: 'pickForPack' }
  | { step: 'openLedger' }
  | { step: 'buildWork'; building: BuildingId; keeper: KeeperId }
  | { step: 'makeGear'; gear: GearId; level: number; at: BuildingId }
  | { step: 'helpRaise'; building: BuildingId; uid: number }
  | { step: 'helpGear'; gear: GearId; level: number; uid: number }
  | { step: 'gatherForGear'; gear: GearId; level: number; res: ResourceId; short: number }
  | { step: 'haul'; uid: number }
  /**
   * `res`: a plan waits on goods the meadow has none of (`short` more, for `building`), so the
   * chip can name the good and the road that has it. null when no plan waits.
   */
  | {
      step: 'takeRoad';
      working: boolean;
      building: BuildingId | null;
      res: ResourceId | null;
      short: number;
    }
  /** `whole`: nothing is left to set down, raise or upgrade, so the chip stops asking. */
  | {
      step: 'rest';
      whole: boolean;
      building: BuildingId | null;
      res: ResourceId | null;
      short: number;
    }
  | { step: 'stay' };

export type GoalStep = Goal['step'];

/** What the scene knows that the hearth state does not. */
export interface GuideView {
  /** A plan is being carried. */
  placing: BuildingId | null;
  /** The hearthstone panel is open. */
  atHearthstone: boolean;
  /** The ledger has been opened this visit. */
  ledgerSeen: boolean;
  /** There is still a road to take. */
  roadAhead: boolean;
  /** The ledger's rows, when the caller has them already (so they are not worked out twice). */
  rows?: readonly LedgerRow[];
}

/** How many berries the first visit asks for: two handfuls, or what the pack holds. */
export function berriesWanted(packSize: number, handful: number): number {
  return Math.max(1, Math.min(packSize, handful * 2));
}

/** The first keeper with no nest standing or going up for it, or null. */
export function keeperWithoutNest(state: HearthState): KeeperId | null {
  let spare = 0;
  for (const b of state.buildings) if (b.kind === 'nest' && b.owner === null) spare++;
  for (const k of state.keepers) {
    if (nestOf(state, k.id)) continue;
    if (spare > 0) {
      spare--;
      continue;
    }
    return k.id;
  }
  return null;
}

/** The first blessing a keeper lends that is not carried, when a slot stands empty; else null. */
export function blessingToCarry(state: HearthState): BlessingId | null {
  const open = openSlots(state);
  let empty = false;
  for (let i = 0; i < open; i++) if (!state.loadout[i]) empty = true;
  if (!empty) return null;
  for (const k of state.keepers) {
    const b = BLESSING_OF_KEEPER[k.id];
    if (!state.loadout.includes(b) && blessingStatus(state, k.id)) return b;
  }
  return null;
}

/** The first keeper that went hungry and has not eaten since, or null. */
export function hungryKeeper(state: HearthState): KeeperId | null {
  for (const k of state.keepers) if (!k.fed) return k.id;
  return null;
}

/**
 * A plan only the traveller's hands will finish: a nest (short, and a keeper waits on it), or
 * any plan no keeper will raise. Keepers raise by day whatever else they do, so a plan one of
 * them will raise is not asked for: the chip names something else, and the site says how long.
 */
function planWantingHands(state: HearthState): { kind: BuildingId; uid: number } | null {
  for (const b of state.buildings) {
    if (b.built || !underWork(b)) continue;
    if (b.kind === 'nest' || !someoneRaises(state, b.uid)) return { kind: b.kind, uid: b.uid };
  }
  return null;
}

/** A keeper is raising this plan, or is free to (unpinned; Grubble only on its building job). */
function someoneRaises(state: HearthState, uid: number): boolean {
  for (const k of state.keepers) {
    if (k.site === uid && (k.activity === 'raise' || k.job === 'building')) return true;
    if (!k.pin && k.id !== 'grubble') return true;
  }
  return false;
}

/** A plan a keeper is already raising: hands still make it go faster. */
function planBeingRaised(state: HearthState): { kind: BuildingId; uid: number } | null {
  for (const b of state.buildings) {
    if (!b.built && underWork(b)) return { kind: b.kind, uid: b.uid };
  }
  return null;
}

/** How many berries and tonics the road wants in the pack: a few, or what the pack holds. */
export function packWanted(state: HearthState): number {
  return Math.min(HEARTH.fewBerries, packCapacity(state));
}

/** The pack is lighter than the road wants. */
export function packLight(state: HearthState): boolean {
  return state.pack.berries + state.pack.tonics < packWanted(state);
}

/** Anything is going up or being made, so there is work that carries on. */
export function workUnderWay(state: HearthState): boolean {
  if (state.keepers.length === 0) return false;
  return state.gearQueue.length > 0 || state.buildings.some((b) => underWork(b));
}

/**
 * The work building the hearth lacks: a place one of the keepers at home could work, with
 * none standing or going up, whose plan can be set down now. `short` says what the store
 * still lacks for it (null when it can be paid for).
 */
export function workPlanLacking(state: HearthState): {
  building: BuildingId;
  keeper: KeeperId;
  short: { res: ResourceId; short: number } | null;
} | null {
  for (const k of state.keepers) {
    for (const job of JOBS_OF_KEEPER[k.id]) {
      const site = JOB_DEFS[job].site;
      if (!site || state.buildings.some((b) => b.kind === site)) continue;
      if (!state.plans.includes(site) || planLock(state, site) !== null) continue;
      return { building: site, keeper: k.id, short: shortFor(state, site) };
    }
  }
  return null;
}

/** Gear the hearth can make right now: paid for, its maker and bench at home. */
export function gearToMake(
  state: HearthState,
): { gear: GearId; level: number; at: BuildingId } | null {
  for (const row of gearRows(state)) {
    const next = row.next;
    if (next?.affordable && next.locked === null) {
      return { gear: row.gear, level: next.level, at: next.at };
    }
  }
  return null;
}

/** What a plan still lacks, or null when the store can pay for it. */
export function shortFor(
  state: HearthState,
  kind: BuildingId,
): { res: ResourceId; short: number } | null {
  const cost = planCost(state, kind);
  for (const res of RESOURCES) {
    const need = cost[res] ?? 0;
    if (need > state.stock[res]) return { res, short: need - state.stock[res] };
  }
  return null;
}

/**
 * A plan or an upgrade that could be set down but for goods: the first on the build list, and
 * the first good it is short of. null when every open row can be paid for (or none is open).
 */
export function planWaiting(
  state: HearthState,
): { building: BuildingId; res: ResourceId; short: number } | null {
  for (const row of availablePlans(state)) {
    if (row.locked || row.affordable) continue;
    for (const res of RESOURCES) {
      const need = row.cost[res] ?? 0;
      if (need > state.stock[res]) {
        return { building: row.kind, res, short: need - state.stock[res] };
      }
    }
  }
  return null;
}

/**
 * The hearth is whole: keepers at home, and nothing left to set down, raise, upgrade or make
 * (a row still locked by the hearth's level counts as left).
 */
export function hearthWhole(state: HearthState): boolean {
  if (state.keepers.length === 0 || state.gearQueue.length > 0) return false;
  if (state.buildings.some((b) => underWork(b))) return false;
  return availablePlans(state).length === 0;
}

/**
 * Where the road has a good: the road ahead when its glades grow it, else the first freed
 * region that does (walked again). null when no road in reach has any.
 */
export function roadWith(
  res: ResourceId,
  ahead: DestinationId | null,
  freed: readonly string[],
): { region: RegionId; again: boolean } | null {
  const has = (r: RegionId): boolean => REGION_NODES[r].some((n) => n[0] === res);
  for (const r of REGIONS) if (r === ahead && has(r)) return { region: r, again: false };
  for (const r of REGIONS) if (freed.includes(r) && has(r)) return { region: r, again: true };
  return null;
}

/** Goods waiting at a worksite before the chip asks the traveller to carry them. */
const HAUL_WORTH = 4;

/** The goal once the first visit is behind the traveller. */
export function nextGoal(state: HearthState, view: GuideView): Goal {
  if (view.placing) return { step: 'placePlan', building: view.placing };

  const site = planWantingHands(state);
  if (site) return { step: 'raisePlan', building: site.kind, uid: site.uid };

  const homeless = keeperWithoutNest(state);
  if (homeless && planLock(state, 'nest') === null) {
    const short = shortFor(state, 'nest');
    if (!short) return { step: 'openPlans', keeper: homeless };
    if (state.nodes.some((n) => n.res === short.res)) {
      return { step: 'gatherFor', building: 'nest', res: short.res, short: short.short };
    }
  }

  // A keeper that went hungry eats the moment the store holds its supper: say how.
  const hungry = hungryKeeper(state);
  if (hungry) {
    const lack = hungerShort(state);
    if (lack > 0 && state.pack.berries > 0) return { step: 'feed', keeper: hungry, from: 'pack' };
    if (state.nodes.some((n) => n.res === 'berries' && n.amount >= 1)) {
      return { step: 'feed', keeper: hungry, from: 'bush' };
    }
  }

  const blessing = blessingToCarry(state);
  if (blessing) {
    return view.atHearthstone ? { step: 'carryBlessing', blessing } : { step: 'chooseBlessing' };
  }

  if (!view.ledgerSeen && (view.rows ?? ledgerRows(state)).some((r) => r.fix !== null)) {
    return { step: 'openLedger' };
  }

  // What the road will want, as the ledger and the morning page say it (rules/hearth advice):
  // a place for every keeper to work, and gear, while the store can pay for them.
  const advice = suggest(state);
  for (const a of advice) {
    if (a.kind === 'setPlan') return { step: 'buildWork', building: a.building, keeper: a.keeper };
  }
  for (const a of advice) {
    if (a.kind === 'makeGear') return { step: 'makeGear', gear: a.gear, level: a.level, at: a.at };
  }

  // Something to do while work is under way, which finishes without the traveller: carry,
  // fill the pack, gather for the next plan; only then lend a hand.
  for (const b of state.buildings) {
    // Not from a bench making gear: there E helps the gear along (scenes/hearth/world.ts).
    if (
      b.built &&
      b.kind !== 'storeShelf' &&
      waitingTotal(b) >= HAUL_WORTH &&
      !craftAt(state, b.uid)
    ) {
      return { step: 'haul', uid: b.uid };
    }
  }

  // A fuller pack before setting out: from the store while it has food, else a few by hand.
  if (view.roadAhead && packRoom(state) > 0) {
    if (topUpRoom(state) > 0) return { step: 'fillPack' };
    if (packLight(state) && state.nodes.some((n) => n.res === 'berries' && n.amount >= 1)) {
      return { step: 'pickForPack' };
    }
  }

  // Nothing can be set down or asked for: gather what the next plan, then the next gear, lacks.
  for (const a of advice) {
    if (a.kind !== 'gatherForPlan' && a.kind !== 'gatherForGear') continue;
    const lack = firstToGather(state, a.short);
    if (!lack) continue;
    if (a.kind === 'gatherForPlan') {
      return { step: 'gatherFor', building: a.building, res: lack.res, short: lack.short };
    }
    return { step: 'gatherForGear', gear: a.gear, level: a.level, ...lack };
  }

  const raising = planBeingRaised(state);
  if (raising) return { step: 'helpRaise', building: raising.kind, uid: raising.uid };
  const making = gearBeingMade(state);
  if (making) return { step: 'helpGear', ...making };

  // Nothing at home to do. A plan waiting on goods the meadow has none of is named, so the
  // chip can say which road has them; a hearth with nothing left to build says so.
  const working = workUnderWay(state);
  const wait = planWaiting(state);
  const building = wait?.building ?? null;
  const res = wait?.res ?? null;
  const short = wait?.short ?? 0;
  if (view.roadAhead) return { step: 'takeRoad', working, building, res, short };
  if (state.keepers.length === 0) return { step: 'stay' };
  return { step: 'rest', whole: wait === null && hearthWhole(state), building, res, short };
}

/** Gear in the making at a bench: hands there make it go faster. */
function gearBeingMade(state: HearthState): { gear: GearId; level: number; uid: number } | null {
  for (const b of state.buildings) {
    const job = b.built ? craftAt(state, b.uid) : null;
    if (job) return { gear: job.gear, level: job.toLevel, uid: b.uid };
  }
  return null;
}

/** The first lacking resource the meadow has something of right now, or null. */
function firstToGather(
  state: HearthState,
  short: Partial<Record<ResourceId, number>>,
): { res: ResourceId; short: number } | null {
  for (const res of RESOURCES) {
    const n = short[res] ?? 0;
    if (n > 0 && state.nodes.some((node) => node.res === res && node.amount >= 1)) {
      return { res, short: n };
    }
  }
  return null;
}

/** Two goals say the same thing (so the chip is not rewritten every tick). */
export function sameGoal(a: Goal | null, b: Goal): boolean {
  if (!a || a.step !== b.step) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  for (const key in y) if (x[key] !== y[key]) return false;
  return true;
}
