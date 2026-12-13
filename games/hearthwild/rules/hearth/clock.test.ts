import { describe, expect, it } from 'vitest';
import { HEARTH, WILD_NODES } from '../../content/hearth';
import { addKeeper, addLight, addLoot, gatherByHand } from './actions';
import { createHearth, DAY, dayFraction, phaseOf } from './core';
import { stepHearth } from './sim';
import { auditBooks, build, days, home, nestAll, run, runTo } from './testkit';
import type { HearthEvent } from './types';

describe('createHearth', () => {
  it('starts with the store shelf standing, an empty store and nobody home', () => {
    const state = createHearth(3);
    expect(state.day).toBe(1);
    expect(phaseOf(state)).toBe('day');
    expect(state.keepers).toEqual([]);
    expect(state.buildings.map((b) => [b.kind, b.built])).toEqual([['storeShelf', true]]);
    expect(Object.values(state.stock).every((n) => n === 0)).toBe(true);
    expect(state.rank).toBe(1);
    expect(state.slots).toBe(0);
    expect(state.plans).toEqual([]);
  });

  it('is plain JSON', () => {
    const state = home(['twigjack', 'kilnback'], { wood: 5 });
    build(state, 'sawmill');
    days(state, 2);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('stepHearth', () => {
  it('gives the same hearth whatever the frame rate', () => {
    const make = () => {
      const s = home(['twigjack', 'tumblemoss'], { berries: 30, wood: 30, stone: 30, fibre: 10 });
      nestAll(s);
      build(s, 'sawmill');
      build(s, 'gardenBed');
      return s;
    };
    const a = make();
    const b = make();
    const c = make();
    for (let i = 0; i < 700; i++) stepHearth(a, 1);
    for (let i = 0; i < 2800; i++) stepHearth(b, 0.25);
    stepHearth(c, 700);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('carries a part-tick over to the next call', () => {
    const state = createHearth(1);
    const t = state.time;
    stepHearth(state, 0.5);
    expect(state.time).toBe(t);
    stepHearth(state, 0.5);
    expect(state.time).toBe(t + 1);
  });

  it('drains events once: dusk, night and dawn in order, each once a day', () => {
    const state = home(['twigjack'], { berries: 10 });
    const events = days(state, 2);
    const clock = events
      .filter((e) => e.type === 'dawn' || e.type === 'dusk' || e.type === 'night')
      .map((e) => e.type);
    expect(clock).toEqual(['dusk', 'night', 'dawn', 'dusk', 'night', 'dawn']);
    expect(state.events).toEqual([]);
    expect(state.day).toBe(3);
  });

  it('appends to the array it is given and returns it', () => {
    const state = home(['twigjack'], { berries: 10 });
    const out: HearthEvent[] = [];
    runTo(state, HEARTH.duskAt - 1 / DAY);
    expect(stepHearth(state, 1, out)).toBe(out);
    expect(out.some((e) => e.type === 'dusk')).toBe(true);
  });

  it('moves through day, dusk and night', () => {
    const state = createHearth(1);
    runTo(state, 0.1);
    expect(phaseOf(state)).toBe('day');
    runTo(state, 0.65);
    expect(phaseOf(state)).toBe('dusk');
    runTo(state, 0.8);
    expect(phaseOf(state)).toBe('night');
    expect(dayFraction(state)).toBeCloseTo(0.8);
  });

  it('does nothing harmful on an empty hearth for a long time', () => {
    const state = createHearth(9);
    const events = days(state, 30);
    expect(events.filter((e) => e.type === 'hollow')).toEqual([]);
    expect(auditBooks(state)).toEqual([]);
    expect(state.day).toBe(31);
  });
});

describe('wild nodes', () => {
  it('are picked by hand into the store, and regrow over days', () => {
    const state = createHearth(1);
    const node = state.nodes.find((n) => n.res === 'berries')!;
    const def = WILD_NODES[node.id]!;
    const first = gatherByHand(state, node.id);
    expect(first).toMatchObject({ ok: true, res: 'berries', n: HEARTH.handGather });
    expect(state.stock.berries).toBe(HEARTH.handGather);
    expect(state.pack.berries).toBe(0);
    while (gatherByHand(state, node.id).ok) {}
    expect(node.amount).toBe(0);
    expect(state.pack.berries + state.stock.berries).toBe(def.max);
    const again = gatherByHand(state, node.id);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.reason).toBe('no.nothingToGather');
    days(state, 1);
    expect(node.amount).toBe(def.regrowPerDay);
    days(state, 10);
    expect(node.amount).toBe(def.max);
    expect(gatherByHand(state, 999).ok).toBe(false);
    expect(auditBooks(state)).toEqual([]);
  });
});

describe('loot and Light', () => {
  it('puts loot straight in the store and remembers what the store has seen', () => {
    const state = createHearth(1);
    addLoot(state, { wood: 12, stone: 9, ore: 0 });
    expect(state.stock.wood).toBe(12);
    expect(state.stock.stone).toBe(9);
    expect(state.seen).toEqual(['wood', 'stone']);
    addLoot(state, { wood: -5 });
    expect(state.stock.wood).toBe(12);
    expect(auditBooks(state)).toEqual([]);
  });

  it('turns Light into warmth and rank, with events, and rank never falls', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    run(state, 1);
    addLight(state, 45);
    expect(state.rank).toBe(2);
    expect(state.slots).toBe(2);
    const events = run(state, 1);
    expect(events).toContainEqual({ type: 'rankRose', rank: 2 });
    expect(events).toContainEqual({ type: 'slotOpened', slots: 2 });
    addLight(state, -100);
    addLight(state, 0);
    expect(state.rank).toBe(2);
    expect(state.light).toBe(45);
  });
});
