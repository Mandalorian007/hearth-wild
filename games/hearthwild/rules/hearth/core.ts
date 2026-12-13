/** Shared pieces of the hearth sim: creation, the grid, light, stock, rank, raising. */
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { GEAR } from '../../content/gear';
import {
  GRID,
  HEARTH,
  HEARTHSTONE_CLEARING,
  RANK_AT,
  ROAD_CELLS,
  SLOT_RANKS,
  STORE_SPOT,
  WARMTH,
  WILD_NODES,
} from '../../content/hearth';
import { SKILL } from '../../content/keepers';
import type { HearthLineId, LineParams } from '../../content/lines/hearth';
import { createRng } from '../rng';
import {
  type BuildingId,
  type KeeperId,
  MAX_SLOTS,
  RESOURCES,
  type ResourceId,
  type Stock,
  type Tier,
} from '../types';
import type { BuildingState, HearthState, KeeperState, No, Phase } from './types';

export const DAY = HEARTH.daySeconds;
/** Seconds of daylight work in a day; job rates are per this. */
export const WORK_DAY = HEARTH.daySeconds * HEARTH.duskAt;

export function zeroStock(): Stock {
  return { berries: 0, wood: 0, stone: 0, fibre: 0, ore: 0, ingots: 0, tonics: 0 };
}

export function no(reason: HearthLineId, params: LineParams = {}): No {
  return { ok: false, reason, params };
}

function newBuilding(uid: number, kind: BuildingId, x: number, y: number): BuildingState {
  return {
    uid,
    kind,
    x,
    y,
    level: 1,
    built: false,
    upgrading: false,
    progress: 0,
    waiting: zeroStock(),
    acc: [0, 0],
    batch: false,
    charge: 0,
    owner: null,
    paid: {},
  };
}

/** A new hearth: a dark hearthstone, the store, the wild nodes, and nobody home yet. */
export function createHearth(seed: number): HearthState {
  const store = newBuilding(1, 'storeShelf', STORE_SPOT.x, STORE_SPOT.y);
  store.built = true;
  return {
    version: 1,
    rng: createRng(seed),
    day: 1,
    time: Math.round(DAY * HEARTH.startAt),
    acc: 0,
    stock: zeroStock(),
    seen: [],
    keepers: [],
    buildings: [store],
    nextUid: 2,
    nodes: WILD_NODES.map((n) => ({
      id: n.id,
      res: n.res,
      x: n.x,
      y: n.y,
      amount: n.max,
      max: n.max,
      regrow: 0,
    })),
    plans: [],
    loadout: Array.from({ length: MAX_SLOTS }, () => null),
    gear: { staff: 0, cloak: 0, pack: 0 },
    gearQueue: [],
    pack: { berries: 0, tonics: 0 },
    light: 0,
    rank: 1,
    slots: 0,
    kindle: 0,
    lampsLit: false,
    nightShift: null,
    hollow: null,
    news: [],
    events: [],
    tally: {
      into: zeroStock(),
      out: zeroStock(),
      made: zeroStock(),
      taken: zeroStock(),
      snuffed: zeroStock(),
    },
  };
}

export function addBuilding(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
): BuildingState {
  const b = newBuilding(state.nextUid++, kind, x, y);
  state.buildings.push(b);
  return b;
}

// ── Time ─────────────────────────────────────────────────────────────────────────────

/** Fraction of the day gone, 0 = dawn. */
export function dayFraction(state: HearthState): number {
  return state.time / DAY;
}

export function phaseOf(state: HearthState): Phase {
  const t = dayFraction(state);
  return t < HEARTH.duskAt ? 'day' : t < HEARTH.nightAt ? 'dusk' : 'night';
}

// ── Lookups ──────────────────────────────────────────────────────────────────────────

export function keeperOf(state: HearthState, id: KeeperId): KeeperState | null {
  const keepers = state.keepers;
  for (let i = 0; i < keepers.length; i++) {
    const k = keepers[i]!;
    if (k.id === id) return k;
  }
  return null;
}

export function buildingOf(state: HearthState, uid: number): BuildingState | null {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.uid === uid) return b;
  }
  return null;
}

/** The first raised building of a kind. */
export function firstBuilt(state: HearthState, kind: BuildingId): BuildingState | null {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.kind === kind && b.built) return b;
  }
  return null;
}

export function countOf(state: HearthState, kind: BuildingId): number {
  const buildings = state.buildings;
  let n = 0;
  for (let i = 0; i < buildings.length; i++) if (buildings[i]!.kind === kind) n++;
  return n;
}

export function nestOf(state: HearthState, keeper: KeeperId): BuildingState | null {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.kind === 'nest' && b.built && b.owner === keeper) return b;
  }
  return null;
}

// ── Stock ────────────────────────────────────────────────────────────────────────────

