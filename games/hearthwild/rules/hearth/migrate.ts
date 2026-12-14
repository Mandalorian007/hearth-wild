/**
 * Old saves. Two changes are carried here, each pure and tolerant: it takes whatever was saved,
 * changes only what it understands, and gives back a new value. Running either on a hearth that
 * is already new changes nothing.
 *
 * `carryToStore` (D-055). Before goods counted in the store as they were made, a saved hearth
 * could hold goods waiting at a building, goods in a keeper's arms on the way in, a keeper
 * pinned to hauling, and food in the traveller's pack at home. It moves all of it into the
 * store and drops the old fields, so nothing a player made is lost on load.
 *
 * `oneGardenBed` (one-garden). A hearth once kept up to three garden beds, each with one level
 * to build. Now one bed stands and has three levels. It makes a saved hearth's beds one bed
 * that bears at least as much, where a level can say so, and gives back what it cannot.
 */

import { BUILDING_DEFS } from '../../content/buildings';
import { RESOURCES, type ResourceId } from '../types';

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/**
 * Move every good that was waiting to be carried into the store.
 * `atHome` is false while an expedition is under way: the pack is then on the road with the
 * traveller and is left alone (it is unpacked at the homecoming).
 */
export function carryToStore(saved: unknown, atHome = true): unknown {
  if (!isObj(saved) || !isObj(saved.stock)) return saved;
  const state = JSON.parse(JSON.stringify(saved)) as Raw;
  const stock = state.stock as Raw;
  const tally = isObj(state.tally) ? state.tally : null;
  const into = tally && isObj(tally.into) ? tally.into : null;
  const store = (res: ResourceId, n: number): void => {
    if (n <= 0) return;
    stock[res] = count(stock[res]) + n;
    if (into) into[res] = count(into[res]) + n;
    if (Array.isArray(state.seen) && !state.seen.includes(res)) state.seen.push(res);
  };
  const storeAll = (goods: unknown): void => {
    if (!isObj(goods)) return;
    for (const res of RESOURCES) store(res, count(goods[res]));
  };

  if (Array.isArray(state.buildings)) {
    for (const b of state.buildings) {
      if (!isObj(b)) continue;
      storeAll(b.waiting);
      delete b.waiting;
      if (!Array.isArray(b.cold)) b.cold = [0, 0];
    }
  }
  if (Array.isArray(state.keepers)) {
    for (const k of state.keepers) {
      if (!isObj(k)) continue;
      if (isObj(k.haul)) storeAll(k.haul.load);
      delete k.haul;
      if (k.pin === 'hauling') k.pin = null;
      if (k.job === 'hauling') {
        k.job = null;
        if (k.activity === 'work') k.activity = 'idle';
      }
      if (k.blockedJob === 'hauling' || k.blocked === 'siteFull' || k.blocked === 'nothingToHaul') {
        k.blocked = null;
        k.blockedJob = null;
      }
    }
  }
  if (atHome && isObj(state.pack)) {
    store('berries', count(state.pack.berries));
    store('tonics', count(state.pack.tonics));
    state.pack.berries = 0;
    state.pack.tonics = 0;
  }
  if (tally) {
    delete tally.taken;
    // `made` now counts goods that reached the store; goods the Hollow took never did.
    if (isObj(tally.made) && into) {
      for (const res of RESOURCES) {
        tally.made[res] = Math.min(count(tally.made[res]), count(into[res]));
      }
    }
  }
  return state;
}

/** What a bed bore at each level when several could stand (levels 1 and 2). */
const OLD_BED_MULT = [1, 1.5] as const;
/** What building a bed up to level 2 cost then: given back when no level of the one bed holds it. */
const OLD_BED_UPGRADE: Readonly<Partial<Record<ResourceId, number>>> = {
  wood: 8,
  stone: 6,
  fibre: 4,
};
/** Which building-uid fields of a pending event are followed to the bed that is kept. */
const EVENT_UIDS = ['from', 'building', 'uid', 'site'] as const;

/**
 * Make a saved hearth's garden beds one bed (one-garden). With no bed or one bed, nothing
 * changes. With more:
 *
 * - The bed kept is the first one raised (lowest uid among the standing beds), where it stands.
 *   With none standing yet, the first plan is kept as a plan.
 * - Its level is the lowest that bears as much as the beds bore together (each 1, or 1.5 at its
 *   old level 2, a level being built counted as built since it was paid for): two beds make
 *   level 2 at least, three make level 3. Never lower than the level it had.
 * - Three beds with two or three of them built up bore more than level 3 does (4 or 4.5 against
 *   3.5). What those old levels cost beyond the first is given back to the store.
 * - A bed still a plan is taken back: what was paid for it returns to the store.
 * - Part-grown berries move to the kept bed (whole ones go to the store), a Hollow's cold on a
 *   removed bed stays owed at the kept one, and anything still waiting at a removed bed (a
 *   save older than D-055) goes to the store.
 * - A keeper working at, walking to or carrying from a removed bed is set idle at the hearth
 *   and picks its work again on the next tick. The cells of the removed beds are free.
 */
