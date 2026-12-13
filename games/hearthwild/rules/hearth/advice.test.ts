import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import { GEAR_DEFS } from '../../content/gear';
import { addLoot, placePlan, queueUpgrade } from './actions';
import {
  gearAdvice,
  gearAllDone,
  gearWaits,
  planShortfall,
  planWaiting,
  shortfall,
  suggest,
  workAdvice,
} from './advice';
import { suggestSpot } from './selectors';
import { build, home, nestAll } from './testkit';

describe('what a plan lacks', () => {
  it('is null when the store can pay, and exact by resource when it cannot', () => {
    const state = home(['twigjack'], { wood: 5 });
    expect(shortfall(state, {})).toBeNull();
    expect(shortfall(state, { wood: 5 })).toBeNull();
    expect(shortfall(state, { wood: 12, stone: 6 })).toEqual({ wood: 7, stone: 6 });
    expect(planShortfall(state, 'sawmill')).toEqual({
      wood: BUILDING_DEFS.sawmill.cost.wood! - 5,
      stone: BUILDING_DEFS.sawmill.cost.stone!,
    });
    // The first nest is given.
    expect(planShortfall(state, 'nest')).toBeNull();
    build(state, 'nest');
    state.stock.wood = 0;
    expect(planShortfall(state, 'nest')).toEqual(BUILDING_DEFS.nest.cost);
  });

  it('knows a plan that is set down and not raised', () => {
    const state = home(['twigjack'], BUILDING_DEFS.sawmill.cost);
    expect(planWaiting(state, 'sawmill')).toBe(false);
    const spot = suggestSpot(state, 'sawmill')!;
    expect(placePlan(state, 'sawmill', spot.x, spot.y).ok).toBe(true);
    expect(planWaiting(state, 'sawmill')).toBe(true);
    const done = home(['twigjack']);
    build(done, 'sawmill');
    expect(planWaiting(done, 'sawmill')).toBe(false);
  });
});

describe('work advice', () => {
  it('names each keeper’s missing worksite once, with what its plan lacks', () => {
    const state = home(['twigjack', 'tumblemoss', 'pailican'], { wood: 12, stone: 6 });
    expect(workAdvice(state)).toEqual([
      { keeper: 'twigjack', building: 'sawmill', short: null },
      { keeper: 'tumblemoss', building: 'gardenBed', short: { fibre: 4 } },
      { keeper: 'pailican', building: 'still', short: { fibre: 4 } },
    ]);
  });

  it('drops a building once it is set down, and plans the traveller does not hold', () => {
    const state = home(['pailican'], BUILDING_DEFS.still.cost);
    // Watering wants a garden bed, but that plan comes with Tumblemoss.
    expect(workAdvice(state).map((w) => w.building)).toEqual(['still']);
    const spot = suggestSpot(state, 'still')!;
    placePlan(state, 'still', spot.x, spot.y);
    expect(workAdvice(state)).toEqual([]);
  });
});

describe('gear advice', () => {
  it('says which gear can be asked for, which is short, and which is locked', () => {
    const state = home(['twigjack', 'tumblemoss'], { fibre: 6 });
    nestAll(state);
    const rows = gearAdvice(state);
    expect(rows.map((r) => r.gear)).toEqual(['staff', 'cloak', 'pack']);
    // The first staff is bound at the store's own workbench, with nobody needed.
    expect(rows[0]).toMatchObject({ level: 1, at: 'storeShelf', maker: null, locked: null });
    expect(rows[1]).toMatchObject({ level: 1, locked: { id: 'no.needsBuilding' } });
    build(state, 'gardenBed');
    state.stock.fibre = 6;
    const cloak = gearAdvice(state)[1]!;
    expect(cloak).toMatchObject({ gear: 'cloak', level: 1, short: null, locked: null });
    // Once queued it is no longer advice.
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    expect(gearAdvice(state).map((r) => r.gear)).toEqual(['staff', 'pack']);
  });

  it('counts exactly what a step lacks', () => {
    const state = home([], { wood: 2 });
    const staff = gearAdvice(state)[0]!;
    const cost = GEAR_DEFS.staff[0]!.cost;
    expect(staff.locked).toBeNull();
    expect(staff.short).toEqual({ wood: cost.wood! - 2 });
  });
});

describe('gear that waits on goods', () => {
  it('names the first piece that only goods hold back, and the first good it lacks', () => {
    const state = home(['tumblemoss'], { wood: 2 });
    nestAll(state);
    // The staff needs 6 wood at the store's workbench; the cloak has no garden bed yet.
    expect(gearWaits(state)).toEqual({ gear: 'staff', level: 1, res: 'wood', short: 4 });
    state.stock.wood = 6;
    expect(gearWaits(state)).toBeNull();
    queueUpgrade(state, 'staff');
    build(state, 'gardenBed');
    state.stock.fibre = 1;
    expect(gearWaits(state)).toEqual({ gear: 'cloak', level: 1, res: 'fibre', short: 5 });
  });

  it('knows when every piece is as good as it gets', () => {
    const state = home([]);
    expect(gearAllDone(state)).toBe(false);
    state.gear = { staff: 3, cloak: 3, pack: 1 };
    expect(gearAllDone(state)).toBe(false);
    state.gear.pack = 2;
    expect(gearAllDone(state)).toBe(true);
    expect(gearWaits(state)).toBeNull();
  });
});

describe('suggest', () => {
  it('puts what can be done now before what must be gathered for', () => {
    const state = home(['twigjack', 'tumblemoss'], {});
    nestAll(state);
    build(state, 'sawmill');
    for (const res of ['wood', 'stone', 'fibre', 'berries'] as const) state.stock[res] = 0;
    // Nothing in the store: gather for the garden bed, and for the staff.
    expect(suggest(state)).toEqual([
      {
        kind: 'gatherForPlan',
        keeper: 'tumblemoss',
        building: 'gardenBed',
        short: BUILDING_DEFS.gardenBed.cost,
      },
      { kind: 'gatherForGear', gear: 'staff', level: 1, short: GEAR_DEFS.staff[0]!.cost },
    ]);
    // With the goods in the store: the plan first, then the gear.
    addLoot(state, { wood: 20, fibre: 20 });
    expect(suggest(state)).toEqual([
      { kind: 'setPlan', keeper: 'tumblemoss', building: 'gardenBed' },
      { kind: 'makeGear', gear: 'staff', level: 1, at: 'storeShelf' },
    ]);
  });

  it('is empty when every keeper has its work and all gear is made or in the making', () => {
    const state = home(['twigjack'], {});
    nestAll(state);
    build(state, 'sawmill');
    state.gear.staff = GEAR_DEFS.staff.length;
    state.gear.cloak = GEAR_DEFS.cloak.length;
    state.gear.pack = GEAR_DEFS.pack.length;
    expect(suggest(state)).toEqual([]);
  });

  it('does not change the hearth', () => {
    const state = home(['twigjack', 'tumblemoss'], { wood: 3 });
    const before = JSON.stringify(state);
    suggest(state);
    workAdvice(state);
    gearAdvice(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});
