import { describe, expect, it } from 'vitest';
import { GRID, HEARTH } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import { type BuildingId, RESOURCES } from '../types';
import { addLoot, setPin } from './actions';
import { isCold, keeperOf, takeOut } from './core';
import { ledgerRows } from './selectors';
import { coldCost } from './sim';
import { auditBooks, build, clear, days, home, madeAll, nestAll, run, runTo } from './testkit';
import type { HearthEvent, HearthState } from './types';

type Hollow = Extract<HearthEvent, { type: 'hollow' }>;
const hollows = (events: readonly HearthEvent[]) =>
  events.filter((e): e is Hollow => e.type === 'hollow');

const FAR = { x: GRID.maxX - 2, y: GRID.maxY - 1 };

/** Play `n` days, keeping supper on the table. */
function nights(state: HearthState, n: number): HearthEvent[] {
  const events: HearthEvent[] = [];
  for (let i = 0; i < n; i++) {
    addLoot(state, { berries: 20 });
    events.push(...days(state, 1));
  }
  return events;
}

describe('the Hollow at the edge of the light', () => {
  it('never comes to an empty hearth', () => {
    const state = home([]);
    expect(hollows(days(state, 12))).toEqual([]);
  });

  it('turns back when everything built stands in the warm light', () => {
    const state = home(['twigjack']);
    nestAll(state);
    build(state, 'sawmill');
    const seen = hollows(nights(state, 12));
    expect(seen.length).toBeGreaterThan(3);
    expect(seen.length).toBeLessThan(12);
    for (const h of seen) expect(h).toMatchObject({ outcome: 'light', building: -1, lost: {} });
    expect(state.tally.snuffed).toEqual(home([]).tally.snuffed);
  });

  it('leaves a making building outside the light cold: the next goods it makes are lost', () => {
    const state = home(['twigjack']);
    nestAll(state);
    const mill = build(state, 'sawmill', FAR);
    setPin(state, 'twigjack', 'lumber');
    const cost = coldCost(mill);
    // A quarter of a day's wood at this level, as the hearth numbers say.
    expect(cost).toEqual({
      wood: Math.round(JOB_DEFS.lumber.outputs[0]!.perDay * HEARTH.snuffShare),
    });
    let snuffs = 0;
    for (let night = 0; night < 12; night++) {
      addLoot(state, { berries: 20 });
      takeOut(state, 'wood', state.stock.wood);
      runTo(state, HEARTH.hollowAt - 0.01);
      const stock = { ...state.stock };
      const keepers = JSON.stringify(state.keepers.map((k) => [k.id, k.fed, k.rested, k.skill]));
      const built = state.buildings.length;
      const seen = hollows(runTo(state, HEARTH.hollowAt + 0.01));
      if (seen.length === 0) continue;
      snuffs++;
      const h = seen[0]!;
      expect(h).toMatchObject({ outcome: 'snuffed', building: mill.uid, kind: 'sawmill' });
      expect(h.lost).toEqual(cost);
      // Hit again before it has paid, it is no colder: the cost is set, never added.
      expect(mill.cold[0]).toBe(cost.wood);
      expect(isCold(mill)).toBe(true);
      // The store, the keepers and the buildings are untouched: nothing made is ever taken.
      expect(state.stock).toEqual(stock);
      expect(JSON.stringify(state.keepers.map((k) => [k.id, k.fed, k.rested, k.skill]))).toBe(
        keepers,
      );
      expect(state.buildings.length).toBe(built);
      expect(mill.built).toBe(true);
      expect(state.hollow).toEqual({ outcome: h.outcome, target: mill.uid });
      runTo(state, HEARTH.hollowGoneAt);
      expect(state.hollow).toBeNull();
    }
    expect(snuffs).toBeGreaterThan(2);
    expect(auditBooks(state)).toEqual([]);
  });

  it('pays the cold with the next goods made, then the building is warm again', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill', FAR);
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    clear(state, 'wood');
    state.tally.made.wood = 0;
    mill.acc[0] = 0;
    mill.cold[0] = 3;
    const perDay = JOB_DEFS.lumber.outputs[0]!.perDay;
    const made = Math.floor((perDay * 0.5) / HEARTH.duskAt);
    const events = runTo(state, 0.5);
    expect(state.tally.snuffed.wood).toBe(3);
    expect(state.stock.wood).toBe(made - 3);
    expect(madeAll(state).wood).toBe(made - 3);
    expect(events.filter((e) => e.type === 'hauled')).toHaveLength(made - 3);
    expect(isCold(mill)).toBe(false);
    expect(auditBooks(state)).toEqual([]);
  });

  it('takes no berries for a tonic the cold will have', () => {
    const state = home(['pailican'], { berries: 60 });
    nestAll(state);
    const still = build(state, 'still', FAR);
    setPin(state, 'pailican', 'brewing');
    runTo(state, 0);
    still.cold[0] = 1;
    const berries = state.stock.berries;
    const brewed = () => state.tally.snuffed.tonics + madeAll(state).tonics;
    while (brewed() < 1) run(state, 1);
    expect(state.tally.snuffed.tonics).toBe(1);
    expect(state.stock.tonics).toBe(0);
    expect(state.stock.berries).toBe(berries);
    while (brewed() < 2) run(state, 1);
    expect(state.stock.tonics).toBe(1);
    expect(state.stock.berries).toBe(berries - (JOB_DEFS.brewing.inputs.berries ?? 0));
  });

  it('costs each making building a quarter day of what it makes, at least one', () => {
    const state = home([]);
    const cost = (kind: BuildingId) => coldCost(build(state, kind));
    expect(cost('sawmill')).toEqual({ wood: 3 });
    expect(cost('gardenBed')).toEqual({ berries: 1 });
    expect(cost('still')).toEqual({ tonics: 1 });
    expect(cost('quarry')).toEqual({ stone: 2, ore: 1 });
    expect(cost('forge')).toEqual({ ingots: 2 });
    expect(cost('dynamo')).toEqual({});
    expect(coldCost({ ...state.buildings[0]!, kind: 'nest' })).toEqual({});
  });

  it('goes for a making building before any other, and only prowls where nothing is made', () => {
    const state = home(['twigjack']);
    build(state, 'nest', FAR);
    nestAll(state);
    const seen = hollows(nights(state, 10));
    expect(seen.length).toBeGreaterThan(2);
    for (const h of seen) expect(h).toMatchObject({ outcome: 'prowled', kind: 'nest', lost: {} });
    const mill = build(state, 'sawmill', { x: FAR.x - 6, y: FAR.y });
    const after = hollows(nights(state, 10));
    expect(after.length).toBeGreaterThan(2);
    for (const h of after) expect(h).toMatchObject({ outcome: 'snuffed', building: mill.uid });
  });

  it('never touches the store, wherever the store stands', () => {
    const state = home(['twigjack'], { wood: 30, stone: 30 });
    nestAll(state);
    const store = state.buildings[0]!;
    store.x = FAR.x;
    store.y = FAR.y;
    const before = { wood: state.stock.wood, stone: state.stock.stone };
    const seen = hollows(nights(state, 10));
    for (const h of seen) expect(h.outcome).toBe('light');
    // Nothing is lost.
    expect(state.stock.wood).toBe(before.wood);
    expect(state.stock.stone).toBe(before.stone);
  });

  it('turns back from Glimmoth on watch, even with worksites out in the dark', () => {
    const state = home(['twigjack', 'glimmoth']);
    nestAll(state);
    const mill = build(state, 'sawmill', FAR);
    setPin(state, 'twigjack', 'lumber');
    const seen = hollows(nights(state, 10));
    expect(seen.length).toBeGreaterThan(2);
    for (const h of seen) expect(h).toMatchObject({ outcome: 'watch', building: -1 });
    expect(state.tally.snuffed.wood).toBe(0);
    expect(isCold(mill)).toBe(false);
    expect(state.stock.wood).toBeGreaterThan(0);
  });

  it('is not turned back by a hungry Glimmoth', () => {
    const state = home(['twigjack', 'glimmoth']);
    nestAll(state);
    build(state, 'sawmill', FAR);
    setPin(state, 'twigjack', 'lumber');
    // Twigjack eats first; there is never enough left for Glimmoth.
    const events: HearthEvent[] = [];
    for (let i = 0; i < 10; i++) {
      state.stock.berries = 1;
      state.tally.into.berries = state.tally.out.berries + 1;
      events.push(...days(state, 1));
    }
    const seen = hollows(events);
    expect(seen.length).toBeGreaterThan(2);
    for (const h of seen) expect(['snuffed', 'prowled']).toContain(h.outcome);
    expect(seen.some((h) => h.outcome === 'snuffed')).toBe(true);
  });
});

