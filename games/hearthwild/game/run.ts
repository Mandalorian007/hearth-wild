/**
 * An expedition run and its homecoming (contract C9). Pure: no engine, no DOM.
 *
 * While the traveller is out, the flow banks what each stage hands over (`bankStage`). When they
 * come home (with a new keeper, after a fall, or after walking home early) `applyHomecoming`
 * applies the run to the hearth in the order the hearth rules ask for:
 *
 *   setPack → addLight / addLoot → simulateAway → report → addKeeper
 *
 * and returns everything the homecoming page says. Every line of that page is built from the
 * report and from the hearth before and after, so it cannot say anything untrue.
 */
import { AWAY_DAYS } from '../content/hearth';
import type { LineParams } from '../content/lines/hearth';
import {
  addKeeper,
  addLight,
  addLoot,
  type HearthState,
  hasNest,
  type ReportLine,
  setPack,
  simulateAway,
} from '../rules/hearth';
import { DESTINATIONS, isCleared, nextDestination, type ProgressState } from '../rules/progress';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type DestinationId,
  KEEPER_OF_BLESSING,
  type KeeperId,
  RESOURCES,
  type Stock,
} from '../rules/types';

/** What the expedition scene hands over when a stage ends (clear, fall or retreat). */
export interface StageResult {
  /** Flame left in the lantern. */
  flame: number;
  /** Food left in the pack. */
  berries: number;
  tonics: number;
  /** Goods gathered in this stage. */
  loot: Partial<Stock>;
  /** Light returned in this stage. */
  light: number;
}

/** What carries from one stage into the next. */
export interface Carry {
  flame: number;
  berries: number;
  tonics: number;
}

/** A run in progress: saved, so closing the book mid-expedition loses nothing gathered. */
export interface RunBank {
  destination: DestinationId;
  /** Goods gathered so far, all stages. */
  loot: Partial<Stock>;
  /** Light returned so far, all stages. */
  light: number;
  /** Flame and food as the last finished stage left them; null before the first report. */
  carry: Carry | null;
}

/** How the traveller came home. */
export type HomecomingKind = 'keeper' | 'home' | 'fell' | 'retreat';

export interface HomecomingResult {
  kind: HomecomingKind;
  destination: DestinationId;
  /** Days the hearth ran without the traveller. */
  days: number;
  /** What went into the store and the hearth from the run (what actually fitted). */
  brought: { loot: Partial<Stock>; light: number };
  /** Goods that did not fit in the store. */
  left: Partial<Stock>;
  /** The hearth's own report, in its order. */
  lines: ReportLine[];
  /** The keeper who came home with the traveller, and the blessing it lends. */
  keeper: KeeperId | null;
  blessing: BlessingId | null;
  /** A blessing slot opened when the keeper arrived (the report's own lines cover the rest). */
  slotOpened: boolean;
  rank: number;
  /**
   * The one thing worth doing next: a `journey.next.*` line id and its params (or the hearth's
   * `fix.planShort`, when the next thing is to gather for a plan).
   */
  next: { id: string; params: LineParams };
}

const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

export function newRun(destination: DestinationId): RunBank {
  return { destination, loot: {}, light: 0, carry: null };
}

/** Add one stage's result to the run. Without a result (a stub scene) nothing changes. */
export function bankStage(run: RunBank, result: StageResult | undefined): RunBank {
  if (!result) return run;
  const loot: Partial<Stock> = { ...run.loot };
  for (const res of RESOURCES) {
    const n = count(result.loot?.[res]);
    if (n > 0) loot[res] = (loot[res] ?? 0) + n;
  }
  return {
    destination: run.destination,
    loot,
    light: run.light + count(result.light),
    carry: {
      flame: Math.max(0, Number.isFinite(result.flame) ? result.flame : 0),
      berries: count(result.berries),
      tonics: count(result.tonics),
    },
  };
}

/** Make any saved value a valid run, or null. */
export function repairRun(raw: unknown): RunBank | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!(DESTINATIONS as readonly unknown[]).includes(r.destination)) return null;
  const loot: Partial<Stock> = {};
  const rawLoot = (typeof r.loot === 'object' && r.loot !== null ? r.loot : {}) as Record<
    string,
    unknown
  >;
  for (const res of RESOURCES) {
    const n = count(rawLoot[res]);
    if (n > 0) loot[res] = n;
  }
  const c = (typeof r.carry === 'object' && r.carry !== null ? r.carry : null) as Record<
    string,
    unknown
  > | null;
  return {
    destination: r.destination as DestinationId,
    loot,
    light: count(r.light),
    carry: c
      ? {
          flame: typeof c.flame === 'number' && c.flame > 0 ? c.flame : 0,
          berries: count(c.berries),
          tonics: count(c.tonics),
        }
      : null,
  };
}

/** Days away: one after a fall, two for any other expedition. */
export function awayDays(kind: HomecomingKind): number {
  return kind === 'fell' ? AWAY_DAYS.fell : AWAY_DAYS.expedition;
}

