/**
 * Keepers at work: how much each job is needed, which task a keeper takes this tick (Auto
 * or pinned), and what that task does to the hearth.
 */
import { BENCH, GEAR_DEFS } from '../../content/gear';
import { HEARTH } from '../../content/hearth';
import {
  CHARGE_PER_DAY,
  CRAFT_NEED,
  JOB_DEFS,
  KEEPER_DEFS,
  RAISE_NEED,
} from '../../content/keepers';
import {
  JOBS_OF_KEEPER,
  type JobId,
  type KeeperId,
  RESOURCES,
  type ResourceId,
  type Stock,
} from '../types';
import {
  buildingOf,
  canPay,
  contribute,
  dayFraction,
  firstBuilt,
  firstUnderWork,
  keeperOf,
  levelMult,
  nestOf,
  pay,
  phaseOf,
  putIn,
  refreshRank,
  storeRoom,
  underWork,
  WORK_DAY,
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

/**
 * Whether the store has room for anything a job makes. A job that makes nothing always has.
 * When it has none the job is blocked with 'storeFull': the one reason a making building idles.
 */
export function roomFor(state: HearthState, job: JobId): boolean {
  const outputs = JOB_DEFS[job].outputs;
  if (outputs.length === 0) return true;
  for (let i = 0; i < outputs.length; i++) {
    if (storeRoom(state, outputs[i]!.res) >= 1) return true;
  }
  return false;
}

/** The raised building a job is worked at, or why it cannot be worked there. */
function siteFor(state: HearthState, job: JobId): BuildingState | BlockReason {
  const kind = JOB_DEFS[job].site;
  const site = kind ? firstBuilt(state, kind) : null;
  if (!site) return 'noBuilding';
  return roomFor(state, job) ? site : 'storeFull';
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
 * How much a job is needed right now (0 = not at all), where it would happen, and what is
 * in the way if it cannot be done. `night` is true only for the keepers that keep night hours.
 */
export function evalJob(state: HearthState, k: KeeperState, job: JobId, night: boolean): Eval {
  const def = JOB_DEFS[job];
  switch (job) {
    case 'lumber': {
      const site = siteFor(state, job);
      if (typeof site === 'string') return blockedBy(site);
      // The woodpile is high enough: the saw rests until some of it is used.
      if (state.stock.wood >= HEARTH.woodTarget) return blockedBy('plenty');
      return wanted(def.need, site.uid);
    }
    case 'planting':
    case 'quarrying': {
      const site = siteFor(state, job);
      if (typeof site === 'string') return blockedBy(site);
      return wanted(def.need, site.uid);
    }
    case 'watering': {
      const site = firstBuilt(state, 'gardenBed');
      if (!site) return blockedBy('noBuilding');
      // Water only does good on beds that are being planted, and that have room to bear.
      if (!keeperOf(state, 'tumblemoss') || !roomFor(state, 'planting')) return NONE;
      return wanted(def.need, site.uid);
    }
    case 'gathering': {
      const { node, urgent } = gatherNode(state);
      if (node < 0) return blockedBy('nothingToGather');
      return wanted(urgent ? def.need : def.needLow, -1, node);
    }
    case 'brewing': {
      const site = siteFor(state, job);
      if (typeof site === 'string') return blockedBy(site);
      const tonics = state.stock.tonics + (site.batch ? 1 : 0);
      if (tonics >= HEARTH.tonicTarget) return blockedBy('plenty');
      const spare = state.stock.berries - HEARTH.brewReserve;
      if (needsInputs(site) && spare < (def.inputs.berries ?? 0)) return blockedBy('needsBerries');
      return wanted(def.need, site.uid);
    }
    case 'smelting': {
      const site = siteFor(state, job);
      if (typeof site === 'string') return blockedBy(site);
      if (needsInputs(site) && !canPay(state.stock, def.inputs)) return blockedBy('needsOre');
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
  'noBuilding',
  'nothingToGather',
  'plenty',
];

export function nonZero(stock: Partial<Stock>): Partial<Stock> {
  const out: Partial<Stock> = {};
  for (const res of RESOURCES) if ((stock[res] ?? 0) > 0) out[res] = stock[res]!;
  return out;
}

function settle(
  k: KeeperState,
  activity: Activity,
  job: JobId | null,
  site: number,
  target: KeeperTarget,
): void {
  k.activity = activity;
  k.job = job;
  k.site = site;
  k.target = target;
}

function restTarget(state: HearthState, k: KeeperState): KeeperTarget {
  const nest = nestOf(state, k.id);
  return nest ? { place: 'nest', uid: nest.uid } : HEARTH_TARGET;
}

function targetFor(c: Cand): KeeperTarget {
  if (c.activity === 'work' && c.job === 'gathering') return { place: 'wild', uid: c.node };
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
    settle(k, 'supper', null, -1, HEARTH_TARGET);
    return;
  }
  const nightWorker = worksNights(k.id);
  const onShift = state.nightShift === k.id && t < HEARTH.nightShiftUntil;
  if (phase === 'night' && !nightWorker && !onShift) {
    settle(k, 'sleep', null, -1, restTarget(state, k));
    return;
  }
  if (phase === 'day' && k.workedNight && t < HEARTH.napUntil) {
    settle(k, 'sleep', null, -1, restTarget(state, k));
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
      settle(k, 'sleep', null, -1, restTarget(state, k));
      return;
    }
    settle(k, 'idle', null, -1, HEARTH_TARGET);
    return;
  }
  // Stay with the work in hand unless something else is clearly more needed.
  const stay =
    current !== null &&
    best.activity !== 'craft' &&
    best.need <= current.need + HEARTH.switchMargin;
  const pick = stay && current ? current : best;
  settle(k, pick.activity, pick.job, pick.site, targetFor(pick));
  if (pick.activity === 'work' && pick.job === 'gathering') k.target.uid = pick.node;
}

/** A batch building takes inputs for its next unit, unless a Hollow's cold has that unit. */
function needsInputs(b: BuildingState): boolean {
  return !b.batch && (b.cold[0] ?? 0) <= 0;
}

/**
 * One thing a keeper made goes into the store, there and then (D-055). The `hauled` event is
 * a picture cue for the scene (the keeper seen carrying a bundle in); no rule reads it.
 */
function store(state: HearthState, k: KeeperState, b: BuildingState, res: ResourceId): void {
  putIn(state, res, 1);
  state.tally.made[res] += 1;
  state.events.push({ type: 'hauled', by: k.id, goods: { [res]: 1 }, from: b.uid });
}

/**
 * Add work to a building's outputs; each whole unit is in the store at once. An output the
 * store has no room for is held just short of its next unit, so nothing is lost. While a
 * Hollow's cold is on the building, the units it makes are lost instead of stored.
 */
function produce(
  state: HearthState,
  k: KeeperState,
  b: BuildingState,
  job: JobId,
  amount: number,
): void {
  const outputs = JOB_DEFS[job].outputs;
  for (let i = 0; i < outputs.length; i++) {
    const out = outputs[i]!;
    b.acc[i] = (b.acc[i] ?? 0) + (out.perDay / WORK_DAY) * amount;
    while (b.acc[i]! >= 1) {
      if ((b.cold[i] ?? 0) > 0) {
        b.acc[i]! -= 1;
        b.cold[i]! -= 1;
        state.tally.snuffed[out.res] += 1;
        continue;
      }
      if (storeRoom(state, out.res) < 1) {
        b.acc[i] = 0.999;
        break;
      }
      b.acc[i]! -= 1;
      store(state, k, b, out.res);
    }
  }
}

/**
 * Brewing and smelting: take the inputs for one unit from the store, then work it through.
 * A unit a Hollow's cold has claimed takes no inputs and is lost when it is finished.
 */
function produceBatch(
  state: HearthState,
  k: KeeperState,
  b: BuildingState,
  job: JobId,
  amount: number,
): boolean {
  const def = JOB_DEFS[job];
  const out = def.outputs[0]!;
  const cold = (b.cold[0] ?? 0) > 0;
  if (!b.batch && !cold) {
    if (!canPay(state.stock, def.inputs) || storeRoom(state, out.res) < 1) return false;
    pay(state, def.inputs);
    b.batch = true;
  }
  b.acc[0] = (b.acc[0] ?? 0) + (out.perDay / WORK_DAY) * amount;
  if (b.acc[0]! < 1) return true;
  if (cold) {
    b.acc[0]! -= 1;
    b.cold[0]! -= 1;
    b.batch = false;
    state.tally.snuffed[out.res] += 1;
  } else if (storeRoom(state, out.res) < 1) {
    b.acc[0] = 0.999;
  } else {
    b.acc[0]! -= 1;
    b.batch = false;
    store(state, k, b, out.res);
  }
  return true;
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
      case 'lumber':
      case 'quarrying':
        if (site) produce(state, k, site, k.job, work * levelMult(site));
        break;
      case 'planting':
        // Tumblemoss tends every bed; each grows on its own.
        for (const b of state.buildings) {
          if (b.kind !== 'gardenBed' || !b.built) continue;
          produce(state, k, b, 'planting', work * levelMult(b) * (watered ? 2 : 1));
        }
        break;
      case 'gathering': {
        k.acc += (JOB_DEFS.gathering.outputs[0]!.perDay / WORK_DAY) * work;
        if (k.acc >= 1) {
          k.acc -= 1;
          const node = state.nodes.find((n) => n.id === k.target.uid);
          if (node && node.amount >= 1 && storeRoom(state, node.res) >= 1) {
            node.amount -= 1;
            putIn(state, node.res, 1);
            state.events.push({ type: 'hauled', by: k.id, goods: { [node.res]: 1 }, wild: true });
          }
        }
        break;
      }
      case 'brewing':
      case 'smelting':
        useful = site ? produceBatch(state, k, site, k.job, work * levelMult(site)) : false;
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
    // A keeper resting because there is plenty of what it makes has done its day's work:
    // the rest counts towards its skill, so a full woodpile never costs it a day.
    useful = k.activity === 'idle' && k.blocked === 'plenty';
  }
  if (useful) {
    k.workedToday += dt;
    if (phaseOf(state) === 'night' && worksNights(k.id)) k.workedNight = true;
  }
}