export function oneGardenBed(saved: unknown): unknown {
  if (!isObj(saved) || !isObj(saved.stock) || !Array.isArray(saved.buildings)) return saved;
  let beds = 0;
  for (const b of saved.buildings) if (isObj(b) && b.kind === 'gardenBed') beds++;
  if (beds < 2) return saved;

  const bedMult = BUILDING_DEFS.gardenBed.levelMult;
  const state = JSON.parse(JSON.stringify(saved)) as Raw;
  const stock = state.stock as Raw;
  const tally = isObj(state.tally) ? state.tally : null;
  const into = tally && isObj(tally.into) ? tally.into : null;
  const made = tally && isObj(tally.made) ? tally.made : null;
  const store = (res: ResourceId, n: number, grown = false): void => {
    if (n <= 0) return;
    stock[res] = count(stock[res]) + n;
    if (into) into[res] = count(into[res]) + n;
    if (grown && made) made[res] = count(made[res]) + n;
    if (Array.isArray(state.seen) && !state.seen.includes(res)) state.seen.push(res);
  };
  const storeAll = (goods: unknown, times = 1): void => {
    if (!isObj(goods)) return;
    for (const res of RESOURCES) store(res, count(goods[res]) * times);
  };
  const uidOf = (b: Raw): number => (typeof b.uid === 'number' ? b.uid : Number.MAX_SAFE_INTEGER);

  const all = (state.buildings as unknown[]).filter(
    (b): b is Raw => isObj(b) && b.kind === 'gardenBed',
  );
  all.sort((a, b) => uidOf(a) - uidOf(b));
  const keep = all.find((b) => b.built === true) ?? all[0]!;
  const gone = new Set<unknown>();

  let bore = 0;
  let builtUp = 0;
  let acc = 0;
  let cold = 0;
  for (const b of all) {
    if (b !== keep) gone.add(b.uid);
    if (b.built !== true) {
      // A plan not raised yet: taken back, like `cancelPlan`. (The kept plan stays a plan.)
      if (b !== keep) storeAll(b.paid);
      continue;
    }
    const level = count(b.level) + (b.upgrading === true ? 1 : 0);
    const old = Math.max(1, Math.min(level, OLD_BED_MULT.length));
    bore += OLD_BED_MULT[old - 1]!;
    builtUp += old - 1;
    if (Array.isArray(b.acc) && typeof b.acc[0] === 'number' && b.acc[0] > 0) acc += b.acc[0];
    if (Array.isArray(b.cold)) cold += count(b.cold[0]);
    if (b !== keep) storeAll(b.waiting);
  }

  if (keep.built === true) {
    let level = 1;
    while (level < bedMult.length && bedMult[level - 1]! < bore) level++;
    keep.level = Math.max(level, count(keep.level));
    // Old levels the one bed has no level for: their cost goes back, one for each half over.
    const over = Math.round((bore - bedMult[bedMult.length - 1]!) / 0.5);
    if (over > 0) storeAll(OLD_BED_UPGRADE, Math.min(over, builtUp));
    keep.upgrading = false;
    keep.progress = 0;
    const whole = Math.floor(acc);
    store('berries', whole, true);
    keep.acc = [acc - whole, 0];
    keep.cold = [cold, 0];
  }
  state.buildings = (state.buildings as unknown[]).filter(
    (b) => !(isObj(b) && b.kind === 'gardenBed' && b !== keep),
  );

  if (Array.isArray(state.keepers)) {
    for (const k of state.keepers) {
      if (!isObj(k)) continue;
      const target = isObj(k.target) ? k.target : null;
      const hauling = isObj(k.haul) && gone.has(k.haul.site);
      if (hauling) {
        storeAll((k.haul as Raw).load);
        delete k.haul;
      }
      const there = target !== null && target.place === 'worksite' && gone.has(target.uid);
      if (!gone.has(k.site) && !there && !hauling) continue;
      k.site = -1;
      k.job = null;
      k.activity = 'idle';
      k.target = { place: 'hearth', uid: -1 };
    }
  }
  if (isObj(state.hollow) && gone.has(state.hollow.target)) state.hollow.target = keep.uid;
  if (Array.isArray(state.events)) {
    for (const e of state.events) {
      if (!isObj(e)) continue;
      for (const key of EVENT_UIDS) if (gone.has(e[key])) e[key] = keep.uid;
    }
  }
  return state;
}
