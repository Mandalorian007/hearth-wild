/**
 * Everything at the hearth that gets better, as one list of rows (docs/design/menus.md §3,
 * D-059). The menu's pages, the "Ready now" line, the tab dots and the place cards all read
 * this, so every voice says the same true thing about what can be improved and what is in the
 * way. Whether a thing is shown at all (D-054: nothing before it works) is decided here.
 *
 * Pure: reads the store only (goods count the moment they are made; nothing is carried).
 * Allocates, so call it when a page is drawn or once a second, never every frame.
 */
import { TRAVELLER } from '../../content/blessings';
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { BASE_PACK, GEAR, GEAR_DEFS } from '../../content/gear';
import { HEARTH, RANK_AT, SLOT_RANKS } from '../../content/hearth';
import { JOB_DEFS, SKILL } from '../../content/keepers';
import {
  BUILDINGS,
  type BuildingId,
  type GearId,
  JOBS,
  JOBS_OF_KEEPER,
  type KeeperId,
  MAX_SLOTS,
  RESOURCES,
  type ResourceId,
  type Stock,
} from '../types';
import { planCost, planLock } from './actions';
import { canPay, DAY, effortOf, firstBuilt, haveFor, keeperOf, nestOf, warmth } from './core';
import type { BuildingState, HearthState } from './types';

export type UpgradeKind = 'gear' | 'building' | 'hearth' | 'slot' | 'mastery';

/**
 * `ready`: can be started this moment. `short`: the store lacks goods. `locked`: the hearth's
 * level (or the bench's) is too low. `making`: started, being worked on. `earned`: never
 * bought; it comes with warmth, hearth levels or days of good work.
 */
export type UpgradeState = 'ready' | 'short' | 'locked' | 'making' | 'earned';

/**
 * What a step gives, for the line at the right of the row. `now` and `next` are that number
 * before and after: `strike` damage of the first swing, `flame` the lantern's full flame,
 * `pack` food the pack holds, `store` goods of each kind the store holds, `makes` units of
 * `res` a day, `lamps` nights of lamplight held, `new` a building that is not there yet (0 to
 * 1), `hearth` the hearth's level, `slot` blessings carried, `mastery` the keeper's tier.
 */
export type UpgradeGives =
  'strike' | 'flame' | 'pack' | 'store' | 'makes' | 'lamps' | 'new' | 'hearth' | 'slot' | 'mastery';

/**
 * When a step will be done, in the words the player is told: never seconds (craft-r7). `home`
 * is never given by the rules: a page says it where the clock waits (the opening, the road).
 */
export type UpgradeWhen = 'minute1' | 'minute2' | 'nightfall' | 'morning' | 'tomorrow' | 'home';

/** One thing the next hearth level opens, by name. */
export type UpgradeOpens =
  | { what: 'slot'; slots: number }
  | { what: 'better'; building: BuildingId }
  | { what: 'plan'; building: BuildingId }
  | { what: 'another'; building: BuildingId };

export interface UpgradeView {
  kind: UpgradeKind;
  /** Stable for as long as the row is the same step: `gear:staff`, `plan:still`, `building:7`. */
  id: string;
  /** The piece of gear, for `gear`. */
  gear?: GearId;
  /** The kind of building, for `building`. */
  building?: BuildingId;
  /** The keeper, for `mastery`; and for a nest, who it is for. */
  keeper?: KeeperId;
  /** The standing building or site this row is about. Absent on a plan not set down yet. */
  placeUid?: number;
  /** The level this step reaches. */
  level: number;
  gives: UpgradeGives;
  /** The good, when `gives` is `makes`. */
  res?: ResourceId;
  now: number;
  next: number;
  cost: Partial<Stock>;
  /** What the store holds of each good in `cost`. */
  have: Partial<Stock>;
  state: UpgradeState;
  /**
   * What pressing the row's one button does when it is `ready`: `start` pays and leaves it to
   * the hearth; `setDown` goes to choose where a new building stands. Absent otherwise.
   */
  act?: 'start' | 'setDown';
  /** `short`: the good that is most short, and by how much. */
  missing?: { res: ResourceId; n: number };
  /** `locked`: the hearth level it needs. */
  needsRank?: number;
  /** `locked`: the bench it is made at must reach this level first. */
  needsPlace?: { building: BuildingId; level: number };
  /** Who makes or raises it; null when nobody is needed. Absent when nobody can be named. */
  maker?: KeeperId | null;
  /** The bench a piece of gear is made at. */
  at?: BuildingId;
  /** `ready` and `making`: when it will be done. */
  when?: UpgradeWhen;
  /** `making`: 0..1 of the work. `earned`: 0..1 of `bar`. */
  progress?: number;
  /**
   * `earned`: what fills it: warmth of the warmth the next level needs, or level of level.
   * `locked` by a hearth level: warmth of the warmth that level needs.
   */
  bar?: { now: number; of: number };
  /** `hearth`: what the next level opens. */
  opens?: UpgradeOpens[];
}