/** The first line of the report that names something the traveller can act on. */
function fromCare(lines: readonly ReportLine[]): HomecomingResult['next'] | null {
  for (const l of lines) {
    if (l.tone !== 'care') continue;
    switch (l.id) {
      case 'home.unbuilt':
        return { id: 'journey.next.build', params: l.params };
      case 'home.hungry':
        return { id: 'journey.next.food', params: l.params };
      case 'home.tired':
        return { id: 'journey.next.nest', params: l.params };
      case 'home.idle.noBuilding':
        return { id: 'journey.next.plan', params: l.params };
      case 'home.idle.noBuilding.short':
        // The store cannot pay for the plan yet: say what to gather, not "set it down".
        return { id: 'fix.planShort', params: l.params };
      case 'home.idle.siteFull':
      case 'home.waiting':
        return { id: 'journey.next.haul', params: l.params };
      case 'home.idle.storeFull':
        return { id: 'journey.next.store', params: l.params };
      case 'home.lacks.ore':
        return { id: 'journey.next.ore', params: l.params };
      case 'home.lacks.berries':
        return { id: 'journey.next.food', params: l.params };
      case 'home.hollow.snuffed':
      case 'home.hollow.prowled':
        return { id: 'journey.next.light', params: l.params };
      default:
        break;
    }
  }
  return null;
}

export function suggest(
  state: HearthState,
  progress: ProgressState,
  lines: readonly ReportLine[],
  keeper: KeeperId | null,
): HomecomingResult['next'] {
  // An open slot with nothing in it, and a blessing on the bench to put there.
  const carried = state.loadout.slice(0, state.slots);
  const bench = carried.includes(null)
    ? state.keepers.map((k) => BLESSING_OF_KEEPER[k.id]).find((b) => !state.loadout.includes(b))
    : undefined;
  // The nest comes first, as the hearth's own guide has it: a keeper that sleeps on the ground
  // dims the blessing it lends. Then the blessing, in the same breath when there is one to set.
  if (keeper && !hasNest(state, keeper)) {
    return bench
      ? { id: 'journey.next.nestThenSlot', params: { keeper, blessing: bench } }
      : { id: 'journey.next.nest', params: { keeper } };
  }
  if (bench) {
    return {
      id: 'journey.next.slot',
      params: { blessing: bench, keeper: KEEPER_OF_BLESSING[bench] },
    };
  }
  const care = fromCare(lines);
  if (care) return care;
  if (
    state.keepers.length > 0 &&
    state.pack.berries + state.pack.tonics === 0 &&
    state.stock.berries + state.stock.tonics > 0
  ) {
    return { id: 'journey.next.pack', params: {} };
  }
  const dest = nextDestination(progress);
  // The Ringworks is walked and the choice not made: the road leads only to the last page.
  if (dest === 'ringworks' && isCleared(progress, dest)) {
    return { id: 'journey.next.lastPage', params: {} };
  }
  if (dest) return { id: 'journey.next.road', params: { destination: dest } };
  return { id: 'journey.next.tend', params: {} };
}

/**
 * Apply a run to the hearth (mutates `state`) and say what happened. `progress` is the story
 * as it stands after the run (the region already freed when a keeper comes home).
 */
export function applyHomecoming(
  state: HearthState,
  progress: ProgressState,
  run: RunBank,
  kind: HomecomingKind,
  keeper: KeeperId | null,
): HomecomingResult {
  // 1. The pack keeps only what was not eaten on the road.
  if (run.carry) setPack(state, run.carry.berries, run.carry.tonics);

  // 2. Light and goods, first, so a rank they earn is part of the report.
  addLight(state, run.light);
  const before = { ...state.stock };
  addLoot(state, run.loot);
  const stored: Partial<Stock> = {};
  const left: Partial<Stock> = {};
  for (const res of RESOURCES) {
    const got = state.stock[res] - before[res];
    const lost = count(run.loot[res]) - got;
    if (got > 0) stored[res] = got;
    if (lost > 0) left[res] = lost;
  }

  // 3. The hearth runs on without the traveller.
  const days = awayDays(kind);
  const report = simulateAway(state, days);

  // 4. The new keeper starts its first day with the traveller home.
  const slots = state.slots;
  let arrived: KeeperId | null = null;
  if (keeper && addKeeper(state, keeper).ok) arrived = keeper;

  return {
    kind: arrived ? 'keeper' : kind === 'keeper' ? 'home' : kind,
    destination: run.destination,
    days: report.days,
    brought: { loot: stored, light: run.light },
    left,
    lines: report.lines,
    keeper: arrived,
    blessing: arrived ? BLESSING_OF_KEEPER[arrived] : null,
    slotOpened: state.slots > slots,
    rank: state.rank,
    next: suggest(state, progress, report.lines, arrived),
  };
}
