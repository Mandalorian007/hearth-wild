/** Read-only views of the hearth for the HUD, panels and the expedition. */
import { BUILDING_DEFS } from '../../content/buildings';
import { GEAR, GEAR_DEFS } from '../../content/gear';
import { GRID, HEARTH, HEARTHSTONE_CLEARING, RANK_AT, ROAD_CELLS } from '../../content/hearth';
import { JOB_DEFS, SKILL } from '../../content/keepers';
import {
  BLESSING_OF_KEEPER,
  type BuildingId,
  type CarriedBlessing,
  type ExpeditionKit,
  JOBS_OF_KEEPER,
  KEEPER_OF_BLESSING,
  type KeeperId,
  RESOURCES,
} from '../types';
import { gearLock, planCost, planLock, upgradeLock } from './actions';
import { planShortfall, planWaiting } from './advice';
import {
  buildingCentre,
  buildingOf,
  canPay,
  canPlace,
  effortOf,
  firstBuilt,
  haveFor,
  inHearthLight,
  keeperOf,
  nestOf,
  radiusAt,
  storeCapacity,
  tierOfSkill,
  underWork,
  warmth,
} from './core';
import { fetchingLoose, gearJobFor, paceOf } from './keepers';
import type {
  BlessingStatus,
  BuildingState,
  GearRow,
  HearthState,
  KeeperState,
  LedgerRow,
  LineRef,
  NewsItem,
  PlanRow,
  StockChip,
} from './types';

const ref = (id: LineRef['id'], params: LineRef['params'] = {}): LineRef => ({ id, params });

/** "Hearth Lv N". */
export function hearthRank(state: HearthState): number {
  return state.rank;
}

/** Warmth now, and the warmth the next rank needs (null at the top). */
export function warmthProgress(state: HearthState): { warmth: number; next: number | null } {
  return { warmth: warmth(state), next: RANK_AT[state.rank] ?? null };
}

/** How many blessings can be carried: 1 with the first keeper, then ranks 2, 4, 6 (D-009). */
export function openSlots(state: HearthState): number {
  return state.slots;
}

/**
 * A keeper's blessing as it stands: tier from mastery, dimmed one tier (never below I)
 * while the keeper is hungry or unrested, unless a mending bench made it whole at dawn.
 * Null if that keeper is not at the hearth.
 */
export function blessingStatus(state: HearthState, keeper: KeeperId): BlessingStatus | null {
  const k = keeperOf(state, keeper);
  if (!k) return null;
  const tier = tierOfSkill(k.skill);
  const reason = !k.fed ? 'hungry' : !k.rested ? 'tired' : null;
  const mended = reason !== null && k.mended === true;
  const dimmed = reason !== null && !mended;
  return {
    blessing: BLESSING_OF_KEEPER[keeper],
    tier,
    effectiveTier: dimmed && tier > 1 ? ((tier - 1) as 1 | 2) : tier,
    dimmed,
    reason,
    mended,
  };
}

/** What the hearth hands the traveller for an expedition (C1). */
export function expeditionKit(state: HearthState): ExpeditionKit {
  const loadout: (CarriedBlessing | null)[] = [];
  for (let i = 0; i < state.slots; i++) {
    const blessing = state.loadout[i] ?? null;
    const status = blessing ? blessingStatus(state, KEEPER_OF_BLESSING[blessing]) : null;
    loadout.push(
      blessing && status ? { blessing, tier: status.effectiveTier, dimmed: status.dimmed } : null,
    );
  }
  const cloak = state.gear.cloak > 0 ? GEAR_DEFS.cloak[state.gear.cloak - 1]!.value : 0;
  return {
    maxFlame: HEARTH.baseFlame + cloak,
    staffLevel: state.gear.staff,
    loadout,
    berries: state.pack.berries,
    tonics: state.pack.tonics,
  };
}

function skillProgress(k: KeeperState): number {
  if (k.skill >= SKILL.tier3) return 1;
  if (k.skill >= SKILL.tier2) return (k.skill - SKILL.tier2) / (SKILL.tier3 - SKILL.tier2);
  return k.skill / SKILL.tier2;
}

