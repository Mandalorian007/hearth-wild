import { describe, expect, it } from 'vitest';
import { GRID, HEARTH } from '../../content/hearth';
import { RESOURCES } from '../types';
import { addLoot, setPin } from './actions';
import { keeperOf } from './core';
import { ledgerRows } from './selectors';
import { auditBooks, build, clear, days, home, nestAll, runTo, waitingAll } from './testkit';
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

  it('snuffs the goods waiting at a worksite outside the light, and nothing else', () => {
    const state = home(['twigjack']);
    nestAll(state);
    const mill = build(state, 'sawmill', FAR);
    setPin(state, 'twigjack', 'lumber');
    let snuffs = 0;
    for (let night = 0; night < 12; night++) {
      addLoot(state, { berries: 20 });
      runTo(state, HEARTH.hollowAt - 0.01);
      const stock = { ...state.stock };
      const waiting = mill.waiting.wood;
      const keepers = JSON.stringify(state.keepers.map((k) => [k.id, k.fed, k.rested, k.skill]));
      const built = state.buildings.length;
      const seen = hollows(runTo(state, HEARTH.hollowAt + 0.01));
      if (seen.length === 0) continue;
      const h = seen[0]!;
      expect(h.building).toBe(mill.uid);
      if (waiting > 0) {
        snuffs++;
        expect(h).toMatchObject({ outcome: 'snuffed', kind: 'sawmill', lost: { wood: waiting } });
        expect(mill.waiting.wood).toBe(0);
      } else expect(h.outcome).toBe('prowled');
      // The store, the keepers and the buildings are untouched.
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
    expect(state.tally.snuffed.wood).toBeGreaterThan(0);
    expect(auditBooks(state)).toEqual([]);
  });

  it('only prowls where nothing is waiting', () => {
    const state = home(['twigjack']);
    build(state, 'nest', FAR);
    nestAll(state);
    const seen = hollows(nights(state, 10));
    expect(seen.length).toBeGreaterThan(2);
    for (const h of seen) expect(h).toMatchObject({ outcome: 'prowled', kind: 'nest', lost: {} });
  });

  it('never touches the store, wherever the store stands', () => {
    const state = home(['twigjack'], { wood: 30, stone: 30 });
    nestAll(state);
    const store = state.buildings[0]!;
    store.x = FAR.x;
    store.y = FAR.y;
    const before = { wood: state.stock.wood, stone: state.stock.stone };
    setPin(state, 'twigjack', 'hauling');
    const seen = hollows(nights(state, 10));
    for (const h of seen) expect(h.outcome).toBe('light');
    // Nothing is lost (the pinned hauler may add loose wood and stone it fetched by day).
    expect(state.stock.wood).toBeGreaterThanOrEqual(before.wood);
    expect(state.stock.stone).toBeGreaterThanOrEqual(before.stone);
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
    expect(mill.waiting.wood).toBeGreaterThan(0);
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
    expect(mill.waiting.wood).toBeGreaterThan(0);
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
    const before = waitingAll(state).wood;
    runTo(state, HEARTH.nightShiftUntil + 0.02);
    expect(waitingAll(state).wood).toBeGreaterThan(before);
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
