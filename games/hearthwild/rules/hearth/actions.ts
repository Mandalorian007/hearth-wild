/** What the traveller can do at home. Each action answers ok, or the line id that says why not. */
import { BUILDING_DEFS } from '../../content/buildings';
import { BASE_PACK, GEAR_DEFS, type GearId } from '../../content/gear';
import { HEARTH } from '../../content/hearth';
import { KEEPER_DEFS } from '../../content/keepers';
import {
  type BlessingId,
  type BuildingId,
  JOBS_OF_KEEPER,
  type JobId,
  KEEPER_OF_BLESSING,
  type KeeperId,
  MAX_SLOTS,
  RESOURCES,
  type ResourceId,
  type Stock,
} from '../types';
import {
  addBuilding,
  buildingOf,
  canPay,
  canPlace,
  contribute,
  countOf,
  firstBuilt,
  keeperOf,
  nestOf,
  no,
  pay,
  putIn,
  refreshRank,
  refund,
  takeOut,
  underWork,
  unlockPlan,
} from './core';
import { finishGear, nonZero } from './keepers';
import type { GearJob, HearthState, LineRef, Result } from './types';

const OK = { ok: true } as const;

/** A befriended keeper comes home. Unlocks its plans (and the nest, with the first keeper). */
export function addKeeper(state: HearthState, id: KeeperId): Result {
  if (keeperOf(state, id)) return no('no.alreadyHome', { keeper: id });
  state.keepers.push({
    id,
    arrivedDay: state.day,
    fed: true,
    rested: true,
    skill: 0,
    pin: null,
    activity: 'idle',
    job: null,
    site: -1,
    target: { place: 'hearth', uid: -1 },
    blocked: null,
    blockedJob: null,
    acc: 0,
    workedToday: 0,
    workedNight: false,
  });
  // A spare nest, if one stands, is this keeper's.
  for (const b of state.buildings) {
    if (b.kind === 'nest' && b.built && !b.owner) {
      b.owner = id;
      break;
    }
  }
  unlockPlan(state, 'nest');
  for (const plan of KEEPER_DEFS[id].unlocks) unlockPlan(state, plan);
  refreshRank(state);
  return OK;
}

/** What a new plan of this kind costs right now. The first nest is given. */
export function planCost(state: HearthState, kind: BuildingId): Partial<Stock> {
  if (kind === 'nest' && countOf(state, 'nest') === 0) return {};
  return BUILDING_DEFS[kind].cost;
}

/** Why a new plan of this kind cannot be chosen at all right now (not about where or cost). */
export function planLock(state: HearthState, kind: BuildingId): LineRef | null {
  if (!state.plans.includes(kind)) return { id: 'no.locked', params: {} };
  const count = countOf(state, kind);
  if (kind === 'nest') {
    return count >= state.keepers.length ? { id: 'no.nestLimit', params: {} } : null;
  }
  const rankFor = BUILDING_DEFS[kind].rankFor;
  if (kind === 'storeShelf' || count >= rankFor.length) return { id: 'no.limit', params: {} };
  const rank = rankFor[count]!;
  return state.rank < rank ? { id: 'no.rank', params: { rank } } : null;
}

/** Set a plan down with its top-left cell at (x, y). The cost leaves the store now. */
export function placePlan(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
): Result<{ uid: number }> {
  const lock = planLock(state, kind);
  if (lock) return no(lock.id, lock.params);
  const fits = canPlace(state, kind, x, y);
  if (!fits.ok) return fits;
  const cost = planCost(state, kind);
  if (!canPay(state.stock, cost)) return no('no.cost');
  pay(state, cost);
  const b = addBuilding(state, kind, x, y);
  b.paid = { ...cost };
  return { ok: true, uid: b.uid };
}

/**
 * Pick a building up and set it down somewhere else (D-049): free, at once, any number of
 * times. The same test as a new plan, not counting the building itself. Only its place
 * changes: work under way, its level, its keeper and whoever sleeps in it all stay with it.
 */
export function moveBuilding(
  state: HearthState,
  uid: number,
  x: number,
  y: number,
): Result<{ lit: boolean }> {
  const b = buildingOf(state, uid);
  if (!b) return no('no.unknown');
  const fits = canPlace(state, b.kind, x, y, uid);
  if (!fits.ok) return fits;
  b.x = x;
  b.y = y;
  return { ok: true, lit: fits.lit };
}

/** Take back a plan that is not raised yet. What it cost returns to the store. */
export function cancelPlan(state: HearthState, uid: number): Result {
  const b = buildingOf(state, uid);
  if (!b) return no('no.unknown');
  if (b.built) return no('no.alreadyBuilt');
  state.buildings.splice(state.buildings.indexOf(b), 1);
  refund(state, b.paid);
  return OK;
}