function doingOf(state: HearthState, k: KeeperState): LineRef {
  const site = k.site >= 0 ? buildingOf(state, k.site) : null;
  switch (k.activity) {
    case 'work':
      if (k.job === 'building') return ref('doing.building', { building: site?.kind ?? 'nest' });
      if (fetchingLoose(k)) return ref('doing.foraging');
      return ref(`doing.${k.job!}`);
    case 'raise':
      return ref('doing.raising', { building: site?.kind ?? 'nest' });
    case 'craft': {
      const job = state.gearQueue.find((j) => GEAR_DEFS[j.gear][j.toLevel - 1]!.maker === k.id);
      return ref('doing.crafting', { gear: job?.gear ?? 'staff', level: job?.toLevel ?? 1 });
    }
    case 'supper':
      return ref('doing.supper');
    case 'sleep':
      return ref(nestOf(state, k.id) ? 'doing.sleeping' : 'doing.sleepingRough');
    case 'idle':
      return ref('doing.idle');
  }
}

/** The advice for a keeper whose job has no building: set it down, gather for it, or raise it. */
function planFix(state: HearthState, building: BuildingId): LineRef {
  if (planWaiting(state, building)) return ref('fix.raise', { building });
  const short = planShortfall(state, building);
  return short ? ref('fix.planShort', { building, ...short }) : ref('fix.plan', { building });
}

function stateOf(state: HearthState, k: KeeperState): { state: LineRef; fix: LineRef | null } {
  if (!k.fed) return { state: ref('state.hungry'), fix: ref('fix.food') };
  if (!k.rested) return { state: ref('state.tired'), fix: ref('fix.nest') };
  if (k.blocked === 'needsOre') return { state: ref('state.needsOre'), fix: ref('fix.ore') };
  if (k.blocked === 'needsBerries') {
    return { state: ref('state.needsBerries'), fix: ref('fix.berries') };
  }
  // Fetching loose goods is only a stopgap: still say what would give the keeper real work.
  const stopgap = fetchingLoose(k);
  if (k.activity === 'idle' || stopgap) {
    const label = ref(stopgap ? 'state.working' : 'state.idle');
    if (k.blocked === 'siteFull') return { state: ref('state.siteFull'), fix: ref('fix.haul') };
    if (k.blocked === 'storeFull') {
      return { state: ref('state.siteFull'), fix: ref('fix.storeFull') };
    }
    const site = k.blockedJob ? JOB_DEFS[k.blockedJob].site : null;
    if (k.blocked === 'noBuilding' && site) {
      // Its building is the thing to do, so it is not "nothing to do": it is waiting for
      // that building, and a hauler forages meanwhile.
      return {
        state: ref(stopgap ? 'state.foraging' : 'state.waiting', { building: site }),
        fix: planFix(state, site),
      };
    }
    if (stopgap) return { state: label, fix: null };
    if (k.pin) return { state: label, fix: ref('fix.unpin', { job: k.pin }) };
    return { state: label, fix: null };
  }
  if (k.activity === 'sleep' || k.activity === 'supper') {
    return { state: ref('state.content'), fix: null };
  }
  return { state: ref('state.working'), fix: null };
}

/** The hearth ledger: one row per keeper, in the order they came home (pitch ch. 4). */
export function ledgerRows(state: HearthState): LedgerRow[] {
  return state.keepers.map((k) => ({
    keeper: k.id,
    doing: doingOf(state, k),
    ...stateOf(state, k),
    jobs: JOBS_OF_KEEPER[k.id],
    pin: k.pin,
    blessing: blessingStatus(state, k.id)!,
    skillProgress: skillProgress(k),
  }));
}

/**
 * The build list: every unlocked plan that can still be set down, then the next level of
 * each standing building. Each row carries cost, what the store has, and why it is locked.
 */
export function availablePlans(state: HearthState): PlanRow[] {
  const rows: PlanRow[] = [];
  for (const kind of state.plans) {
    const lock = planLock(state, kind);
    if (lock && lock.id !== 'no.rank') continue;
    const cost = planCost(state, kind);
    const def = BUILDING_DEFS[kind];
    rows.push({
      kind,
      upgradeOf: -1,
      level: 1,
      cost,
      have: haveFor(state, cost),
      affordable: canPay(state.stock, cost),
      locked: lock,
      w: def.w,
      h: def.h,
    });
  }
  for (const b of state.buildings) {
    const def = BUILDING_DEFS[b.kind];
    const up = def.upgrades[b.level - 1];
    if (!b.built || b.upgrading || !up) continue;
    rows.push({
      kind: b.kind,
      upgradeOf: b.uid,
      level: b.level + 1,
      cost: up.cost,
      have: haveFor(state, up.cost),
      affordable: canPay(state.stock, up.cost),
      locked: upgradeLock(state, b.uid),
      w: def.w,
      h: def.h,
    });
  }
  return rows;
}