describe('the dynamo and the lamps', () => {
  function lampHearth() {
    const state = home(['twigjack', 'glimmoth'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill', FAR);
    const dynamo = build(state, 'dynamo');
    dynamo.charge = 1;
    return { state, mill, dynamo };
  }

  it('charges by day, lights the lamps at dusk and spends one night of charge', () => {
    const { state, dynamo } = lampHearth();
    runTo(state, 0);
    expect(state.lampsLit).toBe(false);
    runTo(state, 0.3);
    expect(keeperOf(state, 'glimmoth')).toMatchObject({ activity: 'work', job: 'charging' });
    expect(ledgerRows(state)[1]?.doing.id).toBe('doing.charging');
    const events = runTo(state, HEARTH.duskAt);
    expect(dynamo.charge).toBe(0);
    expect(events).toContainEqual({ type: 'lampsLit' });
    expect(state.lampsLit).toBe(true);
    runTo(state, 0);
    expect(state.lampsLit).toBe(false);
  });

  it('turns the Hollow back with lit lamps, so nothing is snuffed out in the dark', () => {
    const { state, mill } = lampHearth();
    setPin(state, 'twigjack', 'lumber');
    const seen = hollows(nights(state, 10));
    expect(seen.length).toBeGreaterThan(2);
    for (const h of seen) expect(h.outcome).toBe('lamps');
    expect(state.tally.snuffed.wood).toBe(0);
    expect(isCold(mill)).toBe(false);
    expect(state.stock.wood).toBeGreaterThan(0);
  });

  it('lets one keeper work a night shift under the lamps, then sleep until dawn', () => {
    const { state } = lampHearth();
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    const events = runTo(state, HEARTH.nightAt + 0.02);
    expect(events).toContainEqual({ type: 'nightShift', keeper: 'twigjack' });
    expect(state.nightShift).toBe('twigjack');
    const twig = keeperOf(state, 'twigjack')!;
    expect(twig).toMatchObject({ activity: 'work', job: 'lumber' });
    const before = madeAll(state).wood;
    runTo(state, HEARTH.nightShiftUntil + 0.02);
    expect(madeAll(state).wood).toBeGreaterThan(before);
    expect(twig.activity).toBe('sleep');
    runTo(state, 0.95);
    expect(twig.activity).toBe('sleep');
    // The shift is a gift of the lamps: it costs no morning nap.
    clear(state, 'wood');
    runTo(state, 0.05);
    expect(twig).toMatchObject({ activity: 'work', job: 'lumber' });
  });

  it('has no night shift without lamps', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    build(state, 'sawmill');
    const events = days(state, 3);
    expect(events.some((e) => e.type === 'nightShift')).toBe(false);
    expect(events.some((e) => e.type === 'lampsLit' || e.type === 'lampsDark')).toBe(false);
  });

  it('keeps the lamps dark when Glimmoth went hungry, and says why', () => {
    const { state } = lampHearth();
    runTo(state, 0);
    state.stock.berries = 1;
    state.tally.into.berries = state.tally.out.berries + 1;
    const events = runTo(state, HEARTH.duskAt);
    expect(events).toContainEqual({ type: 'wentHungry', keeper: 'glimmoth' });
    expect(events).toContainEqual({ type: 'lampsDark', reason: 'hungry' });
    expect(state.lampsLit).toBe(false);
    // Hungry, it does not keep watch either.
    runTo(state, 0.8);
    expect(keeperOf(state, 'glimmoth')?.job).not.toBe('nightWatch');
  });

  it('keeps the lamps dark when the dynamo is flat', () => {
    const { state, dynamo } = lampHearth();
    setPin(state, 'glimmoth', 'nightWatch');
    runTo(state, 0);
    dynamo.charge = 0;
    const events = runTo(state, HEARTH.duskAt);
    expect(dynamo.charge).toBe(0);
    expect(events).toContainEqual({ type: 'lampsDark', reason: 'charge' });
    runTo(state, 0.8);
    expect(keeperOf(state, 'glimmoth')).toMatchObject({ activity: 'work', job: 'nightWatch' });
  });
});

describe('Kilnback by night', () => {
  it('kindles by day, widening the light, and smelts after dark', () => {
    const state = home(['kilnback'], { berries: 40, ore: 30 });
    nestAll(state);
    const forge = build(state, 'forge');
    runTo(state, 0);
    runTo(state, 0.5);
    const kiln = keeperOf(state, 'kilnback')!;
    expect(state.kindle).toBeGreaterThan(0.5);
    const made = state.tally.made.ingots;
    runTo(state, 0.8);
    expect(kiln).toMatchObject({ activity: 'work', job: 'smelting', site: forge.uid });
    runTo(state, 0.99);
    expect(state.tally.made.ingots).toBeGreaterThan(made);
    for (const res of RESOURCES) expect(state.stock[res]).toBeGreaterThanOrEqual(0);
    expect(auditBooks(state)).toEqual([]);
  });

  it('lets the kindling die down when nobody tends it', () => {
    const state = home(['kilnback'], { berries: 40 });
    nestAll(state);
    state.kindle = 1;
    setPin(state, 'kilnback', 'smelting');
    days(state, 2);
    expect(state.kindle).toBe(0);
  });
});
