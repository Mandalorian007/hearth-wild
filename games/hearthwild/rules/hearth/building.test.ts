import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { GRID, HEARTH, STORE_SPOT } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import {
  addKeeper,
  addLight,
  addLoot,
  cancelPlan,
  haulByHand,
  helpBuild,
  markSeen,
  placePlan,
  planCost,
  setPin,
  upgradeBuilding,
} from './actions';
import {
  buildingCentre,
  canPlace,
  effortOf,
  inHearthLight,
  keeperOf,
  siteCap,
  storeCapacity,
  warmRadius,
  warmth,
} from './core';
import {
  availablePlans,
  buildingsOutsideLight,
  ledgerRows,
  siteHelpers,
  siteSecondsLeft,
  stockChips,
  suggestSpot,
  warmthProgress,
  whatsNew,
} from './selectors';
import { auditBooks, build, clear, days, home, nestAll, run, runTo, waitingAll } from './testkit';

describe('placing plans', () => {
  it('needs the plan to be unlocked', () => {
    const state = home([], { wood: 99, stone: 99 });
    const res = placePlan(state, 'sawmill', 4, 4);
    expect(res).toMatchObject({ ok: false, reason: 'no.locked' });
  });

  it('takes the cost from the store when the plan is set down', () => {
    const state = home(['twigjack'], { wood: 20, stone: 10 });
    const res = placePlan(state, 'sawmill', 4, 4);
    expect(res.ok).toBe(true);
    expect(state.stock.wood).toBe(20 - BUILDING_DEFS.sawmill.cost.wood!);
    expect(state.stock.stone).toBe(10 - BUILDING_DEFS.sawmill.cost.stone!);
    const b = state.buildings.at(-1)!;
    expect(b).toMatchObject({ kind: 'sawmill', x: 4, y: 4, built: false, level: 1 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('refuses when the store cannot pay, and takes nothing', () => {
    const state = home(['twigjack'], { wood: 11, stone: 10 });
    expect(placePlan(state, 'sawmill', 4, 4)).toMatchObject({ ok: false, reason: 'no.cost' });
    expect(state.stock.wood).toBe(11);
    expect(state.buildings).toHaveLength(1);
  });

  it('gives the first nest for nothing, and one nest per keeper', () => {
    const state = home(['twigjack']);
    expect(planCost(state, 'nest')).toEqual({});
    expect(placePlan(state, 'nest', 4, 4).ok).toBe(true);
    expect(planCost(state, 'nest')).toEqual(BUILDING_DEFS.nest.cost);
    addLoot(state, { wood: 10 });
    expect(placePlan(state, 'nest', 5, 4)).toMatchObject({ ok: false, reason: 'no.nestLimit' });
    addKeeper(state, 'tumblemoss');
    expect(placePlan(state, 'nest', 5, 4).ok).toBe(true);
    expect(state.stock.wood).toBe(6);
  });

  it('keeps plans on the grid, off the hearthstone, off each other and off wild nodes', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99 });
    expect(canPlace(state, 'sawmill', GRID.maxX, 0)).toMatchObject({ reason: 'no.bounds' });
    expect(canPlace(state, 'sawmill', GRID.minX - 1, 0)).toMatchObject({ reason: 'no.bounds' });
    expect(canPlace(state, 'sawmill', 0, GRID.maxY)).toMatchObject({ reason: 'no.bounds' });
    expect(canPlace(state, 'sawmill', 0.5, 3)).toMatchObject({ reason: 'no.bounds' });
    expect(canPlace(state, 'sawmill', -1, -1)).toMatchObject({ reason: 'no.hearthstone' });
    expect(canPlace(state, 'sawmill', -4, -2)).toMatchObject({ reason: 'no.hearthstone' });
    expect(canPlace(state, 'sawmill', STORE_SPOT.x, STORE_SPOT.y)).toMatchObject({
      reason: 'no.blocked',
    });
    const node = state.nodes[0]!;
    expect(canPlace(state, 'nest', node.x, node.y)).toMatchObject({ reason: 'no.blocked' });
    expect(placePlan(state, 'sawmill', 4, 4).ok).toBe(true);
    expect(canPlace(state, 'nest', 6, 5)).toMatchObject({ reason: 'no.blocked' });
    expect(canPlace(state, 'nest', 7, 5)).toMatchObject({ ok: true });
    // The far right edge fits exactly.
    expect(canPlace(state, 'sawmill', GRID.maxX - 2, GRID.maxY - 1).ok).toBe(true);
  });

  it('allows a plan outside the warm light and says so', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99 });
    const near = canPlace(state, 'nest', 2, 1);
    const far = canPlace(state, 'nest', GRID.maxX, GRID.maxY);
    expect(near).toEqual({ ok: true, lit: true });
    expect(far).toEqual({ ok: true, lit: false });
  });

  it('limits how many of a kind may stand, by rank', () => {
    const state = home(['tumblemoss'], { wood: 99, fibre: 99 });
    expect(placePlan(state, 'gardenBed', 4, 4).ok).toBe(true);
    expect(placePlan(state, 'gardenBed', 6, 4)).toMatchObject({
      ok: false,
      reason: 'no.rank',
      params: { rank: 2 },
    });
    addLight(state, 60);
    expect(state.rank).toBe(2);
    expect(placePlan(state, 'gardenBed', 6, 4).ok).toBe(true);
    addLight(state, 400);
    expect(placePlan(state, 'gardenBed', 9, 0).ok).toBe(true);
    expect(placePlan(state, 'gardenBed', 4, 6)).toMatchObject({ ok: false, reason: 'no.limit' });
  });

  it('gives back exactly what was paid when a plan is taken back', () => {
    const state = home(['twigjack'], { wood: 20, stone: 10 });
    const nest = placePlan(state, 'nest', 6, 6);
    const mill = placePlan(state, 'sawmill', 4, 4);
    if (!nest.ok || !mill.ok) throw new Error('setup');
    expect(cancelPlan(state, mill.uid)).toEqual({ ok: true });
    expect(state.stock).toMatchObject({ wood: 20, stone: 10 });
    // The first nest was free, so taking it back returns nothing.
    expect(cancelPlan(state, nest.uid)).toEqual({ ok: true });
    expect(state.stock.wood).toBe(20);
    expect(state.buildings).toHaveLength(1);
    expect(cancelPlan(state, 1)).toMatchObject({ ok: false, reason: 'no.alreadyBuilt' });
    expect(cancelPlan(state, 77)).toMatchObject({ ok: false, reason: 'no.unknown' });
    expect(auditBooks(state)).toEqual([]);
  });

  it('suggests a free, lit spot near the hearthstone for every kind', () => {
    const state = home(['twigjack']);
    for (const kind of ['nest', 'sawmill', 'gardenBed', 'trough'] as const) {
      const spot = suggestSpot(state, kind)!;
      expect(canPlace(state, kind, spot.x, spot.y)).toEqual({ ok: true, lit: true });
    }
  });
});

