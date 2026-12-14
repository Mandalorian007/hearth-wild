import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import { GRID, HEARTH, RANK_AT } from '../../content/hearth';
import { addKeeper, addLight, moveBuilding, placePlan, setPin } from './actions';
import { canPlace, createHearth, inHearthLight, radiusAt, warmRadius } from './core';
import { roomThroughStory } from './room';
import {
  cellLit,
  cellsGained,
  freeLitCells,
  keeperTargetPos,
  levelThatLights,
  litCells,
  nearestLitSpot,
  roomGained,
  suggestSpot,
  TOP_RANK,
} from './selectors';
import { auditBooks, build, home, nestAll, run, runTo } from './testkit';

describe('the size of the light (D-049)', () => {
  it('is 700 px at level 1 and 80 px more a level', () => {
    expect(HEARTH.warmBase).toBe(700);
    expect(HEARTH.warmPerRank).toBe(80);
    expect(radiusAt(1)).toBe(700);
    expect(radiusAt(4)).toBe(940);
    expect(radiusAt(4, 0.5)).toBe(940 + HEARTH.warmKindle / 2);
    const state = home();
    expect(warmRadius(state)).toBe(radiusAt(state.rank, state.kindle));
    expect(TOP_RANK).toBe(RANK_AT.length);
  });

  it('counts a cell as lit when its middle is in the circle', () => {
    expect(cellLit(0, 0, 150)).toBe(true);
    expect(cellLit(4, 0, 680)).toBe(true);
    expect(cellLit(4, 0, 679)).toBe(false);
    expect(cellLit(-5, 0, 680)).toBe(true);
    expect(litCells(0)).toBe(0);
  });

  it('measures the bare meadow as the design does', () => {
    const state = createHearth(7);
    const free: number[] = [];
    const lit: number[] = [];
    for (let rank = 1; rank <= TOP_RANK; rank++) {
      free.push(freeLitCells(state, rank));
      lit.push(litCells(radiusAt(rank)));
    }
    expect(lit).toEqual([68, 88, 112, 120, 148, 164, 188, 208]);
    expect(free).toEqual([42, 61, 83, 90, 115, 130, 151, 168]);
  });

  it('says how much room a level gives, from the meadow as it stands', () => {
    const state = createHearth(7);
    const bare: number[] = [];
    for (let rank = 2; rank <= TOP_RANK; rank++) bare.push(roomGained(state, rank - 1, rank));
    expect(bare).toEqual([4, 5, 1, 6, 3, 5, 4]);
    expect(cellsGained(state, 1, 2)).toBe(20);
    expect(cellsGained(state, 3, 4)).toBe(8);
    // A building standing in the new ring takes its cells out of the gain.
    const before = freeLitCells(state, 2) - freeLitCells(state, 1);
    state.plans.push('quarry');
    state.stock.wood = 99;
    state.stock.stone = 99;
    state.rank = 9;
    // Middle at (0, -4.5 cells) = 675 px: inside level 1. Use a far one in the new ring.
    expect(placePlan(state, 'quarry', -1, -6)).toMatchObject({ ok: true });
    state.rank = 1;
    const after = freeLitCells(state, 2) - freeLitCells(state, 1);
    expect(after).toBeLessThan(before);
    expect(roomGained(state, 1, 2)).toBe(Math.floor(after / 4));
    // Never negative, and nothing past the top.
    expect(roomGained(state, 2, 1)).toBe(0);
  });

  it('names the first level whose circle holds a plan held in the dark', () => {
    const state = home(['twigjack']);
    // In the light now: nothing to raise.
    expect(levelThatLights(state, 'nest', 2, 1)).toBeNull();
    // A nest at cell (5, 0): middle 825 px out. Level 3 is 860.
    expect(canPlace(state, 'nest', 5, 0)).toEqual({ ok: true, lit: false });
    expect(levelThatLights(state, 'nest', 5, 0)).toBe(3);
    // Kindling is lent: it lights the spot now, and no level is named.
    state.kindle = 1;
    expect(canPlace(state, 'nest', 5, 0)).toEqual({ ok: true, lit: true });
    expect(levelThatLights(state, 'nest', 7, 0)).toBe(7);
    state.kindle = 0;
    // The far corner is never reached.
    expect(levelThatLights(state, 'nest', GRID.maxX, GRID.maxY)).toBeNull();
    state.rank = 3;
    expect(levelThatLights(state, 'nest', 5, 0)).toBeNull();
  });

  it('finds the free lit place nearest to where a plan is held', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99 });
    const spot = nearestLitSpot(state, 'sawmill', GRID.maxX - 2, 0);
    expect(spot).not.toBeNull();
    const fits = canPlace(state, 'sawmill', spot!.x, spot!.y);
    expect(fits).toEqual({ ok: true, lit: true });
    // It is on the east side, where the plan is held, not the nearest to the hearthstone.
    expect(spot!.x).toBeGreaterThan(0);
    // No lit place is nearer.
    const d = Math.hypot(spot!.x - (GRID.maxX - 2), spot!.y);
    for (let y = GRID.minY; y <= GRID.maxY; y++) {
      for (let x = GRID.minX; x <= GRID.maxX; x++) {
        const r = canPlace(state, 'sawmill', x, y);
        if (r.ok && r.lit) {
          expect(Math.hypot(x - (GRID.maxX - 2), y)).toBeGreaterThanOrEqual(d - 1e-9);
        }
      }
    }
    // A plan already on a lit place is its own answer.
    expect(nearestLitSpot(state, 'nest', 2, 1)).toEqual({ x: 2, y: 1 });
  });
});

