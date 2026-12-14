import { describe, expect, it } from 'vitest';
import { TRAVELLER } from '../../content/blessings';
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { BASE_PACK, GEAR_DEFS } from '../../content/gear';
import { HEARTH, RANK_AT, SLOT_RANKS } from '../../content/hearth';
import { JOB_DEFS, SKILL } from '../../content/keepers';
import { BUILDINGS, GEAR, type GearId, MAX_SLOTS } from '../types';
import { addLoot, placePlan, queueUpgrade, upgradeBuilding } from './actions';
import { firstBuilt, keeperOf, refreshRank, warmth } from './core';
import { suggestSpot } from './selectors';
import { build, home } from './testkit';
import type { HearthState } from './types';
import {
  buildingValue,
  gearValue,
  nearestUpgrade,
  pageOf,
  rankOpens,
  readyNow,
  type UpgradeView,
  upgradesOf,
  whenOf,
} from './upgrades';

const row = (state: HearthState, id: string): UpgradeView | undefined =>
  upgradesOf(state).find((v) => v.id === id);

/** A hearth where the next step of `gear` has its maker home and its bench standing. */
function benchFor(gear: GearId, stock = {}): HearthState {
  const def = GEAR_DEFS[gear][0]!;
  const state = home(def.maker ? [def.maker] : [], stock);
  if (!firstBuilt(state, def.at)) build(state, def.at);
  const bench = firstBuilt(state, def.at)!;
  bench.level = Math.max(bench.level, def.atLevel);
  state.stock = { ...state.stock, berries: 0, wood: 0, stone: 0, fibre: 0, ore: 0, ingots: 0 };
  state.stock.tonics = 0;
  addLoot(state, stock);
  return state;
}

