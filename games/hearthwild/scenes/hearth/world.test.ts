import { describe, expect, it } from 'vitest';
import { HEARTH } from '../../content/hearth';
import { addKeeper, canPlace, createHearth, placePlan } from '../../rules/hearth';
import {
  boxDistance,
  CELL,
  clockPhase,
  collectSpots,
  ghostCell,
  HERO_RADIUS,
  isHearthState,
  MEADOW,
  nearestNode,
  nearestSpot,
  resolveWalk,
  SIGN,
  type Sky,
  type Spot,
  skyAt,
  WALK,
} from './world';

describe('walking', () => {
  it('keeps the traveller inside the meadow and the road', () => {
    const state = createHearth(1);
    const p = resolveWalk({ x: 99999, y: -99999 }, state);
    expect(p.x).toBeLessThanOrEqual(WALK.x1);
    expect(p.y).toBeGreaterThanOrEqual(WALK.y0);
  });

  it('pushes the traveller out of the hearthstone and out of buildings', () => {
    const state = createHearth(1);
    const p = resolveWalk({ x: 4, y: 3 }, state);
    expect(Math.hypot(p.x, p.y)).toBeGreaterThan(HERO_RADIUS);
    const store = state.buildings[0];
    expect(store).toBeDefined();
    if (!store) return;
    const q = resolveWalk({ x: (store.x + 0.5) * CELL, y: (store.y + 0.5) * CELL }, state);
    // The solid part sits a little inside the footprint; the traveller ends outside it.
    const inside =
      q.x > store.x * CELL + 26 &&
      q.x < (store.x + 2) * CELL - 26 &&
      q.y > store.y * CELL + 56 &&
      q.y < (store.y + 2) * CELL - 34;
    expect(inside).toBe(false);
  });

  it('the bottom edge of the meadow stops a walk down; it never slides it to the road', () => {
    const state = createHearth(1);
    // Far to the left, walking down past the edge (seen in play: -968,1149 → -260,1178).
    let p = { x: -968, y: 1149 };
    for (let i = 0; i < 30; i++) {
      p = resolveWalk({ x: p.x, y: p.y + 6 }, state);
      expect(p.x).toBe(-968);
    }
    expect(p.y).toBe(MEADOW.y1 - 30);
    // On the road stub, its sides still hold: a step sideways does not jump back up.
    const q = resolveWalk({ x: SIGN.x + 270, y: SIGN.y + 60 }, state);
    expect(q).toEqual({ x: SIGN.x + 260, y: SIGN.y + 60 });
    // And the road is still walked from the meadow straight down.
    const d = resolveWalk({ x: SIGN.x + 200, y: MEADOW.y1 + 40 }, state);
    expect(d).toEqual({ x: SIGN.x + 200, y: MEADOW.y1 + 40 });
  });
});

