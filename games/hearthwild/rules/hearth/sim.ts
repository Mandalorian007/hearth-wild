/** The hearth's clock: ticks, dawn, dusk, night, and the Hollow at the edge of the light. */
import { TROUGH_SKILL_MULT } from '../../content/buildings';
import { HEARTH, WILD_NODES } from '../../content/hearth';
import { JOB_DEFS, KEEPER_DEFS, SKILL } from '../../content/keepers';
import { chance, pick } from '../rng';
import {
  BLESSING_OF_KEEPER,
  type BuildingId,
  JOBS,
  JOBS_OF_KEEPER,
  type JobId,
  type KeeperId,
  type Stock,
} from '../types';
import {
  DAY,
  firstBuilt,
  inHearthLight,
  keeperOf,
  levelMult,
  nestOf,
  phaseOf,
  refreshRank,
  takeOut,
  tierOfSkill,
} from './core';
import { applyTask, benchWork, chooseTask, evalJob } from './keepers';
import type { BuildingState, HearthEvent, HearthState } from './types';

const TICK = HEARTH.tickSeconds;
const DUSK = Math.round(DAY * HEARTH.duskAt);
const NIGHT = Math.round(DAY * HEARTH.nightAt);
const HOLLOW = Math.round(DAY * HEARTH.hollowAt);
const HOLLOW_GONE = Math.round(DAY * HEARTH.hollowGoneAt);

/** Dusk: supper from the store in arrival order, then Glimmoth lights the lamps. */
function onDusk(state: HearthState): void {
  state.events.push({ type: 'dusk', day: state.day });
  for (const k of state.keepers) {
    k.workedNight = false;
    const appetite = KEEPER_DEFS[k.id].appetite;
    if (state.stock.berries >= appetite) {
      takeOut(state, 'berries', appetite);
      k.fed = true;
      state.events.push({ type: 'ate', keeper: k.id, berries: appetite });
    } else {
      k.fed = false;
      k.mended = false;
      state.events.push({ type: 'wentHungry', keeper: k.id });
    }
  }
  const dynamo = firstBuilt(state, 'dynamo');
  const glimmoth = keeperOf(state, 'glimmoth');
  state.lampsLit = false;
  if (dynamo && glimmoth) {
    if (!glimmoth.fed) {
      state.events.push({ type: 'lampsDark', reason: 'hungry' });
    } else if (dynamo.charge < 1) {
      state.events.push({ type: 'lampsDark', reason: 'charge' });
    } else {
      dynamo.charge -= 1;
      state.lampsLit = true;
      state.events.push({ type: 'lampsLit' });
    }
  }
}

/** Night falls: with the lamps lit, the keeper with the most pressing work takes one shift. */
function onNight(state: HearthState): void {
  state.events.push({ type: 'night', day: state.day });
  state.nightShift = null;
  if (!state.lampsLit) return;
  let best: KeeperId | null = null;
  let bestNeed = 0;
  for (const k of state.keepers) {
    if (KEEPER_DEFS[k.id].nocturnal) continue;
    const jobs = k.pin ? [k.pin] : JOBS_OF_KEEPER[k.id];
    for (const job of jobs) {
      const need = evalJob(state, k, job, false).need;
      if (need > bestNeed) {
        bestNeed = need;
        best = k.id;
      }
    }
  }
  if (best) {
    state.nightShift = best;
    state.events.push({ type: 'nightShift', keeper: best });
  }
}

/** The job that makes goods at each kind of building (the buildings a Hollow can leave cold). */
const MAKING: Partial<Record<BuildingId, JobId>> = {};
for (const job of JOBS) {
  const def = JOB_DEFS[job];
  if (def.site && def.outputs.length > 0) MAKING[def.site] = job;
}

/**
 * What a Hollow's cold costs a making building: `HEARTH.snuffShare` of a work day of each thing
 * it makes at its level, at least one. Empty for a building that makes nothing.
 */
export function coldCost(b: BuildingState): Partial<Stock> {
  const cost: Partial<Stock> = {};
  const job = MAKING[b.kind];
  if (!job) return cost;
  for (const out of JOB_DEFS[job].outputs) {
    cost[out.res] = Math.max(1, Math.round(out.perDay * levelMult(b) * HEARTH.snuffShare));
  }
  return cost;
}

/**
 * After dark a Hollow may test the light (game-design §5). It turns back if Glimmoth keeps
 * watch, if the lamps are lit, or if everything built stands inside the hearthstone's circle.
 * Otherwise it reaches one building outside the light. A building that makes goods is left
 * cold: the next goods it makes (`coldCost`, a quarter of a day's work) are lost. Any other
 * building it only walks around. Never keepers, never the store, never goods already made.
 */