/** The forge / workbench panel: each piece of gear, its next step, and any step in the making. */
export function gearRows(state: HearthState): GearRow[] {
  return GEAR.map((gear) => {
    const level = state.gear[gear];
    const queued = state.gearQueue.find((j) => j.gear === gear);
    const def = GEAR_DEFS[gear][queued ? queued.toLevel - 1 : level];
    return {
      gear,
      level,
      next:
        def && !queued
          ? {
              level: level + 1,
              cost: def.cost,
              have: haveFor(state, def.cost),
              affordable: canPay(state.stock, def.cost),
              maker: def.maker,
              at: def.at,
              locked: gearLock(state, gear),
            }
          : null,
      progress: queued && def ? Math.min(1, queued.progress / def.effort) : null,
    };
  });
}

/** Stockpile chips: only the goods the store has ever held, in store order. */
export function stockChips(state: HearthState): StockChip[] {
  const cap = storeCapacity(state);
  const chips: StockChip[] = [];
  for (const res of RESOURCES) {
    if (!state.seen.includes(res)) continue;
    let waiting = 0;
    for (const b of state.buildings) waiting += b.waiting[res];
    chips.push({ res, n: state.stock[res], cap, waiting });
  }
  return chips;
}

/** What is new since the last `markSeen`: plans, slots, ranks, tiers. */
export function whatsNew(state: HearthState): readonly NewsItem[] {
  return state.news;
}

/** World position (px, hearthstone at the origin) a keeper is headed for. */
export function keeperTargetPos(state: HearthState, keeper: KeeperId): { x: number; y: number } {
  const k = keeperOf(state, keeper);
  if (!k || k.target.place === 'hearth') return { x: 0, y: 0 };
  if (k.target.place === 'wild') {
    const n = state.nodes.find((node) => node.id === k.target.uid);
    return n ? { x: (n.x + 0.5) * GRID.cell, y: (n.y + 0.5) * GRID.cell } : { x: 0, y: 0 };
  }
  const b = buildingOf(state, k.target.uid);
  return b ? buildingCentre(b) : { x: 0, y: 0 };
}

/** Raised buildings whose middle is outside the hearthstone's own circle (dark without lamps). */
export function buildingsOutsideLight(state: HearthState): BuildingState[] {
  return state.buildings.filter(
    (b) => b.built && b.kind !== 'storeShelf' && !inHearthLight(state, b),
  );
}

/**
 * The free spot nearest the hearthstone where a plan fits. The nearest is lit whenever any
 * free spot is. A default for the ghost outline, and what the story tests use. Null if the
 * meadow is full. `ignoreUid` is a building being moved.
 */
export function suggestSpot(
  state: HearthState,
  kind: BuildingId,
  ignoreUid = -1,
): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let y = GRID.minY; y <= GRID.maxY; y++) {
    for (let x = GRID.minX; x <= GRID.maxX; x++) {
      if (!canPlace(state, kind, x, y, ignoreUid).ok) continue;
      const c = buildingCentre({ kind, x, y });
      const d = Math.hypot(c.x, c.y);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  }
  return best;
}

/**
 * The free, lit spot nearest to where a plan is being held (top-left cell `x`, `y`): the
 * "there" of "or put it there". Null when no free place is in the light.
 */
