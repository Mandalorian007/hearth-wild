/**
 * Old saves (D-055). Before goods counted in the store as they were made, a saved hearth could
 * hold goods waiting at a building, goods in a keeper's arms on the way in, a keeper pinned to
 * hauling, and food in the traveller's pack at home. `carryToStore` moves all of it into the
 * store and drops the old fields, so nothing a player made is lost on load.
 *
 * Pure and tolerant: it takes whatever was saved, changes only what it understands, and gives
 * back a new value. Running it on a hearth that is already new changes nothing.
 */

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