const ORDER: Record<UpgradeState, number> = { ready: 0, making: 1, short: 2, locked: 3, earned: 4 };

/** The number the traveller feels at a level of a piece (level 0 is what they set out with). */
export function gearValue(gear: GearId, level: number): number {
  const lv = Math.max(0, Math.min(level, GEAR_DEFS[gear].length));
  if (gear === 'staff') {
    const mult = TRAVELLER.staffDamage[Math.min(lv, TRAVELLER.staffDamage.length - 1)]!;
    return Math.round(TRAVELLER.swings[0]!.damage * mult);
  }
  const value = lv > 0 ? GEAR_DEFS[gear][lv - 1]!.value : 0;
  if (gear === 'cloak') return HEARTH.baseFlame + value;
  return lv > 0 ? value : BASE_PACK;
}

const GEAR_GIVES: Record<GearId, UpgradeGives> = { staff: 'strike', cloak: 'flame', pack: 'pack' };

/** The time words for work done `seconds` from now: minutes when near, else the part of the day. */
export function whenOf(state: HearthState, seconds: number): UpgradeWhen {
  if (seconds < 90) return 'minute1';
  if (seconds < 150) return 'minute2';
  const at = state.time + seconds;
  if (at <= DAY * HEARTH.duskAt) return 'nightfall';
  return at <= DAY ? 'morning' : 'tomorrow';
}

/** The good a cost is most short of, and by how much; null when the store can pay. */
function mostShort(
  state: HearthState,
  cost: Partial<Stock>,
): { res: ResourceId; n: number } | null {
  let worst: { res: ResourceId; n: number } | null = null;
  for (const res of RESOURCES) {
    const n = (cost[res] ?? 0) - state.stock[res];
    if (n > 0 && (!worst || n > worst.n)) worst = { res, n };
  }
  return worst;
}

function totalShort(state: HearthState, cost: Partial<Stock>): number {
  let n = 0;
  for (const res of RESOURCES) n += Math.max(0, (cost[res] ?? 0) - state.stock[res]);
  return n;
}

/** What a building of this kind gives at a level: its number and what the number counts. */
export function buildingValue(
  kind: BuildingId,
  level: number,
): { gives: UpgradeGives; res?: ResourceId; n: number } | null {
  const def = BUILDING_DEFS[kind];
  const mult = def.levelMult[Math.max(0, Math.min(level, def.levelMult.length) - 1)] ?? 1;
  if (kind === 'storeShelf') return { gives: 'store', n: STORE_CAP * mult };
  if (kind === 'dynamo') return { gives: 'lamps', n: mult };
  for (const job of JOBS) {
    const j = JOB_DEFS[job];
    const out = j.site === kind ? j.outputs[0] : undefined;
    if (out) return { gives: 'makes', res: out.res, n: Math.round(out.perDay * mult) };
  }
  return null;
}

/** The keeper at home whose work happens at this kind of building, if any. */
function keeperFor(state: HearthState, kind: BuildingId): KeeperId | undefined {
  for (const k of state.keepers) {
    for (const job of JOBS_OF_KEEPER[k.id]) if (JOB_DEFS[job].site === kind) return k.id;
  }
  return undefined;
}

/** Who is raising a site this moment, else whoever works there, else the first keeper home. */
function raiserOf(state: HearthState, kind: BuildingId, uid: number): KeeperId | undefined {
  for (const k of state.keepers) {
    if (k.site !== uid) continue;
    if (k.activity === 'raise' || (k.activity === 'work' && k.job === 'building')) return k.id;
  }
  return keeperFor(state, kind) ?? state.keepers[0]?.id;
}