export function canPay(stock: Stock, cost: Partial<Stock>): boolean {
  for (let i = 0; i < RESOURCES.length; i++) {
    const res = RESOURCES[i]!;
    if ((cost[res] ?? 0) > stock[res]) return false;
  }
  return true;
}

function markSeenRes(state: HearthState, res: ResourceId): void {
  if (!state.seen.includes(res)) state.seen.push(res);
}

/** Put goods in the store. */
export function putIn(state: HearthState, res: ResourceId, n: number): void {
  if (n <= 0) return;
  state.stock[res] += n;
  state.tally.into[res] += n;
  markSeenRes(state, res);
}

/** Take goods out of the store. The caller has checked they are there. */
export function takeOut(state: HearthState, res: ResourceId, n: number): void {
  if (n <= 0) return;
  state.stock[res] -= n;
  state.tally.out[res] += n;
}

export function pay(state: HearthState, cost: Partial<Stock>): void {
  for (const res of RESOURCES) takeOut(state, res, cost[res] ?? 0);
}

export function refund(state: HearthState, cost: Partial<Stock>): void {
  for (const res of RESOURCES) putIn(state, res, cost[res] ?? 0);
}

/** What the store holds of each resource named in a cost. */
export function haveFor(state: HearthState, cost: Partial<Stock>): Partial<Stock> {
  const have: Partial<Stock> = {};
  for (const res of RESOURCES) if (cost[res] !== undefined) have[res] = state.stock[res];
  return have;
}

/** How many of each resource the store shelf holds before keepers stop hauling to it. */
export function storeCapacity(state: HearthState): number {
  const store = firstBuilt(state, 'storeShelf');
  return STORE_CAP * (store ? BUILDING_DEFS.storeShelf.levelMult[store.level - 1]! : 1);
}

export function storeRoom(state: HearthState, res: ResourceId): number {
  return Math.max(0, storeCapacity(state) - state.stock[res]);
}

// ── Worksites ────────────────────────────────────────────────────────────────────────

export function levelMult(b: BuildingState): number {
  return BUILDING_DEFS[b.kind].levelMult[b.level - 1] ?? 1;
}

export function waitingTotal(b: BuildingState): number {
  const waiting = b.waiting;
  let n = 0;
  for (let i = 0; i < RESOURCES.length; i++) n += waiting[RESOURCES[i]!];
  return n;
}

export function siteCap(b: BuildingState): number {
  return Math.round(BUILDING_DEFS[b.kind].siteCap * levelMult(b));
}

export function siteFull(b: BuildingState): boolean {
  return waitingTotal(b) >= siteCap(b);
}

/** Leave one made thing waiting at the site. */
export function leaveAtSite(state: HearthState, b: BuildingState, res: ResourceId): void {
  b.waiting[res] += 1;
  state.tally.made[res] += 1;
}

// ── The grid and the light ───────────────────────────────────────────────────────────

/** World position (px, hearthstone at the origin) of the middle of a building. */
export function buildingCentre(b: { kind: BuildingId; x: number; y: number }): {
  x: number;
  y: number;
} {
  const def = BUILDING_DEFS[b.kind];
  return { x: (b.x + def.w / 2) * GRID.cell, y: (b.y + def.h / 2) * GRID.cell };
}