describe('room through the story', () => {
  const before = roomThroughStory(7, 640, 60);
  const after = roomThroughStory(7);

  it('gives at least 15 lit places for a second building at every homecoming', () => {
    expect(after).toHaveLength(7);
    for (const row of after) {
      expect(row.secondWorst, `${row.from}: ${row.next}`).toBeGreaterThanOrEqual(15);
      expect(row.whollyLit, `${row.from}: ${row.next}`).toBeGreaterThanOrEqual(5);
    }
  });

  it('matches the table in the design, old circle and new', () => {
    // Measured on the join of the bench that works alone (craft-r7) with goods that count in
    // the store as they are made (econ-r8): the story run stands a little differently from
    // either alone (one building fewer from Shalefall to Stormfield, the mending bench up
    // before the last homecoming).
    // One garden bed (one-garden): from the Low Fens on the second bed's four cells are free,
    // and at the last homecoming the third bed's four as well, so every figure from the third
    // row on is the old one or better (free lit cells +4, +4, +4, +4, +8).
    expect(before.map((r) => r.freeLit)).toEqual([28, 35, 40, 42, 57, 97, 105]);
    expect(before.map((r) => r.spots)).toEqual([16, 22, 21, 17, 24, 65, 63]);
    expect(before.map((r) => r.whollyLit)).toEqual([2, 10, 7, 2, 6, 46, 48]);
    expect(after.map((r) => r.freeLit)).toEqual([42, 54, 69, 71, 89, 135, 152]);
    expect(after.map((r) => r.spots)).toEqual([24, 37, 37, 40, 46, 91, 92]);
    expect(after.map((r) => r.whollyLit)).toEqual([5, 22, 27, 12, 23, 73, 81]);
    expect(after.map((r) => r.secondWorst)).toEqual([15, 28, 29, 29, 34, 82, 83]);
  });

  it('never has less room than the old circle gave', () => {
    for (let i = 0; i < after.length; i++) {
      expect(after[i]!.freeLit).toBeGreaterThan(before[i]!.freeLit);
      expect(after[i]!.spots).toBeGreaterThan(before[i]!.spots);
    }
  });
});