describe('gear rows', () => {
  it('says the number a step gives, from the rules: strike, flame, pack', () => {
    expect(gearValue('staff', 0)).toBe(TRAVELLER.swings[0]!.damage);
    expect(gearValue('staff', 1)).toBe(
      Math.round(TRAVELLER.swings[0]!.damage * TRAVELLER.staffDamage[1]!),
    );
    expect(gearValue('cloak', 0)).toBe(HEARTH.baseFlame);
    expect(gearValue('cloak', 2)).toBe(HEARTH.baseFlame + GEAR_DEFS.cloak[1]!.value);
    expect(gearValue('pack', 0)).toBe(BASE_PACK);
    expect(gearValue('pack', 2)).toBe(GEAR_DEFS.pack[1]!.value);
    // Every step is worth more than the one before it: a row never promises less.
    for (const gear of GEAR) {
      for (let lv = 1; lv <= GEAR_DEFS[gear].length; lv++) {
        expect(gearValue(gear, lv)).toBeGreaterThan(gearValue(gear, lv - 1));
      }
    }
  });

  it.each(GEAR)('%s: ready when its maker, bench and goods are there', (gear) => {
    const def = GEAR_DEFS[gear][0]!;
    const state = benchFor(gear, def.cost);
    const v = row(state, `gear:${gear}`)!;
    expect(v).toMatchObject({
      kind: 'gear',
      gear,
      level: 1,
      state: 'ready',
      act: 'start',
      now: gearValue(gear, 0),
      next: gearValue(gear, 1),
      cost: def.cost,
      at: def.at,
      placeUid: firstBuilt(state, def.at)!.uid,
    });
    expect(v.when).toBe(whenOf(state, def.effort));
    expect(v.missing).toBeUndefined();
    // The button tells the truth: the action it stands for succeeds.
    expect(queueUpgrade(state, gear).ok).toBe(true);
  });

  it.each(GEAR)('%s: short names the one good most short, and has no button', (gear) => {
    const state = benchFor(gear);
    const v = row(state, `gear:${gear}`)!;
    expect(v.state).toBe('short');
    expect(v.act).toBeUndefined();
    const cost = GEAR_DEFS[gear][0]!.cost;
    const most = Math.max(...Object.values(cost));
    expect(v.missing!.n).toBe(most);
    expect(cost[v.missing!.res]).toBe(most);
    expect(queueUpgrade(state, gear).ok).toBe(false);
  });

  it('is being made once started, with how far along and when', () => {
    const state = benchFor('cloak', GEAR_DEFS.cloak[0]!.cost);
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    const v = row(state, 'gear:cloak')!;
    expect(v).toMatchObject({ state: 'making', level: 1, progress: 0 });
    expect(v.act).toBeUndefined();
    expect(v.when).toBeDefined();
    // The row says what is being made, not the step after it.
    expect(v.next).toBe(gearValue('cloak', 1));
  });

  it('is not shown while its maker is away or its bench is not standing (D-054)', () => {
    const empty = home([], { wood: 99, fibre: 99, ingots: 99, berries: 99, tonics: 99 });
    for (const gear of GEAR) {
      const def = GEAR_DEFS[gear][0]!;
      if (def.maker || !firstBuilt(empty, def.at)) {
        expect(row(empty, `gear:${gear}`)).toBeUndefined();
      }
    }
    // The second staff is Kilnback's at the forge: with the first made and no forge, no row.
    const state = home(['kilnback'], { ingots: 99, wood: 99 });
    state.gear.staff = 1;
    expect(row(state, 'gear:staff')).toBeUndefined();
    build(state, 'forge');
    expect(row(state, 'gear:staff')!.state).toBe('ready');
  });

  it('is locked, naming the bench and its level, while the bench is too low', () => {
    const def = GEAR_DEFS.pack[0]!;
    const state = home(def.maker ? [def.maker] : [], def.cost);
    if (!firstBuilt(state, def.at)) build(state, def.at);
    firstBuilt(state, def.at)!.level = def.atLevel - 1;
    if (def.atLevel <= 1) return;
    const v = row(state, 'gear:pack')!;
    expect(v.state).toBe('locked');
    expect(v.needsPlace).toEqual({ building: def.at, level: def.atLevel });
    expect(v.act).toBeUndefined();
    expect(queueUpgrade(state, 'pack').ok).toBe(false);
  });

  it('has no row at its best', () => {
    const state = benchFor('cloak', { fibre: 99, berries: 99, tonics: 99 });
    state.gear.cloak = GEAR_DEFS.cloak.length;
    expect(row(state, 'gear:cloak')).toBeUndefined();
  });
});