function onHollow(state: HearthState): void {
  if (state.keepers.length === 0) return;
  if (!chance(state.rng, HEARTH.hollowChance)) return;
  const glimmoth = keeperOf(state, 'glimmoth');
  let event: Extract<HearthEvent, { type: 'hollow' }>;
  if (glimmoth && glimmoth.activity === 'work' && glimmoth.job === 'nightWatch') {
    event = { type: 'hollow', outcome: 'watch', building: -1, kind: null, lost: {} };
  } else if (state.lampsLit) {
    event = { type: 'hollow', outcome: 'lamps', building: -1, kind: null, lost: {} };
  } else {
    const outside: BuildingState[] = [];
    const making: BuildingState[] = [];
    for (const b of state.buildings) {
      if (!b.built || b.kind === 'storeShelf' || inHearthLight(state, b)) continue;
      outside.push(b);
      if (MAKING[b.kind]) making.push(b);
    }
    if (outside.length === 0) {
      event = { type: 'hollow', outcome: 'light', building: -1, kind: null, lost: {} };
    } else if (making.length === 0) {
      const b = pick(state.rng, outside);
      event = { type: 'hollow', outcome: 'prowled', building: b.uid, kind: b.kind, lost: {} };
    } else {
      const b = pick(state.rng, making);
      const lost = coldCost(b);
      const outputs = JOB_DEFS[MAKING[b.kind]!].outputs;
      // A building already cold is not made colder: the cost is set, not added.
      for (let i = 0; i < outputs.length; i++) b.cold[i] = lost[outputs[i]!.res] ?? 0;
      event = { type: 'hollow', outcome: 'snuffed', building: b.uid, kind: b.kind, lost };
    }
  }
  state.hollow = { outcome: event.outcome, target: event.building };
  state.events.push(event);
}

/** Dawn: who slept in a nest, who learned from yesterday's work, and whose blessing rose. */
function onDawn(state: HearthState): void {
  state.lampsLit = false;
  state.nightShift = null;
  state.hollow = null;
  const trough = firstBuilt(state, 'trough') ? TROUGH_SKILL_MULT : 1;
  const bench = firstBuilt(state, 'mendingBench') !== null;
  for (const k of state.keepers) {
    if (k.workedToday >= SKILL.minWorkSeconds) {
      const before = tierOfSkill(k.skill);
      k.skill += trough * (k.fed && k.rested ? 1 : SKILL.uncaredRate);
      const tier = tierOfSkill(k.skill);
      if (tier > before) {
        const blessing = BLESSING_OF_KEEPER[k.id];
        state.events.push({ type: 'tierRose', keeper: k.id, blessing, tier });
        state.news.push({ id: 'new.tier', params: { blessing, tier } });
      }
    }
    k.workedToday = 0;
    k.rested = nestOf(state, k.id) !== null;
    if (!k.rested) state.events.push({ type: 'sleptRough', keeper: k.id });
    // The mending bench: a blessing dimmed by hunger or a night on the ground is whole at dawn.
    k.mended = bench && (!k.fed || !k.rested);
  }
  state.events.push({ type: 'dawn', day: state.day });
  refreshRank(state);
}

/** Advance the hearth by one fixed tick. */
export function tick(state: HearthState): void {
  const prev = state.time;
  state.time += TICK;
  const now = state.time;
  if (prev < DUSK && now >= DUSK) onDusk(state);
  if (prev < NIGHT && now >= NIGHT) onNight(state);
  if (prev < HOLLOW && now >= HOLLOW) onHollow(state);
  if (prev < HOLLOW_GONE && now >= HOLLOW_GONE) state.hollow = null;
  if (now >= DAY) {
    state.time -= DAY;
    state.day++;
    onDawn(state);
  }

  // A late supper: a keeper that went hungry eats as soon as the store holds its supper, and
  // its blessing is whole again at once.
  for (const k of state.keepers) {
    if (k.fed) continue;
    const appetite = KEEPER_DEFS[k.id].appetite;
    if (state.stock.berries < appetite) continue;
    takeOut(state, 'berries', appetite);
    k.fed = true;
    state.events.push({ type: 'ate', keeper: k.id, berries: appetite, late: true });
  }

  const phase = phaseOf(state);
  for (const k of state.keepers) chooseTask(state, k, phase);
  benchWork(state, TICK);
  const pailican = keeperOf(state, 'pailican');
  const watered = pailican?.activity === 'work' && pailican.job === 'watering';
  for (const k of state.keepers) applyTask(state, k, TICK, watered);

  for (const n of state.nodes) {
    if (n.amount >= n.max) continue;
    n.regrow += ((WILD_NODES[n.id]?.regrowPerDay ?? 0) / DAY) * TICK;
    if (n.regrow >= 1) {
      n.regrow -= 1;
      n.amount += 1;
    }
  }
  state.kindle = Math.max(0, state.kindle - (HEARTH.kindleDecayPerDay / DAY) * TICK);
}

/**
 * Step the hearth by `dtSeconds` of home time. The sim runs in fixed ticks, so the result
 * does not depend on the frame rate. Events since the last call are appended to `out`
 * (pass a reused array to avoid allocating each frame) and returned.
 */
export function stepHearth(
  state: HearthState,
  dtSeconds: number,
  out: HearthEvent[] = [],
): HearthEvent[] {
  state.acc += dtSeconds;
  while (state.acc >= TICK) {
    state.acc -= TICK;
    tick(state);
  }
  return drainEvents(state, out);
}

/** Move pending events into `out`. */
export function drainEvents(state: HearthState, out: HearthEvent[] = []): HearthEvent[] {
  for (const e of state.events) out.push(e);
  state.events.length = 0;
  return out;
}