describe('spots', () => {
  it('measures to a box edge, zero inside', () => {
    expect(boxDistance(0, 0, 0, 0, 10, 10)).toBe(0);
    expect(boxDistance(30, 0, 0, 0, 10, 10)).toBe(20);
  });

  it('offers only the nearest thing in reach', () => {
    const state = createHearth(1);
    const spots: Spot[] = [];
    const n = collectSpots(state, [], spots);
    expect(nearestSpot(spots, n, 0, 110)?.kind).toBe('hearthstone');
    expect(nearestSpot(spots, n, SIGN.x, SIGN.y - 60)?.kind).toBe('sign');
    const far = nearestSpot(spots, n, WALK.x0, WALK.y1);
    expect(far === null || far.kind === 'node').toBe(true);
  });

  it('offers the hearthstone and the sign from where they are drawn (hearth-truth)', () => {
    const state = createHearth(1);
    const spots: Spot[] = [];
    const n = collectSpots(state, [], spots);
    // Below the stone, beside it, and at the sign's post from either side.
    expect(nearestSpot(spots, n, 0, 200)?.kind).toBe('hearthstone');
    expect(nearestSpot(spots, n, 150, 60)?.kind).toBe('hearthstone');
    expect(nearestSpot(spots, n, SIGN.x - 90, SIGN.y)?.kind).toBe('sign');
    expect(nearestSpot(spots, n, SIGN.x + 90, SIGN.y + 30)?.kind).toBe('sign');
  });

  it('never lets a picked-clean node mask a live thing in reach (hearth-truth)', () => {
    const state = createHearth(1);
    const spots: Spot[] = [];
    const node = state.nodes[0]!;
    node.amount = 0;
    const n = collectSpots(state, [], spots);
    const dull = spots.slice(0, n).find((s) => s.kind === 'node' && s.id === node.id)!;
    expect(dull.dull).toBe(true);
    // A live spot farther off, but in reach, wins over the empty node underfoot.
    const live: Spot = { ...dull, kind: 'site', id: 99, x: dull.x + 120, dull: false, reach: 200 };
    const both = [dull, live];
    expect(nearestSpot(both, 2, dull.x, dull.y)?.kind).toBe('site');
    expect(nearestSpot([dull], 1, dull.x, dull.y)?.kind).toBe('node');
  });

  it('keeps a fixed thing offered when a keeper walks by a traveller standing still (hearth-flake)', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    const spots: Spot[] = [];
    let n = collectSpots(state, [{ x: -5000, y: -5000 }], spots);
    const store = spots.slice(0, n).find((s) => s.kind === 'store')!;
    // The traveller stands below the store, most of its reach away.
    const x = store.x;
    const y = store.y + store.hh + store.reach - 10;
    expect(nearestSpot(spots, n, x, y)?.kind).toBe('store');
    const { id } = store;

    // Twigjack walks right past: nearer than the store by more than its handicap.
    n = collectSpots(state, [{ x: x + 12, y: y + 6 }], spots);
    // With nothing offered before (the traveller is walking), the nearer keeper is offered.
    expect(nearestSpot(spots, n, x, y)?.kind).toBe('keeper');
    // Standing at the store with its prompt up, the store keeps it.
    expect(nearestSpot(spots, n, x, y, 'store', id)?.kind).toBe('store');
    // Out of the store's reach, there is nothing to keep: the keeper is offered.
    expect(nearestSpot(spots, n, x, y + 40, 'store', id)?.kind).toBe('keeper');
    // A keeper already offered holds no such claim over the store.
    n = collectSpots(state, [{ x: x + 80, y: y + 6 }], spots);
    expect(nearestSpot(spots, n, x, y, 'keeper', 0)?.kind).toBe('store');
  });

  it('lets a keeper have the prompt once the kept node is picked clean (hearth-flake)', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    const node = state.nodes[0]!;
    const spots: Spot[] = [];
    let n = collectSpots(state, [{ x: -5000, y: -5000 }], spots);
    const at = spots.slice(0, n).find((s) => s.kind === 'node' && s.id === node.id)!;
    const { x, y } = at;
    n = collectSpots(state, [{ x: x + 40, y }], spots);
    expect(nearestSpot(spots, n, x, y, 'node', node.id)?.kind).toBe('node');
    node.amount = 0;
    n = collectSpots(state, [{ x: x + 40, y }], spots);
    expect(nearestSpot(spots, n, x, y, 'node', node.id)?.kind).toBe('keeper');
  });

  it('lists a plan going up as a site, and a keeper by its index', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    let placed = false;
    for (let x = 3; x < 8 && !placed; x++) {
      if (canPlace(state, 'nest', x, 3).ok) placed = placePlan(state, 'nest', x, 3).ok;
    }
    expect(placed).toBe(true);
    const spots: Spot[] = [];
    const n = collectSpots(state, [{ x: 500, y: 500 }], spots);
    const kinds = spots.slice(0, n).map((s) => s.kind);
    expect(kinds).toContain('site');
    expect(spots.slice(0, n).find((s) => s.kind === 'keeper')?.id).toBe(0);
  });
});

describe('placing', () => {
  it('holds the plan a step ahead, on the grid', () => {
    const out = { x: 0, y: 0 };
    ghostCell(600, 600, 1, 0, 'nest', out);
    expect(Number.isInteger(out.x)).toBe(true);
    expect((out.x + 0.5) * CELL).toBeGreaterThan(600);
    ghostCell(600, 600, -1, 0, 'nest', out);
    expect((out.x + 0.5) * CELL).toBeLessThan(600);
  });
});

describe('the sky and the clock', () => {
  it('goes day, dusk, night in step with the rules', () => {
    expect(clockPhase(0.01)).toBe('dawn');
    expect(clockPhase(HEARTH.duskAt - 0.01)).toBe('day');
    expect(clockPhase(HEARTH.duskAt + 0.01)).toBe('dusk');
    expect(clockPhase(HEARTH.nightAt + 0.01)).toBe('night');
  });

  it('is fully dark only at night and cross-fades between', () => {
    const sky: Sky = { from: 'day', to: 'day', u: 0, dark: 0 };
    expect(skyAt(0.3, sky).dark).toBe(0);
    expect(skyAt(0.9, sky).dark).toBe(1);
    for (let f = 0; f < 1; f += 0.01) {
      skyAt(f, sky);
      expect(sky.u).toBeGreaterThanOrEqual(0);
      expect(sky.u).toBeLessThanOrEqual(1);
      expect(sky.dark).toBeGreaterThanOrEqual(0);
      expect(sky.dark).toBeLessThanOrEqual(1);
    }
  });
});

describe('helpers', () => {
  it('finds the nearest node that still has something', () => {
    const state = createHearth(1);
    const first = nearestNode(state, 'berries', 0, 0);
    expect(first).not.toBeNull();
    for (const n of state.nodes) if (n.id === first?.id) n.amount = 0;
    expect(nearestNode(state, 'berries', 0, 0)?.id).not.toBe(first?.id);
  });

  it('knows a saved hearth from anything else', () => {
    expect(isHearthState(createHearth(1))).toBe(true);
    expect(isHearthState(null)).toBe(false);
    expect(isHearthState({ version: 1 })).toBe(false);
    expect(isHearthState(JSON.parse(JSON.stringify(createHearth(2))))).toBe(true);
  });
});
