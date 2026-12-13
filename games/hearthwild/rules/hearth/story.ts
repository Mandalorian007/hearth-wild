/**
 * A whole playthrough of the hearth with no game around it: six expeditions, six
 * homecomings and the finale, played by a scripted traveller. The sim tests and the pacing
 * table in docs/workstreams/rules-hearth.md both come from here.
 */
import { GEAR } from '../../content/gear';
import { AWAY_DAYS, EXPECTED_REGION_LIGHT, EXPECTED_REGION_LOOT } from '../../content/hearth';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  KEEPER_OF_REGION,
  type KeeperId,
  REGIONS,
  type RegionId,
  type Stock,
  type Tier,
} from '../types';
import {
  addKeeper,
  addLight,
  addLoot,
  fillPack,
  gatherByHand,
  haulByHand,
  helpBuild,
  placePlan,
  queueUpgrade,
  setLoadout,
  setPack,
  upgradeBuilding,
} from './actions';
import { createHearth, underWork, waitingTotal, warmth } from './core';
import { simulateAway } from './report';
import { availablePlans, blessingStatus, expeditionKit, suggestSpot } from './selectors';
import { stepHearth } from './sim';
import type { HearthEvent, HearthState, HomecomingReport, PlanRow } from './types';

/** How the scripted traveller treats home. */
export type StoryStyle = 'ideal' | 'neglectful';

/** The hearth as the traveller finds it on one homecoming, before doing anything. */
export interface Homecoming {
  /** The region just cleared, or 'ringworks' for the finale. */
  from: RegionId | 'ringworks';
  day: number;
  rank: number;
  warmth: number;
  slots: number;
  /** Tier of every keeper's blessing at home (the new keeper is not home yet). */
  tiers: Partial<Record<KeeperId, Tier>>;
  dimmed: KeeperId[];
  gear: HearthState['gear'];
  stock: Stock;
  buildings: number;
  report: HomecomingReport;
  /** Stock just before leaving, so a test can check the report against the difference. */
  stockBefore: Stock;
}

export interface Story {
  state: HearthState;
  homecomings: Homecoming[];
  /** Every event of the playthrough, in order. */
  events: HearthEvent[];
  /** Lowest count any resource in the store ever reached (must never be below 0). */
  lowestStock: number;
}

export interface StoryOptions {
  /** Called after every step of home time and every homecoming (tests check invariants here). */
  onStep?: (state: HearthState) => void;
  /** Called with each homecoming at the moment the traveller walks in, before any chores. */
  onHomecoming?: (homecoming: Homecoming, state: HearthState) => void;
  /** Stop after this many homecomings (for save-and-resume tests). */
  stopAfter?: number;
  /** Resume from this state instead of a new hearth, at homecoming index `resumeAt`. */
  resume?: { state: HearthState; at: number };
}

const ROAD: readonly (RegionId | 'ringworks')[] = [...REGIONS, 'ringworks'];

/** Home time the scripted traveller spends pottering after chores, before leaving again. */
const POTTER_SECONDS = 90;

/** Wood the scripted traveller keeps back for the next keeper's building. */
const WOOD_RESERVE = 14;

function chores(state: HearthState, step: (seconds: number) => void): void {
  const raise = (uid: number) => {
    const b = state.buildings.find((x) => x.uid === uid);
    while (b && underWork(b)) {
      helpBuild(state, uid, 1);
      step(1);
    }
  };
  // Pick what the meadow offers and carry in anything waiting.
  for (const n of state.nodes) while (gatherByHand(state, n.id).ok) {}
  for (const b of state.buildings) while (waitingTotal(b) > 0 && haulByHand(state, b.uid).ok) {}
  // First a nest for everyone and a first building of each kind (so every keeper has
  // work), then gear, then second beds and upgrades with whatever is left.
  const spend = (want: (row: PlanRow) => boolean) => {
    for (let pass = 0; pass < 6; pass++) {
      const row = availablePlans(state).find((r) => !r.locked && r.affordable && want(r));
      if (!row) return;
      if (row.upgradeOf >= 0) {
        if (!upgradeBuilding(state, row.upgradeOf).ok) return;
        raise(row.upgradeOf);
        continue;
      }
      const spot = suggestSpot(state, row.kind);
      const res = spot ? placePlan(state, row.kind, spot.x, spot.y) : null;
      if (!res?.ok) return;
      raise(res.uid);
    }
  };
  const have = (row: PlanRow) => state.buildings.some((b) => b.kind === row.kind);
  spend((row) => row.upgradeOf < 0 && (row.kind === 'nest' || !have(row)));
  for (const gear of GEAR) queueUpgrade(state, gear);
  spend((row) => row.upgradeOf >= 0 && (row.kind === 'sawmill' || row.kind === 'storeShelf'));
  // Keep enough wood back for the next keeper's building.
  spend((row) => state.stock.wood - (row.cost.wood ?? 0) >= WOOD_RESERVE);
}

