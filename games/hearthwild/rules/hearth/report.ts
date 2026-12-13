/**
 * "While you are away" and "When you come home": run the hearth forward and say, in
 * structured lines, exactly what happened. Every line is built from events and from the
 * difference between the hearth before and after, so it cannot say anything untrue.
 */
import { HEARTH } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import type { HearthLineId, LineParams } from '../../content/lines/hearth';
import {
  BLESSING_OF_KEEPER,
  BUILDINGS,
  type BuildingId,
  type GearId,
  type JobId,
  type KeeperId,
  RESOURCES,
  type Stock,
} from '../types';
import { planShortfall, planWaiting } from './advice';
import { DAY, phaseOf, underWork, waitingTotal, zeroStock } from './core';
import { fetchingLoose } from './keepers';
import { drainEvents, tick } from './sim';
import type {
  BlockReason,
  HearthEvent,
  HearthState,
  HomecomingReport,
  ReportLine,
  Tone,
} from './types';

interface KeeperStats {
  /** Ticks of daylight the keeper was awake for. */
  day: number;
  /** Ticks the keeper was up and about (not at supper or asleep), day or night. */
  awake: number;
  idle: number;
  /** Daylight ticks spent fetching loose goods from the meadow, for want of other work. */
  forage: number;
  /** Ticks a job was blocked for each reason, and the job it was. */
  blocked: Partial<Record<BlockReason, number>>;
  blockedJob: Partial<Record<BlockReason, JobId>>;
  ticks: number;
}

type Stats = Partial<Record<KeeperId, KeeperStats>>;

function sample(state: HearthState, stats: Stats): void {
  const day = phaseOf(state) === 'day';
  for (const k of state.keepers) {
    let s = stats[k.id];
    if (!s) {
      s = { day: 0, awake: 0, idle: 0, forage: 0, blocked: {}, blockedJob: {}, ticks: 0 };
      stats[k.id] = s;
    }
    s.ticks++;
    if (k.activity !== 'sleep' && k.activity !== 'supper') s.awake++;
    if (day && k.activity !== 'sleep') {
      s.day++;
      if (k.activity === 'idle') s.idle++;
      else if (fetchingLoose(k)) s.forage++;
    }
    if (k.blocked && k.blockedJob) {
      s.blocked[k.blocked] = (s.blocked[k.blocked] ?? 0) + 1;
      s.blockedJob[k.blocked] = k.blockedJob;
    }
  }
}

function count<T extends string>(map: Partial<Record<T, number>>, key: T, n = 1): void {
  map[key] = (map[key] ?? 0) + n;
}

