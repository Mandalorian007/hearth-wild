/**
 * Keepers at work: how much each job is needed, which task a keeper takes this tick (Auto
 * or pinned), and what that task does to the hearth.
 */
import { BENCH, GEAR_DEFS } from '../../content/gear';
import { HEARTH } from '../../content/hearth';
import {
  CHARGE_PER_DAY,
  CRAFT_NEED,
  FORAGE,
  JOB_DEFS,
  KEEPER_DEFS,
  RAISE_NEED,
} from '../../content/keepers';
import { JOBS_OF_KEEPER, type JobId, type KeeperId, RESOURCES, type Stock } from '../types';
import {
  buildingOf,
  canPay,
  contribute,
  dayFraction,
  firstBuilt,
  firstUnderWork,
  keeperOf,
  leaveAtSite,
  levelMult,
  nestOf,
  pay,
  phaseOf,
  putIn,
  refreshRank,
  siteFull,
  storeRoom,
  underWork,
  WORK_DAY,
  waitingTotal,
  zeroStock,
} from './core';
import type {
  Activity,
  BlockReason,
  BuildingState,
  GearJob,
  HearthState,
  KeeperState,
  KeeperTarget,
  Phase,
} from './types';

const HEARTH_TARGET: KeeperTarget = { place: 'hearth', uid: -1 };

/** These two keep their own hours: Kilnback smelts by night, Glimmoth keeps watch. */
function worksNights(id: KeeperId): boolean {
  return id === 'kilnback' || id === 'glimmoth';
}

export function paceOf(k: KeeperState): number {
  return k.fed && k.rested ? 1 : HEARTH.uncaredPace;
}

interface Eval {
  need: number;
  /** Building uid, or -1. */
  site: number;
  /** Wild node id, or -1. */
  node: number;
  blocked: BlockReason | null;
}

const NONE: Eval = { need: 0, site: -1, node: -1, blocked: null };
const blockedBy = (blocked: BlockReason): Eval => ({ need: 0, site: -1, node: -1, blocked });
const wanted = (need: number, site = -1, node = -1): Eval => ({ need, site, node, blocked: null });

/** Goods at a site that the store has room for. */
function haulable(state: HearthState, b: BuildingState): number {
  let n = 0;
  for (const res of RESOURCES) n += Math.min(b.waiting[res], storeRoom(state, res));
  return n;
}

/** A raised site of the job's kind that still has room for goods; the first one if all are full. */
function openSite(
  state: HearthState,
  job: JobId,
): { site: BuildingState | null; any: BuildingState | null } {
  const kind = JOB_DEFS[job].site;
  let any: BuildingState | null = null;
  for (const b of state.buildings) {
    if (b.kind !== kind || !b.built) continue;
    any ??= b;
    if (!siteFull(b)) return { site: b, any };
  }
  return { site: null, any };
}

/**
 * The wild node Tumblemoss would pick from next: berries while tonight's supper is not in
 * the store, then reeds while fibre is short, else berries.
 */
function gatherNode(state: HearthState): { node: number; urgent: boolean } {
  let fibre = -1;
  let berries = -1;
  let most = 0;
  for (const n of state.nodes) {
    if (n.amount < 1 || storeRoom(state, n.res) < 1) continue;
    if (n.res === 'fibre' && fibre < 0) fibre = n.id;
    if (n.res === 'berries' && n.amount > most) {
      most = n.amount;
      berries = n.id;
    }
  }
  let supper = 0;
  for (const keeper of state.keepers) supper += KEEPER_DEFS[keeper.id].appetite;
  if (berries >= 0 && state.stock.berries < supper) return { node: berries, urgent: true };
  if (fibre >= 0 && state.stock.fibre < HEARTH.fibreTarget) return { node: fibre, urgent: true };
  return { node: berries >= 0 ? berries : fibre, urgent: false };
}

/**
 * The loose wood or stone a hauler with nothing else to carry would fetch: whichever of the
 * two the store holds less of, then the fuller node. -1 when nothing lies out or nothing fits.
 */