/** Why a standing building cannot be built up right now, or null. */
export function upgradeLock(state: HearthState, uid: number): LineRef | null {
  const b = buildingOf(state, uid);
  if (!b) return { id: 'no.unknown', params: {} };
  if (!b.built) return { id: 'no.notBuilt', params: {} };
  if (b.upgrading) return { id: 'no.busy', params: {} };
  const up = BUILDING_DEFS[b.kind].upgrades[b.level - 1];
  if (!up) return { id: 'no.maxLevel', params: {} };
  return state.rank < up.rank ? { id: 'no.rank', params: { rank: up.rank } } : null;
}

/** Pay for the next level of a standing building; keepers then raise it like a plan. */
export function upgradeBuilding(state: HearthState, uid: number): Result {
  const lock = upgradeLock(state, uid);
  if (lock) return no(lock.id, lock.params);
  const b = buildingOf(state, uid)!;
  const up = BUILDING_DEFS[b.kind].upgrades[b.level - 1]!;
  if (!canPay(state.stock, up.cost)) return no('no.cost');
  pay(state, up.cost);
  b.upgrading = true;
  b.progress = 0;
  return OK;
}

/** The traveller works at a building site for `seconds` (holding E). */
export function helpBuild(
  state: HearthState,
  uid: number,
  seconds: number,
): Result<{ done: boolean }> {
  const b = buildingOf(state, uid);
  if (!b) return no('no.unknown');
  if (!underWork(b)) return no('no.alreadyBuilt');
  contribute(state, b, seconds * HEARTH.travellerBuildRate);
  return { ok: true, done: !underWork(b) };
}

/**
 * Pick from a wild node by hand. One rule for food: berries go to the store until it holds the
 * keepers' supper (`supperNeed`), then into the pack while it has room, and the rest to the
 * store. Everything else goes to the store.
 */
export function gatherByHand(
  state: HearthState,
  nodeId: number,
): Result<{ res: ResourceId; n: number; packed: number; stored: number }> {
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return no('no.unknown');
  if (node.amount < 1) return no('no.nothingToGather');
  const n = Math.min(HEARTH.handGather, node.amount);
  node.amount -= n;
  // Everything picked by hand is in the store at once, berries too (D-055): the traveller
  // holds no goods at the hearth. `packed` is always 0 and is kept for the scene's toast.
  putIn(state, node.res, n);
  return { ok: true, res: node.res, n, packed: 0, stored: n };
}

/** The traveller works at a bench on the gear being made there (holding E). */
export function helpCraft(
  state: HearthState,
  uid: number,
  seconds: number,
): Result<{ done: boolean; gear: GearId; level: number }> {
  const job = craftAt(state, uid);
  if (!job) return no('no.unknown');
  const def = GEAR_DEFS[job.gear][job.toLevel - 1]!;
  job.progress += seconds * HEARTH.travellerCraftRate;
  const done = job.progress >= def.effort;
  if (done) finishGear(state, def.maker, job);
  return { ok: true, done, gear: job.gear, level: job.toLevel };
}

/** The gear step in the making at this building, if any (its maker is at home). */
export function craftAt(state: HearthState, uid: number): GearJob | null {
  const queue = state.gearQueue;
  for (let i = 0; i < queue.length; i++) {
    const job = queue[i]!;
    const def = GEAR_DEFS[job.gear][job.toLevel - 1]!;
    if (!keeperOf(state, def.maker)) continue;
    if (firstBuilt(state, def.at)?.uid === uid) return job;
  }
  return null;
}

/** Pin a keeper to one of its two jobs, or null for Auto. */
export function setPin(state: HearthState, keeper: KeeperId, job: JobId | null): Result {
  const k = keeperOf(state, keeper);
  if (!k) return no('no.notHome', { keeper });
  if (job !== null && !JOBS_OF_KEEPER[keeper].includes(job)) {
    return no('no.notItsJob', { keeper });
  }
  k.pin = job;
  return OK;
}

/**
 * Choose carried blessings by slot (the scene allows this only at the hearthstone).
 * Only blessings of keepers at home, each once, and only in open slots.
 */
export function setLoadout(state: HearthState, slots: readonly (BlessingId | null)[]): Result {
  const next: (BlessingId | null)[] = Array.from({ length: MAX_SLOTS }, () => null);
  for (let i = 0; i < slots.length; i++) {
    const blessing = slots[i] ?? null;
    if (blessing === null) continue;
    if (i >= state.slots) return no('no.slots');
    const keeper = KEEPER_OF_BLESSING[blessing];
    if (!keeperOf(state, keeper)) return no('no.notHome', { keeper });
    if (next.includes(blessing)) return no('no.duplicate');
    next[i] = blessing;
  }
  state.loadout = next;
  return OK;
}