describe('building rows', () => {
  it('says what a level gives, from the rules', () => {
    expect(buildingValue('storeShelf', 1)).toEqual({ gives: 'store', n: STORE_CAP });
    expect(buildingValue('storeShelf', 2)).toEqual({
      gives: 'store',
      n: STORE_CAP * BUILDING_DEFS.storeShelf.levelMult[1]!,
    });
    const wood = JOB_DEFS.lumber.outputs[0]!.perDay;
    expect(buildingValue('sawmill', 1)).toEqual({ gives: 'makes', res: 'wood', n: wood });
    expect(buildingValue('sawmill', 2)).toEqual({
      gives: 'makes',
      res: 'wood',
      n: Math.round(wood * BUILDING_DEFS.sawmill.levelMult[1]!),
    });
    expect(buildingValue('dynamo', 2)).toEqual({ gives: 'lamps', n: 2 });
    for (const kind of ['nest', 'mendingBench', 'trough'] as const) {
      expect(buildingValue(kind, 1)).toBeNull();
    }
  });

  it.each(BUILDINGS.filter((k) => BUILDING_DEFS[k].upgrades.length > 0))(
    '%s: its next level is locked by the hearth level, then short, then ready',
    (kind) => {
      const state = home(['twigjack']);
      const b = kind === 'storeShelf' ? firstBuilt(state, kind)! : build(state, kind);
      const up = BUILDING_DEFS[kind].upgrades[0]!;
      const id = `building:${b.uid}`;
      for (const res of Object.keys(state.stock) as (keyof typeof state.stock)[])
        state.stock[res] = 0;

      state.rank = up.rank - 1;
      expect(row(state, id)).toMatchObject({
        state: 'locked',
        needsRank: up.rank,
        level: 2,
        bar: { now: warmth(state), of: RANK_AT[up.rank - 1] },
      });
      expect(upgradeBuilding(state, b.uid).ok).toBe(false);

      state.rank = up.rank;
      const short = row(state, id)!;
      expect(short.state).toBe('short');
      expect(short.missing!.n).toBe(Math.max(...Object.values(up.cost)));

      addLoot(state, up.cost);
      const ready = row(state, id)!;
      expect(ready).toMatchObject({ state: 'ready', act: 'start', placeUid: b.uid, cost: up.cost });
      expect(ready.now).toBe(buildingValue(kind, 1)!.n);
      expect(ready.next).toBe(buildingValue(kind, 2)!.n);
      expect(ready.next).toBeGreaterThan(ready.now);

      expect(upgradeBuilding(state, b.uid).ok).toBe(true);
      expect(row(state, id)).toMatchObject({ state: 'making', level: 2, progress: 0 });
    },
  );

  it.each(['nest', 'mendingBench', 'trough'] as const)('%s has no levels: no row', (kind) => {
    const state = home(['twigjack']);
    const b = build(state, kind);
    expect(row(state, `building:${b.uid}`)).toBeUndefined();
  });

  it('a building at its top level has no row', () => {
    const state = home(['twigjack']);
    const b = build(state, 'sawmill');
    b.level = 2;
    expect(row(state, `building:${b.uid}`)).toBeUndefined();
  });

  it('a new plan is a row to set down: ready, short, and gone once it stands', () => {
    const state = home(['twigjack']);
    state.stock.wood = 0;
    state.stock.stone = 0;
    const short = row(state, 'plan:sawmill')!;
    expect(short).toMatchObject({ kind: 'building', state: 'short', gives: 'new', level: 1 });
    expect(short.placeUid).toBeUndefined();
    addLoot(state, BUILDING_DEFS.sawmill.cost);
    const ready = row(state, 'plan:sawmill')!;
    expect(ready).toMatchObject({ state: 'ready', act: 'setDown', maker: 'twigjack' });
    const spot = suggestSpot(state, 'sawmill')!;
    const placed = placePlan(state, 'sawmill', spot.x, spot.y);
    expect(placed.ok).toBe(true);
    // One sawmill may stand: the plan's row is gone and the site is "going up".
    expect(row(state, 'plan:sawmill')).toBeUndefined();
    const uid = placed.ok ? placed.uid : -1;
    expect(row(state, `building:${uid}`)).toMatchObject({ state: 'making', level: 1 });
  });

  it('a nest says who it is for; no nest row once every keeper has one', () => {
    const state = home(['twigjack', 'tumblemoss']);
    expect(row(state, 'plan:nest')).toMatchObject({ state: 'ready', keeper: 'twigjack' });
    build(state, 'nest');
    expect(row(state, 'plan:nest')!.keeper).toBe('tumblemoss');
    build(state, 'nest');
    expect(row(state, 'plan:nest')).toBeUndefined();
  });

  it('a plan the hearth is not ready for is not shown until it is known', () => {
    const state = home(['twigjack']);
    expect(row(state, 'plan:still')).toBeUndefined();
    expect(row(state, 'plan:trough')).toBeUndefined();
  });

  it('there is one garden bed: its next level waits for the hearth, and no second plan', () => {
    const state = home(['tumblemoss'], { wood: 99, stone: 99, fibre: 99 });
    const { uid } = build(state, 'gardenBed');
    const ups = BUILDING_DEFS.gardenBed.upgrades;
    expect(BUILDING_DEFS.gardenBed.rankFor).toEqual([1]);
    expect(ups.map((u) => u.rank)).toEqual([2, 4]);
    state.rank = 1;
    expect(row(state, 'plan:gardenBed')).toBeUndefined();
    expect(row(state, `building:${uid}`)).toMatchObject({
      state: 'locked',
      needsRank: 2,
      level: 2,
      gives: 'makes',
      res: 'berries',
      now: 4,
      next: 8,
    });
    state.rank = 2;
    expect(row(state, `building:${uid}`)!.state).toBe('ready');
    state.buildings.find((b) => b.uid === uid)!.level = 2;
    expect(row(state, `building:${uid}`)).toMatchObject({
      state: 'locked',
      needsRank: 4,
      level: 3,
      now: 8,
      next: 14,
    });
    state.rank = 4;
    expect(row(state, `building:${uid}`)!.state).toBe('ready');
    state.buildings.find((b) => b.uid === uid)!.level = 3;
    expect(row(state, `building:${uid}`)).toBeUndefined();
  });
});