export function forageNode(state: HearthState): number {
  const nodes = state.nodes;
  let best = -1;
  let bestStock = 0;
  let bestAmount = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (n.amount < 1 || !FORAGE.res.includes(n.res) || storeRoom(state, n.res) < 1) continue;
    const stock = state.stock[n.res];
    if (best < 0 || stock < bestStock || (stock === bestStock && n.amount > bestAmount)) {
      best = n.id;
      bestStock = stock;
      bestAmount = n.amount;
    }
  }
  return best;
}

/** A hauler's trip is out to the meadow, not to a worksite. */
export function foraging(k: KeeperState): boolean {
  return k.haul !== null && k.haul.node !== undefined && k.haul.node >= 0;
}

/** At work fetching loose goods from the meadow: walking out, or bringing a load back. */
export function fetchingLoose(k: KeeperState): boolean {
  if (k.activity !== 'work' || k.job !== 'hauling') return false;
  return k.haul ? foraging(k) : k.target.place === 'wild';
}

/**
 * How much a job is needed right now (0 = not at all), where it would happen, and what is
 * in the way if it cannot be done. `night` is true only for the keepers that keep night hours.
 */
export function evalJob(state: HearthState, k: KeeperState, job: JobId, night: boolean): Eval {
  const def = JOB_DEFS[job];
  switch (job) {
    case 'hauling': {
      if (k.haul) {
        if (!foraging(k)) return wanted(def.need, k.haul.site);
        // Walking out for loose goods can be dropped for real work; a load is always brought in.
        return wanted(k.haul.phase === 'back' ? def.need : FORAGE.need, -1, k.haul.node);
      }
      let best = -1;
      let bestN = 0;
      let total = 0;
      let waiting = 0;
      for (const b of state.buildings) {
        if (!b.built) continue;
        waiting += waitingTotal(b);
        const n = haulable(state, b);
        total += n;
        if (n > bestN) {
          bestN = n;
          best = b.uid;
        }
      }
      if (total === 0) {
        // Nothing to carry from worksites: fetch loose wood and stone from the meadow, slowly.
        const node = forageNode(state);
        if (node >= 0) return wanted(FORAGE.need, -1, node);
        return blockedBy(waiting > 0 ? 'storeFull' : 'nothingToHaul');
      }
      const full = total >= HEARTH.haulLoad;
      return wanted(
        full ? def.need : def.needLow + (def.need - def.needLow) * (total / HEARTH.haulLoad),
        best,
      );
    }
    case 'lumber': {
      const { site, any } = openSite(state, job);
      if (!any) return blockedBy('noBuilding');
      if (!site) return blockedBy('siteFull');
      const wood = state.stock.wood + site.waiting.wood;
      return wanted(wood < HEARTH.woodTarget ? def.need : def.needLow, site.uid);
    }
    case 'planting':
    case 'quarrying': {
      const { site, any } = openSite(state, job);
      if (!any) return blockedBy('noBuilding');
      if (!site) return blockedBy('siteFull');
      return wanted(def.need, site.uid);
    }
    case 'watering': {
      const { site, any } = openSite(state, job);
      if (!any) return blockedBy('noBuilding');
      if (!site) return blockedBy('siteFull');
      // Water only does good on beds that are being planted.
      return keeperOf(state, 'tumblemoss') ? wanted(def.need, site.uid) : NONE;
    }
    case 'gathering': {
      const { node, urgent } = gatherNode(state);
      if (node < 0) return blockedBy('nothingToGather');
      return wanted(urgent ? def.need : def.needLow, -1, node);
    }
    case 'brewing': {
      const { site, any } = openSite(state, job);
      if (!any) return blockedBy('noBuilding');
      if (!site) return blockedBy('siteFull');
      const tonics = state.stock.tonics + site.waiting.tonics + (site.batch ? 1 : 0);
      if (tonics >= HEARTH.tonicTarget) return NONE;
      const spare = state.stock.berries - HEARTH.brewReserve;
      if (!site.batch && spare < (def.inputs.berries ?? 0)) return blockedBy('needsBerries');
      return wanted(def.need, site.uid);
    }
    case 'smelting': {
      const { site, any } = openSite(state, job);
      if (!any) return blockedBy('noBuilding');
      if (!site) return blockedBy('siteFull');
      if (!site.batch && !canPay(state.stock, def.inputs)) return blockedBy('needsOre');
      return wanted(night ? def.need : def.needLow, site.uid);
    }
    case 'building': {
      const site = firstUnderWork(state);
      return site ? wanted(def.need, site.uid) : NONE;
    }
    case 'kindling':
      if (night) return NONE;
      return wanted(state.kindle < 0.95 ? def.need : def.needLow);
    case 'charging': {
      const dynamo = firstBuilt(state, 'dynamo');
      if (!dynamo) return blockedBy('noBuilding');
      if (night || dynamo.charge >= levelMult(dynamo)) return NONE;
      return wanted(def.need, dynamo.uid);
    }
    case 'nightWatch':
      // A hungry Glimmoth does not keep watch; lit lamps need no watching.
      if (!night || !k.fed || state.lampsLit) return NONE;
      return wanted(def.need);
  }
}