describe('raising buildings', () => {
  it('is raised by the traveller holding E, at the traveller’s rate', () => {
    const state = home(['twigjack'], { wood: 20, stone: 10 });
    const res = placePlan(state, 'sawmill', 4, 4);
    if (!res.ok) throw new Error('setup');
    const need = BUILDING_DEFS.sawmill.effort / HEARTH.travellerBuildRate;
    expect(helpBuild(state, res.uid, need - 1)).toEqual({ ok: true, done: false });
    expect(state.buildings.at(-1)?.built).toBe(false);
    expect(helpBuild(state, res.uid, 1)).toEqual({ ok: true, done: true });
    expect(state.buildings.at(-1)?.built).toBe(true);
    expect(run(state, 1)).toContainEqual({ type: 'built', uid: res.uid, kind: 'sawmill' });
    expect(helpBuild(state, res.uid, 1)).toMatchObject({ ok: false, reason: 'no.alreadyBuilt' });
    expect(helpBuild(state, 99, 1)).toMatchObject({ ok: false, reason: 'no.unknown' });
  });

  it('says how long a site has left: with hands, with a keeper on it, or never', () => {
    const state = home(['twigjack'], { wood: 20, stone: 10 });
    const res = placePlan(state, 'sawmill', 4, 4);
    if (!res.ok) throw new Error('setup');
    const effort = BUILDING_DEFS.sawmill.effort;
    const k = state.keepers[0]!;
    k.fed = true;
    k.rested = true;
    k.activity = 'idle';
    // Nobody at it: it would never finish, unless the traveller holds.
    expect(siteSecondsLeft(state, res.uid, false)).toBe(-1);
    expect(siteSecondsLeft(state, res.uid, true)).toBe(effort / HEARTH.travellerBuildRate);
    // A keeper raising it finishes it alone; hands make it sooner.
    k.activity = 'raise';
    k.site = res.uid;
    expect(siteHelpers(state, res.uid)).toBe(1);
    expect(siteSecondsLeft(state, res.uid, false)).toBe(effort);
    expect(siteSecondsLeft(state, res.uid, true)).toBe(
      Math.ceil(effort / (1 + HEARTH.travellerBuildRate)),
    );
    // A hungry keeper works at half pace, and the time says so.
    k.fed = false;
    expect(siteSecondsLeft(state, res.uid, false)).toBe(effort / HEARTH.uncaredPace);
    helpBuild(state, res.uid, 9999);
    expect(siteSecondsLeft(state, res.uid, true)).toBe(0);
  });

  it('does no work until it is raised', () => {
    const state = home(['twigjack'], { wood: 20, stone: 10, berries: 20 });
    nestAll(state);
    setPin(state, 'twigjack', 'lumber');
    placePlan(state, 'sawmill', 4, 4);
    runTo(state, 0);
    runTo(state, 0.5);
    expect(waitingAll(state).wood).toBe(0);
    // The plan is set down already: the advice is to raise it, not to set it down again.
    expect(ledgerRows(state)[0]?.fix).toEqual({ id: 'fix.raise', params: { building: 'sawmill' } });
  });

  it('adds warmth for every building raised', () => {
    const state = home(['twigjack']);
    const w = warmth(state);
    build(state, 'sawmill');
    expect(warmth(state)).toBe(w + 10);
    expect(warmthProgress(state)).toEqual({ warmth: w + 10, next: 60 });
  });
});