function buildReport(
  kind: 'away' | 'rest',
  days: number,
  fromDay: number,
  before: Stock,
  state: HearthState,
  events: HearthEvent[],
  stats: Stats,
): HomecomingReport {
  const lines: ReportLine[] = [];
  const say = (id: HearthLineId, tone: Tone, params: LineParams = {}) =>
    lines.push({ id, params, tone });

  // Goods: the store's net change, split into what it gained and what it is down.
  const delta = zeroStock();
  const gained: LineParams = {};
  const used: LineParams = {};
  let anyGained = false;
  let anyUsed = false;
  for (const res of RESOURCES) {
    delta[res] = state.stock[res] - before[res];
    if (delta[res] > 0) {
      gained[res] = delta[res];
      anyGained = true;
    } else if (delta[res] < 0) {
      used[res] = -delta[res];
      anyUsed = true;
    }
  }
  if (kind === 'away') {
    if (anyGained) say('home.away.gained', 'good', { days, ...gained });
    else say('home.away.quiet', 'neutral', { days });
  } else if (anyGained) say('home.rest.gained', 'good', gained);
  else say('home.rest.quiet', 'neutral');
  if (anyUsed) say('home.used', 'neutral', used);

  const hungry: Partial<Record<KeeperId, number>> = {};
  const rough: Partial<Record<KeeperId, number>> = {};
  const hollows: Partial<Record<'light' | 'lamps' | 'watch', number>> = {};
  const snuffed: Partial<Record<BuildingId, Stock>> = {};
  const prowled: Partial<Record<BuildingId, number>> = {};
  const dark: Partial<Record<'charge' | 'hungry', number>> = {};
  let keeperHauled = false;

  for (const e of events) {
    switch (e.type) {
      case 'built':
        say('home.built', 'good', { building: e.kind });
        break;
      case 'upgraded':
        say('home.upgraded', 'good', { building: e.kind, level: e.level });
        break;
      case 'gearFinished':
        // A piece nobody was needed for (the first staff) names no keeper: the bench made it.
        say(
          gearLine(e.gear, e.level),
          'good',
          e.keeper
            ? { keeper: e.keeper, gear: e.gear, level: e.level }
            : { gear: e.gear, level: e.level },
        );
        break;
      case 'tierRose':
        say(e.tier === 3 ? 'home.tier3' : 'home.tier2', 'good', {
          keeper: e.keeper,
          blessing: e.blessing,
          tier: e.tier,
        });
        break;
      case 'rankRose':
        say('home.rank', 'good', { rank: e.rank });
        break;
      case 'slotOpened':
        say('home.slot', 'good', { slots: e.slots });
        break;
      case 'wentHungry':
        count(hungry, e.keeper);
        break;
      case 'sleptRough':
        count(rough, e.keeper);
        break;
      case 'lampsDark':
        count(dark, e.reason);
        break;
      case 'hauled':
        if (e.by !== 'traveller' && !e.wild) keeperHauled = true;
        break;
      case 'hollow':
        if (e.outcome === 'snuffed' && e.kind) {
          const lost = snuffed[e.kind] ?? zeroStock();
          snuffed[e.kind] = lost;
          for (const res of RESOURCES) lost[res] += e.lost[res] ?? 0;
        } else if (e.outcome === 'prowled' && e.kind) {
          count(prowled, e.kind);
        } else if (e.outcome !== 'snuffed' && e.outcome !== 'prowled') {
          count(hollows, e.outcome);
        }
        break;
      default:
        break;
    }
  }

  // Sites still waiting to be raised.
  for (const b of state.buildings) {
    if (underWork(b) && !b.built) say('home.unbuilt', 'care', { building: b.kind });
  }

  // Care: hunger and rest, each with the blessing it dims.
  for (const k of state.keepers) {
    const blessing = BLESSING_OF_KEEPER[k.id];
    const nights = hungry[k.id] ?? 0;
    if (nights > 0) {
      if (!k.fed) {
        say(k.mended ? 'home.hungryMended' : 'home.hungry', 'care', {
          keeper: k.id,
          blessing,
          nights,
        });
      } else say('home.hungryFed', 'neutral', { keeper: k.id, nights });
    }
    if ((rough[k.id] ?? 0) > 0 && !k.rested) {
      say(k.mended ? 'home.tiredMended' : 'home.tired', 'care', { keeper: k.id, blessing });
    }
  }

  // Work that could not happen, with the cause the traveller can act on.
  for (const k of state.keepers) {
    const s = stats[k.id];
    if (!s || s.awake === 0) continue;
    const half = s.awake / 2;
    if ((s.blocked.needsOre ?? 0) > half) say('home.lacks.ore', 'care', { keeper: k.id });
    else if ((s.blocked.needsBerries ?? 0) > half) {
      say('home.lacks.berries', 'care', { keeper: k.id });
    } else if (s.day > 0 && s.idle + s.forage > s.day / 2) {
      // Fetching loose goods is a stopgap, so it counts as having little to do.
      const slack = s.idle + s.forage;
      const full = s.blocked.siteFull ?? 0;
      const none = s.blocked.noBuilding ?? 0;
      const fullSite = s.blockedJob.siteFull ? JOB_DEFS[s.blockedJob.siteFull].site : null;
      const noSite = s.blockedJob.noBuilding ? JOB_DEFS[s.blockedJob.noBuilding].site : null;
      if ((s.blocked.storeFull ?? 0) > slack / 2) {
        say('home.idle.storeFull', 'care', { keeper: k.id });
      } else if (full >= none && full > slack / 2 && fullSite) {
        say('home.idle.siteFull', 'care', { keeper: k.id, building: fullSite });
      } else if (none > slack / 2 && noSite) {
        // Only advise what can be done: set the plan down if the store can pay for it, else
        // say what to gather. A plan already set down is the "not finished" line's business.
        const short = planShortfall(state, noSite);
        if (planWaiting(state, noSite)) {
          // Said above by `home.unbuilt`.
        } else if (short) {
          say('home.idle.noBuilding.short', 'care', { keeper: k.id, building: noSite, ...short });
        } else say('home.idle.noBuilding', 'care', { keeper: k.id, building: noSite });
      } else if (s.idle > s.day / 2) say('home.idle.nothing', 'care', { keeper: k.id });
    }
  }

  // Goods nobody carried in.
  if (!keeperHauled) {
    for (const kind of BUILDINGS) {
      const waiting = zeroStock();
      let n = 0;
      for (const b of state.buildings) {
        if (b.kind !== kind) continue;
        for (const res of RESOURCES) waiting[res] += b.waiting[res];
        n += waitingTotal(b);
      }
      if (n > 0) say('home.waiting', 'care', { building: kind, ...waiting });
    }
  }

  // The lamps and the Hollow.
  if (dark.hungry) say('home.lampsDark.hungry', 'care', { nights: dark.hungry });
  if (dark.charge) say('home.lampsDark.charge', 'care', { nights: dark.charge });
  if (hollows.watch) say('home.hollow.watch', 'good', { nights: hollows.watch });
  if (hollows.lamps) say('home.hollow.lamps', 'good', { nights: hollows.lamps });
  if (hollows.light) say('home.hollow.light', 'good', { nights: hollows.light });
  for (const kind of BUILDINGS) {
    const lost = snuffed[kind];
    if (lost) say('home.hollow.snuffed', 'care', { building: kind, ...lost });
    else if (prowled[kind]) say('home.hollow.prowled', 'care', { building: kind });
  }

  if (state.keepers.length === 0) say('home.nobody', 'neutral');
  else if (!lines.some((l) => l.tone === 'care') && state.keepers.every((k) => k.fed && k.rested)) {
    say('home.allWell', 'good');
  }

  return { kind, days, fromDay, toDay: state.day, delta, lines, events };
}