/** The gear step this keeper would work on, if its bench is standing. */
export function gearJobFor(
  state: HearthState,
  k: KeeperState,
): { job: GearJob; site: BuildingState } | null {
  for (const job of state.gearQueue) {
    const def = GEAR_DEFS[job.gear][job.toLevel - 1]!;
    if (def.maker !== k.id) continue;
    const site = firstBuilt(state, def.at);
    if (site) return { job, site };
  }
  return null;
}

interface Cand {
  activity: Activity;
  job: JobId | null;
  need: number;
  site: number;
  node: number;
}

const BLOCK_ORDER: readonly BlockReason[] = [
  'needsOre',
  'needsBerries',
  'storeFull',
  'siteFull',
  'noBuilding',
  'nothingToGather',
  'nothingToHaul',
];

function nodeOf(state: HearthState, id: number) {
  const nodes = state.nodes;
  for (let i = 0; i < nodes.length; i++) if (nodes[i]!.id === id) return nodes[i]!;
  return null;
}

/** Put down whatever a hauler is carrying (it brings it in on the way to supper or bed). */
export function deliver(state: HearthState, k: KeeperState): void {
  const h = k.haul;
  if (!h) return;
  k.haul = null;
  let any = false;
  for (const res of RESOURCES) {
    if (h.load[res] > 0) {
      putIn(state, res, h.load[res]);
      any = true;
    }
  }
  if (!any) return;
  if (h.node !== undefined && h.node >= 0) {
    state.events.push({ type: 'hauled', by: k.id, goods: nonZero(h.load), wild: true });
  } else state.events.push({ type: 'hauled', by: k.id, goods: nonZero(h.load) });
}

export function nonZero(stock: Partial<Stock>): Partial<Stock> {
  const out: Partial<Stock> = {};
  for (const res of RESOURCES) if ((stock[res] ?? 0) > 0) out[res] = stock[res]!;
  return out;
}

function settle(
  state: HearthState,
  k: KeeperState,
  activity: Activity,
  job: JobId | null,
  site: number,
  target: KeeperTarget,
): void {
  if (k.haul && !(activity === 'work' && job === 'hauling')) deliver(state, k);
  k.activity = activity;
  k.job = job;
  k.site = site;
  k.target = target;
}

function restTarget(state: HearthState, k: KeeperState): KeeperTarget {
  const nest = nestOf(state, k.id);
  return nest ? { place: 'nest', uid: nest.uid } : HEARTH_TARGET;
}