describe('upgrades', () => {
  it('needs the building raised, the rank, and the cost', () => {
    const state = home(['twigjack'], { wood: 40, stone: 40 });
    const plan = placePlan(state, 'sawmill', 4, 4);
    if (!plan.ok) throw new Error('setup');
    expect(upgradeBuilding(state, plan.uid)).toMatchObject({ ok: false, reason: 'no.notBuilt' });
    helpBuild(state, plan.uid, 999);
    const up = BUILDING_DEFS.sawmill.upgrades[0]!;
    expect(upgradeBuilding(state, plan.uid)).toMatchObject({
      ok: false,
      reason: 'no.rank',
      params: { rank: up.rank },
    });
    addLight(state, 200);
    state.stock.wood = 0;
    state.tally.out.wood = state.tally.into.wood;
    expect(upgradeBuilding(state, plan.uid)).toMatchObject({ ok: false, reason: 'no.cost' });
    addLoot(state, { wood: 40 });
    const stone = state.stock.stone;
    expect(upgradeBuilding(state, plan.uid)).toEqual({ ok: true });
    expect(state.stock.wood).toBe(40 - up.cost.wood!);
    expect(state.stock.stone).toBe(stone - up.cost.stone!);
    expect(upgradeBuilding(state, plan.uid)).toMatchObject({ ok: false, reason: 'no.busy' });
    const mill = state.buildings.at(-1)!;
    expect(effortOf(mill)).toBe(up.effort);
    helpBuild(state, plan.uid, 999);
    expect(mill.level).toBe(2);
    expect(run(state, 1)).toContainEqual({
      type: 'upgraded',
      uid: plan.uid,
      kind: 'sawmill',
      level: 2,
    });
    expect(upgradeBuilding(state, plan.uid)).toMatchObject({ ok: false, reason: 'no.maxLevel' });
    expect(upgradeBuilding(state, 99)).toMatchObject({ ok: false, reason: 'no.unknown' });
    expect(auditBooks(state)).toEqual([]);
  });

  it('keeps a building working while it is built up, then makes it work faster', () => {
    const wood = (level: 1 | 2) => {
      const state = home(['twigjack'], { berries: 40, wood: 40, stone: 40 });
      nestAll(state);
      const mill = build(state, 'sawmill');
      setPin(state, 'twigjack', 'lumber');
      if (level === 2) {
        state.rank = 5;
        upgradeBuilding(state, mill.uid);
        helpBuild(state, mill.uid, 999);
      }
      runTo(state, 0);
      clear(state, 'wood');
      runTo(state, 0.3);
      return waitingAll(state).wood;
    };
    const one = wood(1);
    const two = wood(2);
    expect(one).toBe(Math.floor((JOB_DEFS.lumber.outputs[0]!.perDay * 0.3) / HEARTH.duskAt));
    expect(two).toBe(one * BUILDING_DEFS.sawmill.levelMult[1]!);
  });

  it('makes the store hold more, and a bigger site hold more', () => {
    const state = home(['twigjack'], { wood: 60, stone: 60 });
    expect(storeCapacity(state)).toBe(STORE_CAP);
    state.rank = 5;
    expect(upgradeBuilding(state, 1)).toEqual({ ok: true });
    helpBuild(state, 1, 999);
    expect(storeCapacity(state)).toBe(STORE_CAP * 2);
    const mill = build(state, 'sawmill');
    const cap = siteCap(mill);
    upgradeBuilding(state, mill.uid);
    helpBuild(state, mill.uid, 999);
    expect(siteCap(mill)).toBe(cap * BUILDING_DEFS.sawmill.levelMult[1]!);
  });
});