describe('what is earned, not bought', () => {
  it('the hearth level: warmth of the warmth the next level needs, and what it opens', () => {
    const state = home(['twigjack']);
    const v = row(state, 'hearth')!;
    expect(v).toMatchObject({ kind: 'hearth', state: 'earned', now: 1, next: 2 });
    expect(v.bar).toEqual({ now: warmth(state), of: RANK_AT[1] });
    expect(v.progress).toBeCloseTo(warmth(state) / RANK_AT[1]!);
    expect(v.act).toBeUndefined();
    expect(v.opens).toContainEqual({ what: 'slot', slots: 2 });
  });

  it('names what a level opens: a better building, a new plan, never another of a kind', () => {
    const state = home(['twigjack', 'tumblemoss']);
    build(state, 'sawmill');
    build(state, 'gardenBed');
    const at3 = rankOpens(state, 3);
    expect(at3).toContainEqual({ what: 'better', building: 'sawmill' });
    expect(at3).toContainEqual({ what: 'better', building: 'storeShelf' });
    expect(at3).toContainEqual({ what: 'plan', building: 'trough' });
    expect(rankOpens(state, 2)).toContainEqual({ what: 'better', building: 'gardenBed' });
    // The bed's third level is named once its second stands, not before.
    expect(rankOpens(state, 4)).not.toContainEqual({ what: 'better', building: 'gardenBed' });
    state.buildings.find((b) => b.kind === 'gardenBed')!.level = 2;
    expect(rankOpens(state, 4)).toContainEqual({ what: 'better', building: 'gardenBed' });
    // Nothing is promised for a building that is not standing.
    expect(at3.some((o) => o.what === 'better' && o.building === 'quarry')).toBe(false);
  });

  it('the top hearth level has no row', () => {
    const state = home(['twigjack']);
    state.rank = RANK_AT.length;
    expect(row(state, 'hearth')).toBeUndefined();
  });

  it('the next blessing slot: the hearth level it comes at; none before a keeper or at four', () => {
    expect(row(home([]), 'slot')).toBeUndefined();
    const state = home(['twigjack']);
    expect(row(state, 'slot')).toMatchObject({
      kind: 'slot',
      state: 'earned',
      now: 1,
      next: 2,
      needsRank: SLOT_RANKS[0],
      bar: { now: 1, of: SLOT_RANKS[0] },
    });
    state.light = RANK_AT[RANK_AT.length - 1]!;
    refreshRank(state);
    expect(state.slots).toBe(MAX_SLOTS);
    expect(row(state, 'slot')).toBeUndefined();
  });

  it('mastery: one row per keeper until its last step', () => {
    const state = home(['twigjack', 'tumblemoss']);
    keeperOf(state, 'twigjack')!.skill = SKILL.tier2 / 2;
    expect(row(state, 'mastery:twigjack')).toMatchObject({
      state: 'earned',
      now: 1,
      next: 2,
      progress: 0.5,
    });
    keeperOf(state, 'twigjack')!.skill = SKILL.tier2;
    expect(row(state, 'mastery:twigjack')).toMatchObject({ now: 2, next: 3, progress: 0 });
    keeperOf(state, 'twigjack')!.skill = SKILL.tier3;
    expect(row(state, 'mastery:twigjack')).toBeUndefined();
    expect(row(state, 'mastery:tumblemoss')).toBeDefined();
  });
});