function targetFor(state: HearthState, k: KeeperState, c: Cand): KeeperTarget {
  if (c.activity === 'work') {
    if (c.job === 'hauling') {
      if (k.haul?.phase === 'back') {
        const store = firstBuilt(state, 'storeShelf');
        return store ? { place: 'store', uid: store.uid } : HEARTH_TARGET;
      }
      if (k.haul ? foraging(k) : c.node >= 0) {
        return { place: 'wild', uid: k.haul?.node ?? c.node };
      }
      return { place: 'worksite', uid: k.haul ? k.haul.site : c.site };
    }
    if (c.job === 'gathering') return { place: 'wild', uid: c.node };
  }
  return c.site >= 0 ? { place: 'worksite', uid: c.site } : HEARTH_TARGET;
}

/**
 * Decide what a keeper does this tick. Daily rhythm first (supper at dusk, sleep at night,
 * a morning nap after a night's work), then the most needed of: queued gear it makes, its
 * jobs (both on Auto, one when pinned), and raising a waiting plan (Auto only).
 */
export function chooseTask(state: HearthState, k: KeeperState, phase: Phase): void {
  const t = dayFraction(state);
  k.blocked = null;
  k.blockedJob = null;
  if (phase === 'dusk') {
    settle(state, k, 'supper', null, -1, HEARTH_TARGET);
    return;
  }
  const nightWorker = worksNights(k.id);
  const onShift = state.nightShift === k.id && t < HEARTH.nightShiftUntil;
  if (phase === 'night' && !nightWorker && !onShift) {
    settle(state, k, 'sleep', null, -1, restTarget(state, k));
    return;
  }
  if (phase === 'day' && k.workedNight && t < HEARTH.napUntil) {
    settle(state, k, 'sleep', null, -1, restTarget(state, k));
    return;
  }
  const night = phase === 'night' && nightWorker;

  const cands: Cand[] = [];
  const gear = gearJobFor(state, k);
  // Tempering is forge work, done at any hour; other gear is made by day.
  if (gear && (!night || k.id === 'kilnback')) {
    cands.push({ activity: 'craft', job: null, need: CRAFT_NEED, site: gear.site.uid, node: -1 });
  }
  const jobs = k.pin ? [k.pin] : JOBS_OF_KEEPER[k.id];
  let blockRank = BLOCK_ORDER.length;
  for (const job of jobs) {
    const e = evalJob(state, k, job, night);
    if (e.need > 0) {
      cands.push({ activity: 'work', job, need: e.need, site: e.site, node: e.node });
    } else if (e.blocked) {
      // A building whose plan the traveller does not have yet is not something to ask for.
      const needs = JOB_DEFS[job].site;
      if (e.blocked === 'noBuilding' && needs && !state.plans.includes(needs)) continue;
      const rank = BLOCK_ORDER.indexOf(e.blocked);
      // Between two missing buildings, name the keeper's own (Pailican: the still).
      const own =
        rank === blockRank &&
        e.blocked === 'noBuilding' &&
        needs !== null &&
        KEEPER_DEFS[k.id].unlocks.includes(needs);
      if (rank < blockRank || own) {
        blockRank = rank;
        k.blocked = e.blocked;
        k.blockedJob = job;
      }
    }
  }
  if (!k.pin && !night && k.id !== 'grubble') {
    const site = firstUnderWork(state);
    if (site) {
      cands.push({ activity: 'raise', job: null, need: RAISE_NEED, site: site.uid, node: -1 });
    }
  }

  let best: Cand | null = null;
  let current: Cand | null = null;
  for (const c of cands) {
    if (!best || c.need > best.need) best = c;
    if (c.activity === k.activity && c.job === k.job) current = c;
  }
  // A piece on the bench calls its maker at once (D-049.5): an awake maker goes to it before
  // any other work and stays until it is done, so no piece is left a day behind the beds.
  if (cands[0]?.activity === 'craft') best = cands[0];
  if (!best) {
    if (phase === 'night') {
      settle(state, k, 'sleep', null, -1, restTarget(state, k));
      return;
    }
    settle(state, k, 'idle', null, -1, HEARTH_TARGET);
    return;
  }
  // Stay with the work in hand unless something else is clearly more needed.
  // Fetching loose goods is never held on to: any real work takes its place at once.
  const stopgap = current !== null && current.job === 'hauling' && current.need === FORAGE.need;
  const margin = stopgap ? 0 : HEARTH.switchMargin;
  const stay = current !== null && best.activity !== 'craft' && best.need <= current.need + margin;
  const pick = stay && current ? current : best;
  settle(state, k, pick.activity, pick.job, pick.site, targetFor(state, k, pick));
  if (pick.activity === 'work' && pick.job === 'gathering') k.target.uid = pick.node;
}

