/**
 * A whole playthrough of the hearth with no game around it: six expeditions, six
 * homecomings and the finale, played by a scripted traveller. The sim tests and the pacing
 * table in docs/workstreams/rules-hearth.md both come from here.
 */
import { GEAR, GEAR_DEFS } from '../../content/gear';
import { AWAY_DAYS } from '../../content/hearth';
import { REGION_LIGHT, regionLoot } from '../../content/regions';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type DestinationId,
  KEEPER_OF_REGION,
  type KeeperId,
  REGIONS,
  type Stock,
  type Tier,
} from '../types';
import {
  addKeeper,
  addLight,
  addLoot,
  gatherByHand,
  helpBuild,
  packForRoad,
  placePlan,
  queueUpgrade,
  setLoadout,
  setPack,
  unpack,
  upgradeBuilding,
} from './actions';
import { createHearth, underWork, warmth } from './core';
import { simulateAway } from './report';
import { availablePlans, blessingStatus, suggestSpot } from './selectors';
import { stepHearth } from './sim';
import type { HearthEvent, HearthState, HomecomingReport, PlanRow } from './types';

/** How the scripted traveller treats home. */
export type StoryStyle = 'ideal' | 'neglectful';

/** The hearth as the traveller finds it on one homecoming, before doing anything. */
export interface Homecoming {
  /** The region just cleared, or 'ringworks' for the finale. */
  from: DestinationId;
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

/** What one expedition brings back: Light, goods, and what is left in the pack. */
export interface Haul {
  light: number;
  loot: Partial<Stock>;
  berries: number;
  tonics: number;
  /** The lantern guttered: one day passes instead of two, and the traveller sets out again. */
  fell?: boolean;
}

export interface Story {
  state: HearthState;
  /** One per destination, at the moment the traveller walks in having cleared it. */
  homecomings: Homecoming[];
  /** Times the traveller woke at the hearthstone after falling (only with `expedition`). */
  falls: number;
  /** Every event of the playthrough, in order. */
  events: HearthEvent[];
  /** Lowest count any resource in the store ever reached (must never be below 0). */
  lowestStock: number;
}

export interface StoryOptions {
  /** Called after every step of home time and every homecoming (tests check invariants here). */
  onStep?: (state: HearthState) => void;
  /** Called after every tick of the hearth, at home or away (the pacing tables measure here). */
  onTick?: (state: HearthState) => void;
  /** Called with each homecoming at the moment the traveller walks in, before any chores. */
  onHomecoming?: (homecoming: Homecoming, state: HearthState) => void;
  /** Stop after this many homecomings (for save-and-resume tests). */
  stopAfter?: number;
  /** Resume from this state instead of a new hearth, at homecoming index `resumeAt`. */
  resume?: { state: HearthState; at: number };
  /**
   * Play the expedition for real (rules/campaign.ts hands the kit to the combat bot). Called
   * with the hearth as the traveller leaves it. Without it the road pays the nominal yield
   * of `content/regions.ts` and the whole pack is eaten.
   */
  expedition?: (to: DestinationId, state: HearthState) => Haul;
}

/** Most times the scripted traveller sets out again for one destination after falling. */
const MAX_TRIES = 6;

const ROAD: readonly DestinationId[] = [...REGIONS, 'ringworks'];

/** The road with no fight played: every node gathered, the usual Light, the pack eaten. */
function nominalHaul(to: DestinationId): Haul {
  return { light: REGION_LIGHT[to], loot: regionLoot(to), berries: 0, tonics: 0 };
}

/**
 * "A hearth at dusk": the tutorial has every traveller pick berries for the road, then gather
 * the wood for a staff and start it at the store's workbench (D-049.5). The bench binds it
 * while they are away, so the first homecoming opens with it.
 */
function tutorial(state: HearthState): void {
  for (const n of state.nodes) {
    if (n.res === 'berries') while (gatherByHand(state, n.id).ok) {}
  }
  const wood = GEAR_DEFS.staff[0]!.cost.wood ?? 0;
  for (const n of state.nodes) {
    if (n.res === 'wood') while (state.stock.wood < wood && gatherByHand(state, n.id).ok) {}
  }
  queueUpgrade(state, 'staff');
  packForRoad(state);
}

/** Home time the scripted traveller spends pottering after chores, before leaving again. */
const POTTER_SECONDS = 90;

/** Longest the ideal traveller waits at home for queued gear before the finale: one day. */
const LAST_WAIT_SECONDS = 300;

/** Wood the scripted traveller keeps back for the next keeper's building. */
const WOOD_RESERVE = 14;

/** Stone it keeps back before bettering the saw: the forge asks 16, the most of any plan. */
const STONE_RESERVE = 16;

function chores(state: HearthState, step: (seconds: number) => void): void {
  const raise = (uid: number) => {
    const b = state.buildings.find((x) => x.uid === uid);
    while (b && underWork(b)) {
      helpBuild(state, uid, 1);
      step(1);
    }
  };
  // Pick what the meadow offers.
  for (const n of state.nodes) while (gatherByHand(state, n.id).ok) {}
  // First a nest for everyone and a first building of each kind (so every keeper has
  // work), then gear, then upgrades (the bed's levels among them) with whatever is left.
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
  // The store first. Everything after keeps enough wood back for the next keeper's building
  // and for the next step of each piece of gear: a traveller who tends home does not build up
  // the mill or a bed with the wood of their staff. The saw is made better last, and only with
  // stone to spare: the woodpile is rarely what the hearth is short of.
  spend((row) => row.upgradeOf >= 0 && row.kind === 'storeShelf');
  let gearWood = 0;
  for (const gear of GEAR) gearWood += GEAR_DEFS[gear][state.gear[gear]]?.cost.wood ?? 0;
  const spare = (row: PlanRow) =>
    state.stock.wood - (row.cost.wood ?? 0) >= WOOD_RESERVE + gearWood;
  spend((row) => spare(row) && !(row.upgradeOf >= 0 && row.kind === 'sawmill'));
  spend((row) => spare(row) && state.stock.stone - (row.cost.stone ?? 0) >= STONE_RESERVE);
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
  packForRoad(state);
}

/**
 * Play the hearth through the whole game. `ideal` builds what each keeper needs, nests
 * everyone, helps raise plans, upgrades and packs before leaving. `neglectful` brings
 * keepers, loot and Light home, picks its blessings and fills its pack from whatever the
 * store holds, and otherwise never lifts a finger.
 */
export function playStory(style: StoryStyle, seed: number, options: StoryOptions = {}): Story {
  const state = options.resume?.state ?? createHearth(seed);
  const story: Story = { state, homecomings: [], falls: 0, events: [], lowestStock: 0 };
  const watch = () => {
    for (const n of Object.values(state.stock)) {
      if (n < story.lowestStock) story.lowestStock = n;
    }
    options.onStep?.(state);
  };
  const step = (seconds: number) => {
    for (let i = 0; i < seconds; i++) {
      stepHearth(state, 1, story.events);
      options.onTick?.(state);
      watch();
    }
  };

  const first = options.resume?.at ?? 0;
  const last = Math.min(ROAD.length, options.stopAfter ?? ROAD.length);
  const atHome = (next: DestinationId | undefined, fell = false) => {
    if (style === 'ideal') {
      chores(state, step);
      step(POTTER_SECONDS);
      chores(state, step);
      // Before the last page the attentive traveller waits for whatever is still being made.
      if (next === 'ringworks') {
        for (let t = 0; t < LAST_WAIT_SECONDS && state.gearQueue.length > 0; t++) step(1);
        chores(state, step);
      }
    } else {
      step(POTTER_SECONDS);
      // After a fall the road sign says the pack is light and offers "Pick more": even the
      // traveller who never tends home picks the bushes then (the store keeps supper, D-055,
      // so nothing is left for the road once six keepers eat from it).
      if (fell) {
        for (const n of state.nodes) {
          if (n.res === 'berries') while (gatherByHand(state, n.id).ok) {}
        }
      }
    }
    pack(state);
  };
  if (!options.resume) tutorial(state);
  for (let i = first; i < last; i++) {
    const from = ROAD[i]!;
    // Out on the road: food is eaten, Light and loot come back.
    let haul: Haul;
    let stockBefore: Stock;
    let report: HomecomingReport;
    for (let tries = 1; ; tries++) {
      haul = options.expedition?.(from, state) ?? nominalHaul(from);
      setPack(state, haul.berries, haul.tonics);
      addLight(state, haul.light);
      addLoot(state, haul.loot);
      stockBefore = { ...state.stock };
      report = simulateAway(
        state,
        haul.fell ? AWAY_DAYS.fell : AWAY_DAYS.expedition,
        options.onTick,
      );
      for (const e of report.events) story.events.push(e);
      // Home: what was not eaten goes back to the store. The traveller holds nothing here.
      unpack(state);
      if (!haul.fell || tries >= MAX_TRIES) break;
      // The lantern guttered: wake at the hearthstone, see to home, set out again.
      story.falls++;
      watch();
      atHome(from, true);
    }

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
    atHome(ROAD[i + 1]);
  }
  return story;
}