describe('worksites, hauling and the store', () => {
  it('leaves goods at the site until someone hauls them in', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    runTo(state, 0.3);
    expect(mill.waiting.wood).toBeGreaterThan(0);
    expect(state.stock.wood).toBe(0);
    expect(stockChips(state).find((c) => c.res === 'wood')).toMatchObject({
      n: 0,
      waiting: mill.waiting.wood,
    });
    expect(stockChips(state).find((c) => c.res === 'ore')).toBeUndefined();
    const carried = haulByHand(state, mill.uid);
    expect(carried.ok).toBe(true);
    expect(mill.waiting.wood).toBe(0);
    expect(state.stock.wood).toBeGreaterThan(0);
    expect(run(state, 1)).toContainEqual({
      type: 'hauled',
      by: 'traveller',
      goods: { wood: state.stock.wood },
    });
    expect(haulByHand(state, mill.uid)).toMatchObject({ ok: false, reason: 'no.nothingToHaul' });
    expect(haulByHand(state, 99)).toMatchObject({ ok: false, reason: 'no.unknown' });
  });

  it('carries at most a handful at a time by hand', () => {
    const state = home([], {});
    const mill = build(state, 'sawmill');
    mill.waiting.wood = 20;
    state.tally.made.wood = 20;
    const first = haulByHand(state, mill.uid);
    expect(first).toEqual({ ok: true, goods: { wood: HEARTH.handCarry } });
    expect(mill.waiting.wood).toBe(20 - HEARTH.handCarry);
    expect(auditBooks(state)).toEqual([]);
  });

  it('stops keepers hauling when the store is full, and says the store is full', () => {
    // The store is full of stone too, so there is no loose stone worth fetching either.
    const state = home(['twigjack'], { berries: 40, wood: STORE_CAP, stone: STORE_CAP });
    nestAll(state);
    const mill = build(state, 'sawmill');
    days(state, 4);
    expect(state.stock.wood).toBe(STORE_CAP);
    expect(mill.waiting.wood).toBe(siteCap(mill));
    runTo(state, 0.3);
    const row = ledgerRows(state)[0]!;
    expect(row.doing.id).toBe('doing.idle');
    expect(row.fix?.id).toBe('fix.storeFull');
    expect(stockChips(state).find((c) => c.res === 'wood')).toEqual({
      res: 'wood',
      n: STORE_CAP,
      cap: STORE_CAP,
      waiting: siteCap(mill),
    });
  });

  it('grows a garden twice as fast when Pailican waters it', () => {
    const grow = (water: boolean) => {
      const state = home(water ? ['tumblemoss', 'pailican'] : ['tumblemoss'], { berries: 40 });
      nestAll(state);
      build(state, 'gardenBed');
      setPin(state, 'tumblemoss', 'planting');
      if (water) setPin(state, 'pailican', 'watering');
      runTo(state, 0);
      clear(state, 'berries');
      addLoot(state, { berries: 40 });
      runTo(state, 0.4);
      return waitingAll(state).berries;
    };
    const dry = grow(false);
    expect(dry).toBeGreaterThan(0);
    expect(Math.abs(grow(true) - dry * 2)).toBeLessThanOrEqual(1);
  });

  it('brews tonics from spare berries only, never the supper reserve', () => {
    const state = home(['pailican'], { berries: HEARTH.brewReserve + 2 });
    nestAll(state);
    const still = build(state, 'still');
    setPin(state, 'pailican', 'brewing');
    runTo(state, 0);
    // Not enough above the reserve for one tonic.
    runTo(state, 0.3);
    expect(still.waiting.tonics).toBe(0);
    expect(ledgerRows(state)[0]?.state.id).toBe('state.needsBerries');
    addLoot(state, { berries: 30 });
    runTo(state, 0.59);
    expect(still.waiting.tonics).toBeGreaterThan(0);
    expect(state.stock.berries).toBeGreaterThanOrEqual(HEARTH.brewReserve - 1);
    expect(auditBooks(state)).toEqual([]);
  });

  it('stops brewing once there are tonics enough', () => {
    const state = home(['pailican'], { berries: 80, tonics: HEARTH.tonicTarget });
    nestAll(state);
    build(state, 'still');
    days(state, 2);
    expect(state.stock.tonics + waitingAll(state).tonics).toBe(HEARTH.tonicTarget);
  });

  it('quarries stone and ore, and smelts ore to ingots two for one', () => {
    const state = home(['grubble', 'kilnback', 'twigjack'], { berries: 80 });
    nestAll(state);
    build(state, 'quarry');
    build(state, 'forge');
    days(state, 3);
    const t = state.tally;
    expect(t.made.stone).toBeGreaterThan(10);
    expect(t.made.ore).toBeGreaterThan(5);
    expect(t.made.ingots).toBeGreaterThan(0);
    // Ore out of the store is exactly two per ingot made or in the fire.
    const forge = state.buildings.find((b) => b.kind === 'forge')!;
    const paid = BUILDING_DEFS.forge.cost.ore ?? 0;
    expect(t.out.ore - paid).toBe(2 * (t.made.ingots + (forge.batch ? 1 : 0)));
    expect(auditBooks(state)).toEqual([]);
  });

  it('has Tumblemoss gather reeds first when fibre is short, then berries', () => {
    const state = home(['tumblemoss'], { berries: 40 });
    nestAll(state);
    runTo(state, 0);
    runTo(state, 0.59);
    expect(state.stock.fibre).toBeGreaterThan(0);
    const k = keeperOf(state, 'tumblemoss')!;
    expect(k.job).toBe('gathering');
    days(state, 3);
    expect(state.stock.fibre).toBeGreaterThanOrEqual(HEARTH.fibreTarget);
    expect(auditBooks(state)).toEqual([]);
  });
});