/** Add work to a site's outputs; whole units are left waiting there until the site is full. */
function produce(state: HearthState, b: BuildingState, job: JobId, amount: number): void {
  const outputs = JOB_DEFS[job].outputs;
  for (let i = 0; i < outputs.length; i++) {
    const out = outputs[i]!;
    b.acc[i] = (b.acc[i] ?? 0) + (out.perDay / WORK_DAY) * amount;
    while (b.acc[i]! >= 1) {
      if (siteFull(b)) {
        b.acc[i] = 0.999;
        break;
      }
      b.acc[i]! -= 1;
      leaveAtSite(state, b, out.res);
    }
  }
}

/** Brewing and smelting: take the inputs for one unit from the store, then work it through. */
function produceBatch(state: HearthState, b: BuildingState, job: JobId, amount: number): boolean {
  const def = JOB_DEFS[job];
  if (!b.batch) {
    if (!canPay(state.stock, def.inputs) || siteFull(b)) return false;
    pay(state, def.inputs);
    b.batch = true;
  }
  const out = def.outputs[0]!;
  b.acc[0] = (b.acc[0] ?? 0) + (out.perDay / WORK_DAY) * amount;
  if (b.acc[0]! >= 1) {
    b.acc[0]! -= 1;
    b.batch = false;
    leaveAtSite(state, b, out.res);
  }
  return true;
}

function haulStep(state: HearthState, k: KeeperState, work: number): void {
  if (!k.haul) {
    k.haul =
      k.target.place === 'wild'
        ? { site: -1, node: k.target.uid, phase: 'out', t: FORAGE.legSeconds, load: zeroStock() }
        : { site: k.site, phase: 'out', t: HEARTH.haulLegSeconds, load: zeroStock() };
  }
  const h = k.haul;
  h.t -= work;
  if (h.t > 0) return;
  if (h.phase === 'out' && h.node !== undefined && h.node >= 0) {
    // At the deadwood or the loose stone: pick up a small load, if any is left and fits.
    const node = nodeOf(state, h.node);
    const n = node ? Math.min(Math.floor(node.amount), FORAGE.load, storeRoom(state, node.res)) : 0;
    if (!node || n <= 0) {
      k.haul = null;
      return;
    }
    node.amount -= n;
    h.load[node.res] += n;
    h.phase = 'back';
    h.t = FORAGE.legSeconds;
    const store = firstBuilt(state, 'storeShelf');
    k.target = store ? { place: 'store', uid: store.uid } : HEARTH_TARGET;
  } else if (h.phase === 'out') {
    const b = buildingOf(state, h.site);
    let room = HEARTH.haulLoad;
    if (b) {
      for (const res of RESOURCES) {
        const n = Math.min(b.waiting[res], storeRoom(state, res), room);
        if (n <= 0) continue;
        b.waiting[res] -= n;
        state.tally.taken[res] += n;
        h.load[res] += n;
        room -= n;
      }
    }
    if (room === HEARTH.haulLoad) {
      k.haul = null;
      return;
    }
    h.phase = 'back';
    h.t = HEARTH.haulLegSeconds;
    const store = firstBuilt(state, 'storeShelf');
    k.target = store ? { place: 'store', uid: store.uid } : HEARTH_TARGET;
  } else {
    deliver(state, k);
  }
}