function overlaps(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

/** Radius of the warm circle (px) at a hearth level, with `kindle` 0..1 of Kilnback's kindling. */
export function radiusAt(rank: number, kindle = 0): number {
  return HEARTH.warmBase + HEARTH.warmPerRank * (rank - 1) + HEARTH.warmKindle * kindle;
}

/** Radius of the hearthstone's own warm circle (px): rank and kindling widen it. */
export function warmRadius(state: HearthState): number {
  return radiusAt(state.rank, state.kindle);
}

/** Whether a spot's middle is inside the hearthstone's circle (lamps not counted). */
export function inHearthLight(
  state: HearthState,
  b: { kind: BuildingId; x: number; y: number },
): boolean {
  const c = buildingCentre(b);
  return Math.hypot(c.x, c.y) <= warmRadius(state);
}

/** Whether a building stands in warm light right now (lit lamps cover everything built). */
export function isLit(state: HearthState, b: BuildingState): boolean {
  return state.lampsLit || inHearthLight(state, b);
}

/**
 * Whether a plan's footprint fits with its top-left cell at (x, y). `lit` says whether the
 * spot is inside the hearthstone's own light: outside is allowed, and is what a Hollow tests.
 * `ignoreUid` is a building that does not count as in the way (the one being moved).
 */
export function canPlace(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
  ignoreUid = -1,
): { ok: true; lit: boolean } | No {
  const { w, h } = BUILDING_DEFS[kind];
  if (!Number.isInteger(x) || !Number.isInteger(y)) return no('no.bounds');
  if (x < GRID.minX || y < GRID.minY || x + w - 1 > GRID.maxX || y + h - 1 > GRID.maxY) {
    return no('no.bounds');
  }
  const c = HEARTHSTONE_CLEARING;
  if (overlaps(x, y, w, h, c.x, c.y, c.w, c.h)) return no('no.hearthstone');
  const road = ROAD_CELLS;
  if (x <= road.x1 && x + w - 1 >= road.x0 && y + h - 1 >= road.y0) return no('no.road');
  for (const b of state.buildings) {
    if (b.uid === ignoreUid) continue;
    const d = BUILDING_DEFS[b.kind];
    if (overlaps(x, y, w, h, b.x, b.y, d.w, d.h)) return no('no.blocked');
  }
  for (const n of state.nodes) if (overlaps(x, y, w, h, n.x, n.y, 1, 1)) return no('no.blocked');
  return { ok: true, lit: inHearthLight(state, { kind, x, y }) };
}

// ── Mastery, warmth and rank ─────────────────────────────────────────────────────────

export function tierOfSkill(skill: number): Tier {
  return skill >= SKILL.tier3 ? 3 : skill >= SKILL.tier2 ? 2 : 1;
}

/** Warmth: light returned, keepers at home, buildings raised, mastery, gear. */
export function warmth(state: HearthState): number {
  const { buildings, keepers } = state;
  let w = state.light * WARMTH.perLight + keepers.length * WARMTH.perKeeper;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (!b.built) continue;
    w += WARMTH.perBuildingLevel * (b.kind === 'storeShelf' ? b.level - 1 : b.level);
  }
  for (let i = 0; i < keepers.length; i++) {
    w += WARMTH.perMastery * (tierOfSkill(keepers[i]!.skill) - 1);
  }
  for (let i = 0; i < GEAR.length; i++) w += WARMTH.perGearLevel * state.gear[GEAR[i]!];
  return w;
}

export function rankForWarmth(w: number): number {
  let rank = 1;
  for (let i = 1; i < RANK_AT.length; i++) if (w >= RANK_AT[i]!) rank = i + 1;
  return rank;
}

export function slotsFor(keepers: number, rank: number): number {
  if (keepers === 0) return 0;
  let slots = 1;
  for (const r of SLOT_RANKS) if (rank >= r) slots++;
  return Math.min(MAX_SLOTS, slots);
}

export function unlockPlan(state: HearthState, plan: BuildingId): void {
  if (state.plans.includes(plan)) return;
  state.plans.push(plan);
  state.events.push({ type: 'planUnlocked', plan });
  state.news.push({ id: 'new.plan', params: { building: plan } });
}

/** Notice a rise in rank or slots after anything that adds warmth. Rank never falls. */
export function refreshRank(state: HearthState): void {
  const rank = rankForWarmth(warmth(state));
  while (state.rank < rank) {
    state.rank++;
    state.events.push({ type: 'rankRose', rank: state.rank });
    state.news.push({ id: 'new.rank', params: { rank: state.rank } });
    for (const [kind, def] of Object.entries(BUILDING_DEFS)) {
      if (def.unlockRank === state.rank) unlockPlan(state, kind as BuildingId);
    }
  }
  const slots = slotsFor(state.keepers.length, state.rank);
  while (state.slots < slots) {
    state.slots++;
    state.events.push({ type: 'slotOpened', slots: state.slots });
    state.news.push({ id: 'new.slot', params: { slots: state.slots } });
  }
}

// ── Raising plans and upgrades ───────────────────────────────────────────────────────

/** A plan being raised, or an upgrade being built up. */
export function underWork(b: BuildingState): boolean {
  return !b.built || b.upgrading;
}

/** Effort the work in hand needs in total. */
export function effortOf(b: BuildingState): number {
  const def = BUILDING_DEFS[b.kind];
  return b.built ? (def.upgrades[b.level - 1]?.effort ?? 0) : def.effort;
}

export function firstUnderWork(state: HearthState): BuildingState | null {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (underWork(b)) return b;
  }
  return null;
}

/** Add effort to a site; finishes it when the effort is met. */
export function contribute(state: HearthState, b: BuildingState, amount: number): void {
  if (!underWork(b)) return;
  b.progress += amount;
  if (b.progress < effortOf(b)) return;
  b.progress = 0;
  if (!b.built) {
    b.built = true;
    if (b.kind === 'nest') {
      for (const k of state.keepers) {
        if (!nestOf(state, k.id)) {
          b.owner = k.id;
          break;
        }
      }
    }
    state.events.push({ type: 'built', uid: b.uid, kind: b.kind });
  } else {
    b.upgrading = false;
    b.level++;
    state.events.push({ type: 'upgraded', uid: b.uid, kind: b.kind, level: b.level });
  }
  refreshRank(state);
}