/** Why the next step of a piece of gear cannot be queued right now (not about cost), or null. */
export function gearLock(state: HearthState, gear: GearId): LineRef | null {
  if (state.gearQueue.some((j) => j.gear === gear)) return { id: 'no.busy', params: {} };
  const def = GEAR_DEFS[gear][state.gear[gear]];
  if (!def) return { id: 'no.maxLevel', params: {} };
  if (!keeperOf(state, def.maker)) return { id: 'no.notHome', params: { keeper: def.maker } };
  const at = firstBuilt(state, def.at);
  if (!at) return { id: 'no.needsBuilding', params: { building: def.at } };
  if (at.level < def.atLevel) return { id: 'no.needsBuildingLevel', params: { building: def.at } };
  return null;
}

/** Queue the next step of the staff, cloak or pack. Its maker finishes it over time. */
export function queueUpgrade(state: HearthState, gear: GearId): Result<{ level: number }> {
  const lock = gearLock(state, gear);
  if (lock) return no(lock.id, lock.params);
  const level = state.gear[gear] + 1;
  const def = GEAR_DEFS[gear][level - 1]!;
  if (!canPay(state.stock, def.cost)) return no('no.cost');
  pay(state, def.cost);
  state.gearQueue.push({ gear, toLevel: level, progress: 0 });
  return { ok: true, level };
}

/** How much food the pack carries. */
export function packCapacity(state: HearthState): number {
  return state.gear.pack > 0 ? GEAR_DEFS.pack[state.gear.pack - 1]!.value : BASE_PACK;
}

/** Berries one supper takes: every keeper's appetite. The keepers eat it from the store at dusk. */
export function supperNeed(state: HearthState): number {
  let n = 0;
  for (let i = 0; i < state.keepers.length; i++) n += KEEPER_DEFS[state.keepers[i]!.id].appetite;
  return n;
}

/** Berries in the store beyond one supper: what the pack can take and no keeper goes hungry. */
export function spareBerries(state: HearthState): number {
  return Math.max(0, state.stock.berries - supperNeed(state));
}

/** Berries the store lacks for the keepers' supper (0 when it holds it). */
export function supperShort(state: HearthState): number {
  return Math.max(0, supperNeed(state) - state.stock.berries);
}

/** Berries the store lacks to feed every keeper that went hungry (0 when none did). */
export function hungerShort(state: HearthState): number {
  let n = 0;
  for (let i = 0; i < state.keepers.length; i++) {
    const k = state.keepers[i]!;
    if (!k.fed) n += KEEPER_DEFS[k.id].appetite;
  }
  return n > 0 ? Math.max(0, n - state.stock.berries) : 0;
}

/**
 * Put berries from the pack in the store for the keepers that went hungry.
 * @deprecated The pack is empty at home (D-055), so this never has anything to move. Kept
 * until the store's "feed" prompt is taken out of the scene.
 */
export function packToSupper(state: HearthState): Result<{ berries: number }> {
  const berries = Math.min(state.pack.berries, hungerShort(state));
  if (berries < 1) return no(hungerShort(state) < 1 ? 'no.supperStocked' : 'no.packNoBerries');
  state.pack.berries -= berries;
  putIn(state, 'berries', berries);
  return { ok: true, berries };
}

/**
 * Put whatever is in the pack back in the store: what happens to the food that comes home
 * uneaten. At home the pack is empty.
 */
export function unpack(state: HearthState): void {
  putIn(state, 'berries', state.pack.berries);
  putIn(state, 'tonics', state.pack.tonics);
  state.pack.berries = 0;
  state.pack.tonics = 0;
}

/**
 * What the road sign packs when the traveller sets out, read without changing anything: tonics
 * up to half the pack, berries for the rest, and the keepers' supper left in the store
 * (`supperNeed`). The one rule for food: `packForRoad` packs exactly this, and a bite at home
 * is from this (`kitAtHome`). Counts anything still in the pack as if it were in the store.
 */
export function roadPack(state: HearthState): { berries: number; tonics: number } {
  const cap = packCapacity(state);
  const tonics = Math.min(state.stock.tonics + state.pack.tonics, Math.floor(cap / 2));
  const spare = Math.max(0, state.stock.berries + state.pack.berries - supperNeed(state));
  return { berries: Math.min(spare, cap - tonics), tonics };
}