/**
 * The benches work on their own: every started piece whose bench stands gains `BENCH.rate`
 * effort a second, day and night, with nobody at it (D-049.5). Called once a tick, before the
 * keepers, so time away counts exactly as time at home does.
 */
export function benchWork(state: HearthState, dt: number): void {
  const queue = state.gearQueue;
  for (let i = queue.length - 1; i >= 0; i--) {
    const job = queue[i]!;
    const def = GEAR_DEFS[job.gear][job.toLevel - 1]!;
    if (!firstBuilt(state, def.at)) continue;
    job.progress += BENCH.rate * dt;
    if (job.progress >= def.effort) finishGear(state, def.maker, job);
  }
}

/** Finish a gear step: the traveller's gear goes up a level. */
export function finishGear(state: HearthState, keeper: KeeperId | null, job: GearJob): void {
  state.gearQueue.splice(state.gearQueue.indexOf(job), 1);
  state.gear[job.gear] = job.toLevel;
  state.events.push({ type: 'gearFinished', gear: job.gear, level: job.toLevel, keeper });
  refreshRank(state);
}

/**
 * Do one tick of the keeper's chosen task. `watered` is whether Pailican is watering this
 * tick (beds grow twice as fast).
 */
export function applyTask(state: HearthState, k: KeeperState, dt: number, watered: boolean): void {
  const work = dt * paceOf(k);
  let useful = true;
  if (k.activity === 'work' && k.job) {
    const site = k.site >= 0 ? buildingOf(state, k.site) : null;
    switch (k.job) {
      case 'hauling':
        // Fetching loose goods is a stopgap, not a day's work: it teaches the keeper nothing.
        useful = !fetchingLoose(k);
        haulStep(state, k, work);
        break;
      case 'lumber':
      case 'quarrying':
        if (site) produce(state, site, k.job, work * levelMult(site));
        break;
      case 'planting':
        // Tumblemoss tends every bed; each grows on its own.
        for (const b of state.buildings) {
          if (b.kind !== 'gardenBed' || !b.built) continue;
          produce(state, b, 'planting', work * levelMult(b) * (watered ? 2 : 1));
        }
        break;
      case 'gathering': {
        k.acc += (JOB_DEFS.gathering.outputs[0]!.perDay / WORK_DAY) * work;
        if (k.acc >= 1) {
          k.acc -= 1;
          const node = state.nodes.find((n) => n.id === k.target.uid);
          if (node && node.amount >= 1) {
            node.amount -= 1;
            putIn(state, node.res, 1);
          }
        }
        break;
      }
      case 'brewing':
      case 'smelting':
        useful = site ? produceBatch(state, site, k.job, work * levelMult(site)) : false;
        break;
      case 'building':
        if (site && underWork(site)) contribute(state, site, work * HEARTH.builderMult);
        break;
      case 'kindling':
        state.kindle = Math.min(1, state.kindle + (HEARTH.kindlePerDay / WORK_DAY) * work);
        break;
      case 'charging':
        if (site) {
          const cap = levelMult(site);
          site.charge = Math.min(cap, site.charge + ((CHARGE_PER_DAY * cap) / WORK_DAY) * work);
        }
        break;
      case 'watering':
      case 'nightWatch':
        break;
    }
  } else if (k.activity === 'raise') {
    const site = buildingOf(state, k.site);
    if (site && underWork(site)) contribute(state, site, work);
  } else if (k.activity === 'craft') {
    const gear = gearJobFor(state, k);
    if (gear) {
      gear.job.progress += work;
      const def = GEAR_DEFS[gear.job.gear][gear.job.toLevel - 1]!;
      if (gear.job.progress >= def.effort) finishGear(state, k.id, gear.job);
    }
  } else {
    useful = false;
  }
  if (useful) {
    k.workedToday += dt;
    if (phaseOf(state) === 'night' && worksNights(k.id)) k.workedNight = true;
  }
}