export function nearestLitSpot(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
  ignoreUid = -1,
): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let cy = GRID.minY; cy <= GRID.maxY; cy++) {
    for (let cx = GRID.minX; cx <= GRID.maxX; cx++) {
      const d = (cx - x) * (cx - x) + (cy - y) * (cy - y);
      if (d >= bestD) continue;
      const fits = canPlace(state, kind, cx, cy, ignoreUid);
      if (!fits.ok || !fits.lit) continue;
      bestD = d;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

// ── Room in the light ─────────────────────────────────────────────────────────────────────────

/** The highest hearth level there is. */
export const TOP_RANK = RANK_AT.length;

/** Whether the middle of a grid cell is inside a circle of `radius` px round the hearthstone. */
export function cellLit(x: number, y: number, radius: number): boolean {
  const cx = (x + 0.5) * GRID.cell;
  const cy = (y + 0.5) * GRID.cell;
  return cx * cx + cy * cy <= radius * radius;
}

/** Whether a grid cell is free ground: on the meadow, off the hearthstone's clearing, the road, every building and every wild patch. */
function cellFree(state: HearthState, x: number, y: number): boolean {
  const c = HEARTHSTONE_CLEARING;
  if (x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) return false;
  if (x >= ROAD_CELLS.x0 && x <= ROAD_CELLS.x1 && y >= ROAD_CELLS.y0) return false;
  for (const b of state.buildings) {
    const d = BUILDING_DEFS[b.kind];
    if (x >= b.x && x < b.x + d.w && y >= b.y && y < b.y + d.h) return false;
  }
  for (const n of state.nodes) if (n.x === x && n.y === y) return false;
  return true;
}

/** Cells whose middle is inside a circle of `radius` px, free or not. */
export function litCells(radius: number): number {
  let n = 0;
  for (let y = GRID.minY; y <= GRID.maxY; y++) {
    for (let x = GRID.minX; x <= GRID.maxX; x++) if (cellLit(x, y, radius)) n++;
  }
  return n;
}

/**
 * Free cells in the light as the meadow stands, at hearth level `rank` (this level unless
 * given). Kindling counts as it is now.
 */
export function freeLitCells(state: HearthState, rank: number = state.rank): number {
  const r = radiusAt(rank, state.kindle);
  let n = 0;
  for (let y = GRID.minY; y <= GRID.maxY; y++) {
    for (let x = GRID.minX; x <= GRID.maxX; x++) {
      if (cellLit(x, y, r) && cellFree(state, x, y)) n++;
    }
  }
  return n;
}

/** How many more cells the light holds at level `to` than at level `from` (free or not). */
export function cellsGained(state: HearthState, from: number, to: number): number {
  return litCells(radiusAt(to, state.kindle)) - litCells(radiusAt(from, state.kindle));
}

/**
 * "Room for {n} more buildings": the free lit cells gained from level `from` to level `to`
 * with the meadow as it stands, in 2 by 2 buildings, rounded down.
 */
export function roomGained(state: HearthState, from: number, to: number): number {
  return Math.max(0, Math.floor((freeLitCells(state, to) - freeLitCells(state, from)) / 4));
}

/**
 * "Raise the hearth to level {n}": the first level above this one whose own circle (kindling
 * not counted: it is lent) holds the middle of a plan held at (x, y). Null when it is in the
 * light already at this level's own radius, or when no level reaches it.
 */
export function levelThatLights(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
): number | null {
  const c = buildingCentre({ kind, x, y });
  const d = Math.hypot(c.x, c.y);
  if (d <= radiusAt(state.rank)) return null;
  for (let rank = state.rank + 1; rank <= TOP_RANK; rank++) {
    if (d <= radiusAt(rank)) return rank;
  }
  return null;
}

// ── How long the work at a site or bench has left ─────────────────────────────────────────────

/** Effort per second the keepers put into a building site right now. */
export function siteHelpers(state: HearthState, uid: number): number {
  let rate = 0;
  for (const k of state.keepers) {
    if (k.site !== uid) continue;
    if (k.activity === 'raise') rate += paceOf(k);
    else if (k.activity === 'work' && k.job === 'building') rate += paceOf(k) * HEARTH.builderMult;
  }
  return rate;
}

/** Effort per second the keepers put into the gear being made at a bench right now. */
export function craftHelpers(state: HearthState, uid: number): number {
  let rate = 0;
  for (const k of state.keepers) {
    if (k.activity !== 'craft') continue;
    const gear = gearJobFor(state, k);
    if (gear && gear.site.uid === uid) rate += paceOf(k);
  }
  return rate;
}

/**
 * Whole seconds of work left at a site, at today's pace: the keepers on it, and the traveller's
 * hands if `helping`. -1 when nobody is at it, so it would never finish.
 */
export function siteSecondsLeft(state: HearthState, uid: number, helping: boolean): number {
  const b = buildingOf(state, uid);
  if (!b || !underWork(b)) return 0;
  const rate = siteHelpers(state, uid) + (helping ? HEARTH.travellerBuildRate : 0);
  return secondsAt(effortOf(b) - b.progress, rate);
}

/** Whole seconds left on the gear at a bench, as `siteSecondsLeft`. 0 when none is being made. */
export function craftSecondsLeft(state: HearthState, uid: number, helping: boolean): number {
  for (const job of state.gearQueue) {
    const def = GEAR_DEFS[job.gear][job.toLevel - 1]!;
    const site = firstBuilt(state, def.at);
    if (!site || site.uid !== uid || !keeperOf(state, def.maker)) continue;
    const rate = craftHelpers(state, uid) + (helping ? HEARTH.travellerCraftRate : 0);
    return secondsAt(def.effort - job.progress, rate);
  }
  return 0;
}

function secondsAt(left: number, rate: number): number {
  if (left <= 0) return 0;
  if (rate <= 0) return -1;
  return Math.max(1, Math.ceil(left / rate));
}