describe('order and "Ready now"', () => {
  /** Ready pack-less hearth: a ready plan, a piece being made, two short rows, a locked one. */
  function mixed(): HearthState {
    const state = home(['twigjack', 'tumblemoss']);
    build(state, 'sawmill');
    build(state, 'gardenBed');
    for (const res of Object.keys(state.stock) as (keyof typeof state.stock)[])
      state.stock[res] = 0;
    addLoot(state, GEAR_DEFS.cloak[0]!.cost);
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    addLoot(state, { wood: BUILDING_DEFS.nest.cost.wood! });
    return state;
  }

  it('reads ready, being made, short (nearest first), locked, then earned', () => {
    const state = mixed();
    const rows = upgradesOf(state);
    const states = rows.map((v) => v.state);
    const rank = { ready: 0, making: 1, short: 2, locked: 3, earned: 4 } as const;
    for (let i = 1; i < states.length; i++) {
      expect(rank[states[i]!]).toBeGreaterThanOrEqual(rank[states[i - 1]!]);
    }
    expect(new Set(states)).toEqual(new Set(['ready', 'making', 'short', 'locked', 'earned']));
    const lack = (v: UpgradeView): number =>
      Object.entries(v.cost).reduce(
        (n, [res, need]) => n + Math.max(0, need - state.stock[res as 'wood']),
        0,
      );
    const short = rows.filter((v) => v.state === 'short').map(lack);
    expect(short).toEqual([...short].sort((a, b) => a - b));
  });

  it('readyNow is the ready rows; nearest is the first short one', () => {
    const state = mixed();
    const ready = readyNow(state);
    expect(ready.map((v) => v.id)).toEqual(['plan:nest']);
    expect(nearestUpgrade(state)!.state).toBe('short');
    expect(nearestUpgrade(state)).toEqual(upgradesOf(state).find((v) => v.state === 'short'));
  });

  it('a new hearth with nobody home has nothing ready and nothing near', () => {
    const state = home([]);
    for (const res of Object.keys(state.stock) as (keyof typeof state.stock)[])
      state.stock[res] = 0;
    expect(readyNow(state)).toEqual([]);
    expect(upgradesOf(state).every((v) => v.state !== 'ready')).toBe(true);
  });

  it('every row is read on one page', () => {
    const state = mixed();
    for (const v of upgradesOf(state)) {
      expect(pageOf(v)).toBe(
        v.kind === 'gear'
          ? 'gear'
          : v.kind === 'building'
            ? 'plans'
            : v.kind === 'mastery'
              ? 'keepers'
              : 'hearth',
      );
    }
  });

  it('is the same list for the same state, and leaves the state alone', () => {
    const state = mixed();
    const before = JSON.stringify(state);
    const a = upgradesOf(state);
    expect(JSON.stringify(state)).toBe(before);
    expect(upgradesOf(state)).toEqual(a);
  });

  it('a row being made says how far along the work is', () => {
    const state = mixed();
    const job = state.gearQueue.find((j) => j.gear === 'cloak')!;
    job.progress = GEAR_DEFS.cloak[0]!.effort / 4;
    expect(row(state, 'gear:cloak')!.progress).toBeCloseTo(0.25);
  });
});

describe('time words', () => {
  it('minutes when near, else the part of the day it falls in', () => {
    const state = home([]);
    state.time = 0;
    expect(whenOf(state, 60)).toBe('minute1');
    expect(whenOf(state, 120)).toBe('minute2');
    expect(whenOf(state, 160)).toBe('nightfall');
    state.time = HEARTH.daySeconds * HEARTH.duskAt;
    expect(whenOf(state, 100)).toBe('minute2');
    expect(whenOf(state, 400)).toBe('tomorrow');
    state.time = 0;
    expect(whenOf(state, 250)).toBe('morning');
  });
});