function gearLine(gear: GearId, level: number): HearthLineId {
  return `home.gear.${gear}${level}` as HearthLineId;
}

function run(state: HearthState, ticks: number, kind: 'away' | 'rest', days: number) {
  const before = { ...state.stock };
  const fromDay = state.day;
  const stats: Stats = {};
  for (let i = 0; i < ticks; i++) {
    tick(state);
    sample(state, stats);
  }
  state.acc = 0;
  return buildReport(kind, days, fromDay, before, state, drainEvents(state), stats);
}

/**
 * The traveller is away for `days` (2 for an expedition, 1 after falling). The hearth runs
 * on without them and they come home mid-morning, `days` dawns later, to this report.
 * Call `addLight` / `addLoot` first so a rank they earn is part of the report, and
 * `addKeeper` after, so the new keeper starts its first day with the traveller home.
 */
export function simulateAway(state: HearthState, days: number): HomecomingReport {
  const whole = Math.max(1, Math.floor(days));
  const arrive = Math.round(DAY * HEARTH.arriveAt);
  return run(state, whole * DAY - state.time + arrive, 'away', whole);
}

/** Rest at the hearthstone until the next dawn. Returns the same kind of report, for the night. */
export function restUntilMorning(state: HearthState): HomecomingReport {
  return run(state, DAY - state.time, 'rest', 0);
}