function pack(state: HearthState): void {
  // Carry the strongest blessings the open slots allow, newest keeper first on ties.
  const ranked = state.keepers
    .map((k, i) => ({ id: k.id, i, tier: blessingStatus(state, k.id)?.effectiveTier ?? 1 }))
    .sort((a, b) => b.tier - a.tier || b.i - a.i);
  const slots: (BlessingId | null)[] = [];
  for (let i = 0; i < state.slots; i++) {
    const k = ranked[i];
    slots.push(k ? BLESSING_OF_KEEPER[k.id] : null);
  }
  setLoadout(state, slots);
  fillPack(state);
}

/**
 * Play the hearth through the whole game. `ideal` builds what each keeper needs, nests
 * everyone, helps raise plans, upgrades and packs before leaving. `neglectful` brings
 * keepers, loot and Light home and otherwise never lifts a finger.
 */
export function playStory(style: StoryStyle, seed: number, options: StoryOptions = {}): Story {
  const state = options.resume?.state ?? createHearth(seed);
  const story: Story = { state, homecomings: [], events: [], lowestStock: 0 };
  const watch = () => {
    for (const n of Object.values(state.stock)) {
      if (n < story.lowestStock) story.lowestStock = n;
    }
    options.onStep?.(state);
  };
  const step = (seconds: number) => {
    for (let i = 0; i < seconds; i++) {
      stepHearth(state, 1, story.events);
      watch();
    }
  };

  const first = options.resume?.at ?? 0;
  const last = Math.min(ROAD.length, options.stopAfter ?? ROAD.length);
  for (let i = first; i < last; i++) {
    const from = ROAD[i]!;
    // Out on the road: the pack is used up, Light and loot come back.
    expeditionKit(state);
    setPack(state, 0, 0);
    addLight(state, EXPECTED_REGION_LIGHT);
    if (from !== 'ringworks') addLoot(state, EXPECTED_REGION_LOOT[from]);
    const stockBefore = { ...state.stock };
    const report = simulateAway(state, AWAY_DAYS.expedition);
    for (const e of report.events) story.events.push(e);

    const tiers: Partial<Record<KeeperId, Tier>> = {};
    const dimmed: KeeperId[] = [];
    for (const k of state.keepers) {
      const status = blessingStatus(state, k.id)!;
      tiers[k.id] = status.tier;
      if (status.dimmed) dimmed.push(k.id);
    }
    story.homecomings.push({
      from,
      day: state.day,
      rank: state.rank,
      warmth: warmth(state),
      slots: state.slots,
      tiers,
      dimmed,
      gear: { ...state.gear },
      stock: { ...state.stock },
      buildings: state.buildings.filter((b) => b.built).length,
      report,
      stockBefore,
    });
    options.onHomecoming?.(story.homecomings[story.homecomings.length - 1]!, state);
    watch();

    if (from !== 'ringworks') addKeeper(state, KEEPER_OF_REGION[from]);
    if (style === 'ideal') {
      chores(state, step);
      step(POTTER_SECONDS);
      chores(state, step);
      pack(state);
    } else {
      step(POTTER_SECONDS);
    }
  }
  return story;
}