/** Pack for the road at the sign: exactly `roadPack`, taken from the store. */
export function packForRoad(state: HearthState): { berries: number; tonics: number } {
  const r = fillPack(state);
  return { berries: r.ok ? r.berries : 0, tonics: r.ok ? r.tonics : 0 };
}

/**
 * Fill the pack from the store. With no `want`, takes tonics for up to half the pack and
 * berries for the rest, and leaves the keepers' supper in the store (`supperNeed`). Whatever
 * was in the pack goes back to the store first.
 * @deprecated `want` (the store panel's own counts, which may reach into supper) goes with the
 * panel's pack buttons; rules and sims call `packForRoad`.
 */
export function fillPack(
  state: HearthState,
  want?: { berries?: number; tonics?: number },
): Result<{ berries: number; tonics: number }> {
  unpack(state);
  const cap = packCapacity(state);
  const tonics = Math.max(
    0,
    Math.min(state.stock.tonics, cap, Math.floor(want?.tonics ?? cap / 2)),
  );
  const berries = Math.max(
    0,
    Math.min(
      want?.berries === undefined ? spareBerries(state) : state.stock.berries,
      cap - tonics,
      Math.floor(want?.berries ?? cap),
    ),
  );
  if (berries + tonics === 0 && state.stock.berries + state.stock.tonics === 0) {
    return no('no.storeEmpty');
  }
  takeOut(state, 'berries', berries);
  takeOut(state, 'tonics', tonics);
  state.pack.berries = berries;
  state.pack.tonics = tonics;
  return { ok: true, berries, tonics };
}

/** Room left in the pack. */
export function packRoom(state: HearthState): number {
  return Math.max(0, packCapacity(state) - state.pack.berries - state.pack.tonics);
}

/**
 * Top the pack up from the store without emptying it first: tonics until they are half the
 * pack, then berries for the room that is left. The keepers' supper stays in the store
 * (`supperNeed`). Answers what was added.
 */
export function topUpPack(state: HearthState): Result<{ berries: number; tonics: number }> {
  if (packRoom(state) > 0 && state.stock.berries + state.stock.tonics === 0) {
    return no('no.storeEmpty');
  }
  const tonics = topUpTonics(state);
  const berries = Math.min(spareBerries(state), packRoom(state) - tonics);
  takeOut(state, 'berries', berries);
  takeOut(state, 'tonics', tonics);
  state.pack.berries += berries;
  state.pack.tonics += tonics;
  return { ok: true, berries, tonics };
}

function topUpTonics(state: HearthState): number {
  const half = Math.floor(packCapacity(state) / 2) - state.pack.tonics;
  return Math.max(0, Math.min(state.stock.tonics, packRoom(state), half));
}

/** How much `topUpPack` would add right now: 0 when the pack is full or only supper is left. */
export function topUpRoom(state: HearthState): number {
  const tonics = topUpTonics(state);
  return tonics + Math.min(spareBerries(state), packRoom(state) - tonics);
}

/**
 * A bite at home (D-055): one berry or tonic straight from the store, by the same rule the
 * road sign packs by (`roadPack`), so the keepers' supper is never eaten and the count the
 * traveller sees at home is the count they may eat.
 */
export function eatFromStore(
  state: HearthState,
  food: 'berries' | 'tonics',
): Result<{ food: 'berries' | 'tonics'; left: number }> {
  const have = roadPack(state)[food];
  if (have < 1) return no(food === 'berries' ? 'no.packNoBerries' : 'no.storeEmpty');
  if (state.pack[food] > 0) state.pack[food] -= 1;
  else takeOut(state, food, 1);
  return { ok: true, food, left: roadPack(state)[food] };
}

/** Tell the hearth what is left in the pack after an expedition. */
export function setPack(state: HearthState, berries: number, tonics: number): void {
  state.pack.berries = Math.max(0, Math.min(state.pack.berries, Math.floor(berries)));
  state.pack.tonics = Math.max(0, Math.min(state.pack.tonics, Math.floor(tonics)));
}

/** Light returned from broken Hollows. It warms the hearth (rank), and is not stored. */
export function addLight(state: HearthState, n: number): void {
  if (n <= 0) return;
  state.light += Math.floor(n);
  refreshRank(state);
}

/** Goods carried home from the blight go straight into the store. */
export function addLoot(state: HearthState, loot: Partial<Stock>): void {
  const goods = nonZero(loot);
  for (const res of RESOURCES) putIn(state, res, Math.floor(goods[res] ?? 0));
}

/** Clear the "new since your last visit" list once it has been shown. */
export function markSeen(state: HearthState): void {
  state.news.length = 0;
}

/** Whether a keeper has a nest of its own. */
export function hasNest(state: HearthState, keeper: KeeperId): boolean {
  return nestOf(state, keeper) !== null;
}