describe('the build list', () => {
  it('lists unlocked plans with cost, what the store has, and whether it can be afforded', () => {
    const state = home(['twigjack'], { wood: 10, stone: 9 });
    const rows = availablePlans(state);
    expect(rows.map((r) => r.kind)).toEqual(['nest', 'sawmill', 'storeShelf']);
    expect(rows[0]).toMatchObject({ cost: {}, affordable: true, locked: null, w: 1, h: 1 });
    expect(rows[1]).toMatchObject({
      cost: BUILDING_DEFS.sawmill.cost,
      have: { wood: 10, stone: 9 },
      affordable: false,
      locked: null,
      upgradeOf: -1,
      level: 1,
    });
  });

  it('drops a plan once its limit is reached and offers the upgrade instead', () => {
    const state = home(['twigjack'], { wood: 40, stone: 40 });
    const mill = build(state, 'sawmill');
    nestAll(state);
    const rows = availablePlans(state);
    expect(rows.find((r) => r.kind === 'sawmill' && r.upgradeOf < 0)).toBeUndefined();
    expect(rows.find((r) => r.kind === 'nest')).toBeUndefined();
    const up = rows.find((r) => r.upgradeOf === mill.uid)!;
    expect(up).toMatchObject({ level: 2, locked: { id: 'no.rank', params: { rank: 3 } } });
    const store = rows.find((r) => r.kind === 'storeShelf')!;
    expect(store.upgradeOf).toBe(1);
  });

  it('unlocks the trough by rank, and shows a rank-locked second bed', () => {
    const state = home(['tumblemoss']);
    build(state, 'gardenBed');
    const bed = availablePlans(state).find((r) => r.kind === 'gardenBed' && r.upgradeOf < 0)!;
    expect(bed.locked).toEqual({ id: 'no.rank', params: { rank: 2 } });
    expect(state.plans).not.toContain('trough');
    addLight(state, 150);
    expect(state.plans).toContain('trough');
  });

  it('keeps a list of what is new until it is marked seen', () => {
    const state = home(['twigjack']);
    expect(whatsNew(state).map((n) => n.id)).toEqual(['new.plan', 'new.plan', 'new.slot']);
    markSeen(state);
    expect(whatsNew(state)).toEqual([]);
    addLight(state, 45);
    expect(whatsNew(state)).toEqual([
      { id: 'new.rank', params: { rank: 2 } },
      { id: 'new.slot', params: { slots: 2 } },
    ]);
  });
});

describe('the warm light', () => {
  it('widens with rank and with kindling', () => {
    const state = home(['kilnback']);
    const base = warmRadius(state);
    expect(base).toBe(HEARTH.warmBase);
    addLight(state, 150);
    expect(warmRadius(state)).toBe(HEARTH.warmBase + HEARTH.warmPerRank * (state.rank - 1));
    const ranked = warmRadius(state);
    state.kindle = 1;
    expect(warmRadius(state)).toBe(ranked + HEARTH.warmKindle);
  });

  it('knows which buildings stand outside it', () => {
    const state = home(['twigjack']);
    const near = build(state, 'sawmill');
    const far = build(state, 'nest', { x: GRID.maxX, y: GRID.maxY });
    expect(inHearthLight(state, near)).toBe(true);
    expect(inHearthLight(state, far)).toBe(false);
    expect(buildingsOutsideLight(state).map((b) => b.uid)).toEqual([far.uid]);
    expect(buildingCentre(far)).toEqual({
      x: (GRID.maxX + 0.5) * GRID.cell,
      y: (GRID.maxY + 0.5) * GRID.cell,
    });
  });
});