function gearViews(state: HearthState, out: UpgradeView[]): void {
  for (const gear of GEAR) {
    const job = state.gearQueue.find((j) => j.gear === gear);
    const level = job ? job.toLevel : state.gear[gear] + 1;
    const def = GEAR_DEFS[gear][level - 1];
    if (!def) continue;
    const maker: KeeperId | null = def.maker ?? null;
    const view: UpgradeView = {
      kind: 'gear',
      id: `gear:${gear}`,
      gear,
      level,
      gives: GEAR_GIVES[gear],
      now: gearValue(gear, level - 1),
      next: gearValue(gear, level),
      cost: def.cost,
      have: haveFor(state, def.cost),
      state: 'ready',
      maker,
      at: def.at,
    };
    const bench = firstBuilt(state, def.at);
    if (bench) view.placeUid = bench.uid;
    if (job) {
      view.state = 'making';
      view.progress = Math.min(1, job.progress / def.effort);
      view.when = whenOf(state, Math.max(0, def.effort - job.progress));
      out.push(view);
      continue;
    }
    // Nothing before it works (D-054): no maker at home or no bench standing, no row.
    if ((maker && !keeperOf(state, maker)) || !bench) continue;
    if (bench.level < def.atLevel) {
      view.state = 'locked';
      view.needsPlace = { building: def.at, level: def.atLevel };
      const up = BUILDING_DEFS[def.at].upgrades[bench.level - 1];
      if (up && state.rank < up.rank) view.needsRank = up.rank;
    } else if (!canPay(state.stock, def.cost)) {
      view.state = 'short';
      view.missing = mostShort(state, def.cost)!;
    } else {
      view.act = 'start';
      view.when = whenOf(state, def.effort);
    }
    out.push(view);
  }
}

function planViews(state: HearthState, out: UpgradeView[]): void {
  for (const kind of state.plans) {
    const lock = planLock(state, kind);
    if (lock && lock.id !== 'no.rank') continue;
    const cost = planCost(state, kind);
    const view: UpgradeView = {
      kind: 'building',
      id: `plan:${kind}`,
      building: kind,
      level: 1,
      gives: 'new',
      now: 0,
      next: 1,
      cost,
      have: haveFor(state, cost),
      state: 'ready',
    };
    if (kind === 'nest') {
      // A nest already set down is on its way for the first keeper without one.
      const sites = state.buildings.filter((b) => b.kind === 'nest' && !b.built).length;
      const homeless = state.keepers.filter((k) => !nestOf(state, k.id));
      const forKeeper = homeless[sites] ?? homeless[0];
      if (forKeeper) view.keeper = forKeeper.id;
      view.maker = forKeeper?.id ?? state.keepers[0]?.id;
    } else {
      const maker = keeperFor(state, kind) ?? state.keepers[0]?.id;
      if (maker) view.maker = maker;
    }
    if (lock) {
      view.state = 'locked';
      view.needsRank = Number(lock.params.rank);
    } else if (!canPay(state.stock, cost)) {
      view.state = 'short';
      view.missing = mostShort(state, cost)!;
    } else {
      view.act = 'setDown';
      view.when = whenOf(state, BUILDING_DEFS[kind].effort);
    }
    out.push(view);
  }
}

function buildingViews(state: HearthState, out: UpgradeView[]): void {
  for (const b of state.buildings) {
    const def = BUILDING_DEFS[b.kind];
    if (!b.built) {
      out.push(siteView(state, b, 1));
      continue;
    }
    const up = def.upgrades[b.level - 1];
    if (!up) continue;
    if (b.upgrading) {
      out.push(siteView(state, b, b.level + 1));
      continue;
    }
    const view = levelView(state, b, b.level + 1);
    const maker = raiserOf(state, b.kind, b.uid);
    if (maker) view.maker = maker;
    if (state.rank < up.rank) {
      view.state = 'locked';
      view.needsRank = up.rank;
    } else if (!canPay(state.stock, up.cost)) {
      view.state = 'short';
      view.missing = mostShort(state, up.cost)!;
    } else {
      view.act = 'start';
      view.when = whenOf(state, up.effort);
    }
    out.push(view);
  }
}

function levelView(state: HearthState, b: BuildingState, level: number): UpgradeView {
  const cost = level === 1 ? b.paid : (BUILDING_DEFS[b.kind].upgrades[level - 2]?.cost ?? {});
  const now = level === 1 ? null : buildingValue(b.kind, level - 1);
  const next = buildingValue(b.kind, level);
  const view: UpgradeView = {
    kind: 'building',
    id: `building:${b.uid}`,
    building: b.kind,
    placeUid: b.uid,
    level,
    gives: level === 1 || !next ? 'new' : next.gives,
    now: level === 1 || !next ? 0 : (now?.n ?? 0),
    next: level === 1 || !next ? 1 : next.n,
    cost,
    have: haveFor(state, cost),
    state: 'ready',
  };
  if (level > 1 && next?.res) view.res = next.res;
  if (b.kind === 'nest' && b.owner) view.keeper = b.owner;
  return view;
}

/** A plan being raised or a level being built: paid for, in the keepers' hands. */
function siteView(state: HearthState, b: BuildingState, level: number): UpgradeView {
  const view = levelView(state, b, level);
  const effort = effortOf(b);
  view.state = 'making';
  view.progress = effort > 0 ? Math.min(1, b.progress / effort) : 1;
  view.when = whenOf(state, Math.max(0, effort - b.progress));
  const maker = raiserOf(state, b.kind, b.uid);
  if (maker) view.maker = maker;
  return view;
}

