import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import { HEARTH } from '../../content/hearth';
import { addKeeper, canPlace, createHearth, placePlan, queueUpgrade } from '../../rules/hearth';
import { build, home, nestAll, run } from '../../rules/hearth/testkit';
import {
  BODY,
  bodyGap,
  boxDistance,
  CELL,
  clockPhase,
  collectSpots,
  ghostAt,
  ghostCell,
  HERO_RADIUS,
  inReach,
  isHearthState,
  keeperPose,
  MEADOW,
  nearestNode,
  nearestSpot,
  plentyOf,
  REACH,
  resolveWalk,
  restingAt,
  SIGN,
  SIGN_LEAN,
  type Sky,
  type Spot,
  signLean,
  skyAt,
  WALK,
  warmthFill,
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

  it('offers a thing as soon as the traveller is drawn touching it, from every side', () => {
    const state = createHearth(1);
    const spots: Spot[] = [];
    const n = collectSpots(state, [], spots);
    for (let i = 0; i < n; i++) {
      const s = spots[i]!;
      if (s.kind === 'keeper') continue;
      // From below, the hat reaches the thing a body's height before the feet do.
      const below = s.y + s.hh + BODY.tall + BODY.touch - 1;
      expect(inReach(s, s.x, below), `${s.kind} ${s.id} from below`).toBe(true);
      expect(bodyGap(s, s.x, below)).toBeLessThanOrEqual(BODY.touch);
      // Beside it, shoulder to its edge; above it, feet at its top.
      expect(inReach(s, s.x - s.hw - BODY.hw - BODY.touch + 1, s.y)).toBe(true);
      expect(inReach(s, s.x + s.hw + BODY.hw + BODY.touch - 1, s.y)).toBe(true);
      expect(inReach(s, s.x, s.y - s.hh - BODY.touch + 1)).toBe(true);
      // And not from across the meadow.
      expect(inReach(s, s.x, s.y + s.hh + BODY.tall + 400)).toBe(false);
      expect(inReach(s, s.x + s.hw + 600, s.y)).toBe(false);
    }
    // The hearthstone on a first walk up the road, from the south: offered with the hat on it.
    expect(nearestSpot(spots, n, 0, 250)?.kind).toBe('hearthstone');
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
    // Out of the store's reach (the hat no longer touches it), there is nothing to keep.
    expect(nearestSpot(spots, n, x, y + 115, 'store', id)?.kind).toBe('keeper');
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

describe('a plan held under the pointer', () => {
  it('sits with its middle on the pointed place, whatever its size', () => {
    const out = { x: 0, y: 0 };
    // A nest is one cell: the cell the pointer is in.
    expect(ghostAt(CELL * 3.5, CELL * -1.5, 'nest', out)).toEqual({ x: 3, y: -2 });
    expect(ghostAt(CELL * 3.9, CELL * -1.1, 'nest', out)).toEqual({ x: 3, y: -2 });
    // A wider plan is centred on it.
    const def = BUILDING_DEFS.sawmill;
    ghostAt(CELL * 4, CELL * 4, 'sawmill', out);
    expect(out.x).toBe(Math.round(4 - def.w / 2));
    expect(out.y).toBe(Math.round(4 - def.h / 2));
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

describe('one job for E at a bench', () => {
  it('makes a bench the gear spot while gear is made there', () => {
    // The cloak is the piece with a bench of its own (the first staff is bound at the store).
    const state = home(['twigjack', 'tumblemoss'], { berries: 40, wood: 80, stone: 80, fibre: 80 });
    nestAll(state);
    const bed = build(state, 'gardenBed');
    run(state, 2);
    const spots: Spot[] = [];
    let n = collectSpots(state, [], spots);
    expect(
      spots.slice(0, n).find((s) => s.id === bed.uid && s.kind !== 'node' && s.kind !== 'keeper')
        ?.kind,
    ).toBe('bench');
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    n = collectSpots(state, [], spots);
    expect(
      spots.slice(0, n).find((s) => s.id === bed.uid && s.kind !== 'node' && s.kind !== 'keeper')
        ?.kind,
    ).toBe('craft');
  });
});

describe('reach', () => {
  it('reaches a building a step short of its walls and a keeper beside its fur', () => {
    expect(REACH.building).toBeGreaterThanOrEqual(110);
    expect(REACH.keeper).toBeGreaterThanOrEqual(120);
  });
});

describe('the road sign on the page', () => {
  it('draws the camera toward the sign near it, and not from afar', () => {
    const out = { x: 0, y: 0 };
    signLean(SIGN.x + 500, SIGN.y - 200, out);
    expect(out.x).toBeLessThan(SIGN.x + 500);
    expect(out.y).toBeGreaterThan(SIGN.y - 200);
    signLean(SIGN.x + SIGN_LEAN, SIGN.y - 400, out);
    expect(out).toEqual({ x: SIGN.x + SIGN_LEAN, y: SIGN.y - 400 });
  });
});

describe('the Warmth bar', () => {
  it('is as full as its words: 60 of 150 is 40%', () => {
    expect(warmthFill(60, 150)).toBeCloseTo(0.4);
    expect(warmthFill(0, 60)).toBe(0);
    expect(warmthFill(200, 150)).toBe(1);
    expect(warmthFill(800, null)).toBe(1);
  });
});

describe('keepers at supper', () => {
  it('draws a keeper eating only when it was fed', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    const k = state.keepers[0]!;
    k.activity = 'supper';
    k.fed = true;
    expect(keeperPose(k)).toBe('eat');
    k.fed = false;
    expect(keeperPose(k)).toBe('idle');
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

describe('resting at plenty (D-055)', () => {
  it('puts a keeper beside its building once the store has plenty of what it makes', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    run(state, 2);
    const k = state.keepers[0]!;
    expect(restingAt(state, k)).toBeNull();
    state.stock.wood = HEARTH.woodTarget;
    // Long enough to finish what it was at and choose again; short of dusk.
    for (let i = 0; i < 30 && k.blocked !== 'plenty'; i++) run(state, 1);
    expect(k.blocked).toBe('plenty');
    expect(restingAt(state, k)?.uid).toBe(mill.uid);
    expect(plentyOf(mill)).toBe('wood');
    // Use some of the wood and it goes back to the saw.
    state.stock.wood = 0;
    for (let i = 0; i < 30 && k.blocked === 'plenty'; i++) run(state, 1);
    expect(restingAt(state, k)).toBeNull();
  });
});