describe('moving a building (D-049)', () => {
  it('is free, at once, and may be done again', () => {
    const state = home(['twigjack'], { wood: 30, stone: 10 });
    const mill = build(state, 'sawmill');
    const stock = { ...state.stock };
    const time = state.time;
    expect(moveBuilding(state, mill.uid, 2, 2)).toEqual({ ok: true, lit: true });
    expect(mill).toMatchObject({ x: 2, y: 2, built: true, level: 1 });
    expect(moveBuilding(state, mill.uid, -6, 2).ok).toBe(true);
    expect(mill).toMatchObject({ x: -6, y: 2 });
    expect(state.stock).toEqual(stock);
    expect(state.time).toBe(time);
    expect(state.buildings.filter((b) => b.kind === 'sawmill')).toHaveLength(1);
    expect(auditBooks(state)).toEqual([]);
  });

  it('uses the same test as a new plan, not counting the building itself', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99 });
    const mill = build(state, 'sawmill', { x: 4, y: 4 });
    const nest = build(state, 'nest', { x: 9, y: 4 });
    // One cell along overlaps only itself: allowed.
    expect(canPlace(state, 'sawmill', 5, 4)).toMatchObject({ reason: 'no.blocked' });
    expect(canPlace(state, 'sawmill', 5, 4, mill.uid)).toMatchObject({ ok: true });
    expect(moveBuilding(state, mill.uid, 5, 4).ok).toBe(true);
    // Back where it stands is a move too.
    expect(moveBuilding(state, mill.uid, 5, 4).ok).toBe(true);
    // Everything else still says no, and nothing moves.
    expect(moveBuilding(state, mill.uid, 6, 4)).toMatchObject({ reason: 'no.blocked' });
    expect(moveBuilding(state, mill.uid, -1, -1)).toMatchObject({ reason: 'no.hearthstone' });
    expect(moveBuilding(state, mill.uid, -1, 3)).toMatchObject({ reason: 'no.road' });
    expect(moveBuilding(state, mill.uid, GRID.maxX, 0)).toMatchObject({ reason: 'no.bounds' });
    const node = state.nodes[0]!;
    expect(moveBuilding(state, nest.uid, node.x, node.y)).toMatchObject({ reason: 'no.blocked' });
    expect(moveBuilding(state, 999, 0, 5)).toMatchObject({ ok: false, reason: 'no.unknown' });
    expect(mill).toMatchObject({ x: 5, y: 4 });
    expect(nest).toMatchObject({ x: 9, y: 4 });
  });

  it('says whether the new place is in the light, and the night reads the new place', () => {
    const state = home(['twigjack']);
    const mill = build(state, 'sawmill');
    expect(moveBuilding(state, mill.uid, GRID.maxX - 2, GRID.maxY - 1)).toEqual({
      ok: true,
      lit: false,
    });
    expect(inHearthLight(state, mill)).toBe(false);
    const spot = suggestSpot(state, 'sawmill', mill.uid)!;
    expect(moveBuilding(state, mill.uid, spot.x, spot.y)).toEqual({ ok: true, lit: true });
    expect(inHearthLight(state, mill)).toBe(true);
  });

  it('carries the work part done in it, and its cold', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    runTo(state, 0.3);
    const wood = state.stock.wood;
    expect(wood).toBeGreaterThan(0);
    mill.cold[0] = 2;
    const acc = [...mill.acc];
    expect(moveBuilding(state, mill.uid, 5, -3).ok).toBe(true);
    expect(state.stock.wood).toBe(wood);
    expect(mill.acc).toEqual(acc);
    expect(mill.cold).toEqual([2, 0]);
    expect(auditBooks(state)).toEqual([]);
  });

  it('takes its keeper with it: the work goes on at the new place', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    runTo(state, 0.2);
    const k = state.keepers[0]!;
    expect(k).toMatchObject({ activity: 'work', site: mill.uid });
    const made = state.stock.wood;
    expect(moveBuilding(state, mill.uid, -7, -1).ok).toBe(true);
    expect(k).toMatchObject({ activity: 'work', site: mill.uid, job: 'lumber' });
    // The keeper is now headed for the middle of the new place.
    const def = BUILDING_DEFS.sawmill;
    expect(keeperTargetPos(state, 'twigjack')).toEqual({
      x: (-7 + def.w / 2) * GRID.cell,
      y: (-1 + def.h / 2) * GRID.cell,
    });
    run(state, 30);
    expect(state.stock.wood).toBeGreaterThan(made);
  });

  it('keeps work under way: a plan half raised, and an upgrade', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99 });
    const res = placePlan(state, 'sawmill', 4, 4);
    if (!res.ok) throw new Error('setup');
    const b = state.buildings.find((x) => x.uid === res.uid)!;
    b.progress = 7;
    const paid = { ...b.paid };
    expect(moveBuilding(state, b.uid, -6, -2).ok).toBe(true);
    expect(b).toMatchObject({ built: false, progress: 7, x: -6, y: -2 });
    expect(b.paid).toEqual(paid);
    const nest = build(state, 'nest');
    expect(nest.owner).toBe('twigjack');
    expect(moveBuilding(state, nest.uid, 6, 0).ok).toBe(true);
    expect(nest.owner).toBe('twigjack');
    expect(auditBooks(state)).toEqual([]);
  });

  it('moves the store and what it holds', () => {
    const state = home([], { wood: 12, berries: 5 });
    const store = state.buildings[0]!;
    expect(store.kind).toBe('storeShelf');
    expect(moveBuilding(state, store.uid, -5, 2).ok).toBe(true);
    expect(state.stock).toMatchObject({ wood: 12, berries: 5 });
    addKeeper(state, 'twigjack');
    addLight(state, 10);
    expect(auditBooks(state)).toEqual([]);
  });
});