/** What reaching `rank` opens at this hearth, by name. */
export function rankOpens(state: HearthState, rank: number): UpgradeOpens[] {
  const opens: UpgradeOpens[] = [];
  const slot = SLOT_RANKS.indexOf(rank);
  if (slot >= 0 && state.keepers.length > 0) opens.push({ what: 'slot', slots: slot + 2 });
  for (const kind of BUILDINGS) {
    const def = BUILDING_DEFS[kind];
    if (def.unlockRank === rank && !state.plans.includes(kind)) {
      opens.push({ what: 'plan', building: kind });
      continue;
    }
    const standing = state.buildings.filter((b) => b.kind === kind);
    if (standing.some((b) => def.upgrades[b.level - 1]?.rank === rank)) {
      opens.push({ what: 'better', building: kind });
    }
    if (kind === 'nest' || kind === 'storeShelf' || !state.plans.includes(kind)) continue;
    if (standing.length > 0 && def.rankFor[standing.length] === rank) {
      opens.push({ what: 'another', building: kind });
    }
  }
  return opens;
}

function earnedViews(state: HearthState, out: UpgradeView[]): void {
  const need = RANK_AT[state.rank];
  if (need !== undefined) {
    const from = RANK_AT[state.rank - 1] ?? 0;
    const w = warmth(state);
    out.push({
      kind: 'hearth',
      id: 'hearth',
      level: state.rank + 1,
      gives: 'hearth',
      now: state.rank,
      next: state.rank + 1,
      cost: {},
      have: {},
      state: 'earned',
      progress: Math.max(0, Math.min(1, (w - from) / (need - from))),
      bar: { now: w, of: need },
      opens: rankOpens(state, state.rank + 1),
    });
  }
  if (state.keepers.length > 0 && state.slots < MAX_SLOTS) {
    const rank = SLOT_RANKS[state.slots - 1];
    if (rank !== undefined) {
      out.push({
        kind: 'slot',
        id: 'slot',
        level: state.slots + 1,
        gives: 'slot',
        now: state.slots,
        next: state.slots + 1,
        cost: {},
        have: {},
        state: 'earned',
        needsRank: rank,
        progress: Math.max(0, Math.min(1, state.rank / rank)),
        bar: { now: state.rank, of: rank },
      });
    }
  }
  for (const k of state.keepers) {
    if (k.skill >= SKILL.tier3) continue;
    const second = k.skill >= SKILL.tier2;
    const from = second ? SKILL.tier2 : 0;
    const to = second ? SKILL.tier3 : SKILL.tier2;
    out.push({
      kind: 'mastery',
      id: `mastery:${k.id}`,
      keeper: k.id,
      level: second ? 3 : 2,
      gives: 'mastery',
      now: second ? 2 : 1,
      next: second ? 3 : 2,
      cost: {},
      have: {},
      state: 'earned',
      progress: (k.skill - from) / (to - from),
      bar: { now: Math.floor(k.skill - from), of: to - from },
    });
  }
}

/**
 * One view per thing that has a next step and may be shown, in the order rows are read: ready,
 * being made, short (nearest first), needing a hearth level, then what is earned and not
 * bought. A thing at its best gives no view.
 */
export function upgradesOf(state: HearthState): UpgradeView[] {
  const out: UpgradeView[] = [];
  gearViews(state, out);
  planViews(state, out);
  buildingViews(state, out);
  earnedViews(state, out);
  const w = warmth(state);
  for (const v of out) {
    const need = v.state === 'locked' && v.needsRank ? RANK_AT[v.needsRank - 1] : undefined;
    if (need !== undefined) v.bar = { now: w, of: need };
  }
  const at = new Map(out.map((v, i) => [v, i]));
  const lack = (v: UpgradeView): number => (v.state === 'short' ? totalShort(state, v.cost) : 0);
  return out.sort(
    (a, b) => ORDER[a.state] - ORDER[b.state] || lack(a) - lack(b) || at.get(a)! - at.get(b)!,
  );
}

/** The rows that can be started this moment, in order. */
export function readyNow(state: HearthState): UpgradeView[] {
  return upgradesOf(state).filter((v) => v.state === 'ready');
}

/** With nothing ready: the row nearest to it (the least short of goods), or null. */
export function nearestUpgrade(state: HearthState): UpgradeView | null {
  return upgradesOf(state).find((v) => v.state === 'short') ?? null;
}

/** The menu page a row is read on. */
export type UpgradePage = 'gear' | 'plans' | 'hearth' | 'keepers';
export function pageOf(view: UpgradeView): UpgradePage {
  if (view.kind === 'gear') return 'gear';
  if (view.kind === 'building') return 'plans';
  return view.kind === 'mastery' ? 'keepers' : 'hearth';
}
