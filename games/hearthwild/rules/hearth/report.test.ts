import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { GRID, HEARTH } from '../../content/hearth';
import { hearthLine } from '../../content/lines/hearth';
import { addKeeper, addLight, addLoot, placePlan, queueUpgrade, setPin } from './actions';
import { buildingCentre, DAY, keeperOf } from './core';
import { restUntilMorning, simulateAway } from './report';
import { keeperTargetPos, suggestSpot } from './selectors';
import { drainEvents, stepHearth } from './sim';
import { auditBooks, auditReport, build, home, nestAll, runTo } from './testkit';
import type { HearthEvent, HearthState, HomecomingReport } from './types';

const ids = (r: HomecomingReport) => r.lines.map((l) => l.id);
const line = (r: HomecomingReport, id: string) => r.lines.find((l) => l.id === id);

/** Set a plan down on the nearest free spot. */
function plan(state: HearthState, kind: 'sawmill'): void {
  const spot = suggestSpot(state, kind)!;
  expect(placePlan(state, kind, spot.x, spot.y).ok).toBe(true);
}

/** Run a report and check it says only true things. */
function away(state: HearthState, days = 2, keepPending = false): HomecomingReport {
  // Events from setting the scene belong to the time before the traveller left.
  if (!keepPending) drainEvents(state);
  const before = { ...state.stock };
  const report = simulateAway(state, days);
  expect(auditReport(report, before, state)).toEqual([]);
  expect(auditBooks(state)).toEqual([]);
  return report;
}

describe('simulateAway', () => {
  it('brings the traveller home mid-morning, that many dawns later', () => {
    const state = home(['twigjack'], { berries: 20 });
    expect(state.day).toBe(1);
    const report = away(state, 2);
    expect(report).toMatchObject({ kind: 'away', days: 2, fromDay: 1, toDay: 3 });
    expect(state.time).toBe(DAY * HEARTH.arriveAt);
    expect(state.acc).toBe(0);
    expect(state.events).toEqual([]);
    const fell = away(state, 1);
    expect(fell).toMatchObject({ days: 1, fromDay: 3, toDay: 4 });
    expect(state.time).toBe(DAY * HEARTH.arriveAt);
  });

  it('treats less than a day as one day', () => {
    const state = home([]);
    expect(simulateAway(state, 0).toDay).toBe(2);
    expect(simulateAway(state, 2.9).toDay).toBe(4);
  });

  it('says nobody lives here yet at an empty hearth', () => {
    const state = home([]);
    const report = away(state);
    expect(ids(report)).toEqual(['home.away.quiet', 'home.nobody']);
    expect(report.delta.wood).toBe(0);
  });

  it('reports the store’s gain exactly, and what supper used', () => {
    const state = home(['twigjack'], { berries: 20 });
    nestAll(state);
    build(state, 'sawmill');
    const wood = state.stock.wood;
    const report = away(state);
    expect(report.lines[0]).toMatchObject({
      id: 'home.away.gained',
      tone: 'good',
      params: { days: 2, wood: state.stock.wood - wood },
    });
    expect(state.stock.wood - wood).toBeGreaterThan(10);
    expect(line(report, 'home.used')?.params).toEqual({ berries: 2 });
    expect(ids(report)).toContain('home.allWell');
    expect(hearthLine(report.lines[0]!.id, report.lines[0]!.params)).toBe(
      `Two days away. The store gained ${state.stock.wood - wood} wood.`,
    );
  });

  it('says who went hungry, how long, and what it dims', () => {
    const state = home(['twigjack']);
    nestAll(state);
    const report = away(state);
    expect(line(report, 'home.hungry')).toEqual({
      id: 'home.hungry',
      tone: 'care',
      params: { keeper: 'twigjack', blessing: 'galeStep', nights: 2 },
    });
    expect(ids(report)).not.toContain('home.allWell');
    // Tumblemoss alone finds its own supper by the second night: said, but not as a worry.
    const late = home(['tumblemoss']);
    nestAll(late);
    setPin(late, 'tumblemoss', 'planting');
    late.nodes[0]!.amount = 0;
    const first = away(late, 1);
    expect(line(first, 'home.hungry')?.params.nights).toBe(1);
    setPin(late, 'tumblemoss', null);
    const second = away(late, 1);
    expect(keeperOf(late, 'tumblemoss')?.fed).toBe(true);
    expect(ids(second)).not.toContain('home.hungry');
    expect(ids(second)).not.toContain('home.hungryFed');
    // Hungry one night and fed the next, within one absence.
    const both = home(['tumblemoss']);
    nestAll(both);
    // The bushes are picked bare; they grow back in time for the second supper.
    for (const n of both.nodes) if (n.res === 'berries') n.amount = 0;
    const third = away(both, 2);
    expect(line(third, 'home.hungryFed')).toMatchObject({
      tone: 'neutral',
      params: { keeper: 'tumblemoss', nights: 1 },
    });
    expect(line(third, 'home.hungry')).toBeUndefined();
  });

  it('says who has no nest', () => {
    const state = home(['twigjack'], { berries: 20 });
    const report = away(state);
    expect(line(report, 'home.tired')).toMatchObject({
      tone: 'care',
      params: { keeper: 'twigjack', blessing: 'galeStep' },
    });
    // Once it has one, the line goes.
    build(state, 'nest');
    expect(ids(away(state))).not.toContain('home.tired');
  });

  it('names the building a keeper is missing', () => {
    const state = home(['twigjack', 'pailican'], { berries: 40, ...BUILDING_DEFS.still.cost });
    nestAll(state);
    build(state, 'sawmill');
    const report = away(state);
    expect(line(report, 'home.idle.noBuilding')).toMatchObject({
      tone: 'care',
      params: { keeper: 'pailican', building: 'still' },
    });
    // The garden bed is not a plan the traveller has, so nobody is told to set it down.
    expect(report.lines.filter((l) => l.params.building === 'gardenBed')).toEqual([]);
    // With both plans in hand, Pailican is still pointed at its own building.
    const both = home(['tumblemoss', 'pailican'], { berries: 40, ...BUILDING_DEFS.still.cost });
    nestAll(both);
    expect(line(away(both), 'home.idle.noBuilding')?.params).toEqual({
      keeper: 'pailican',
      building: 'still',
    });
  });

  it('says what a missing building’s plan still lacks when the store cannot pay for it', () => {
    const state = home(['pailican'], { berries: 40, wood: 4 });
    nestAll(state);
    const report = away(state);
    expect(line(report, 'home.idle.noBuilding')).toBeUndefined();
    const short = line(report, 'home.idle.noBuilding.short')!;
    const cost = BUILDING_DEFS.still.cost;
    expect(short).toMatchObject({
      tone: 'care',
      params: {
        keeper: 'pailican',
        building: 'still',
        wood: cost.wood! - 4,
        stone: cost.stone!,
        fibre: cost.fibre!,
      },
    });
    expect(hearthLine(short.id, short.params)).toBe(
      `Pailican had little to do. Its still plan needs ${cost.wood! - 4} wood, ${cost.stone} stone and ${cost.fibre} fibre more in the store.`,
    );
    // With the goods in the store, the advice is to set the plan down.
    addLoot(state, cost);
    const next = away(state);
    expect(line(next, 'home.idle.noBuilding.short')).toBeUndefined();
    expect(line(next, 'home.idle.noBuilding')?.params).toEqual({
      keeper: 'pailican',
      building: 'still',
    });
  });

  it('does not say "set down the plan" for a plan that is set down and waiting', () => {
    const state = home(['twigjack'], { berries: 40, ...BUILDING_DEFS.sawmill.cost });
    nestAll(state);
    setPin(state, 'twigjack', 'lumber');
    plan(state, 'sawmill');
    const report = away(state);
    expect(ids(report)).toContain('home.unbuilt');
    expect(ids(report)).not.toContain('home.idle.noBuilding');
    expect(ids(report)).not.toContain('home.idle.noBuilding.short');
  });

  it("says what Twigjack's sawmill plan lacks: no keeper fetches it", () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const report = away(state);
    const cost = BUILDING_DEFS.sawmill.cost;
    expect(state.stock.wood + state.stock.stone).toBe(0);
    expect(report.events.some((e) => e.type === 'hauled')).toBe(false);
    expect(line(report, 'home.idle.noBuilding.short')?.params).toMatchObject({
      keeper: 'twigjack',
      building: 'sawmill',
      wood: cost.wood,
    });
    expect(ids(report)).not.toContain('home.idle.nothing');
  });

  it('counts what was made in the store, with nothing left at a building to carry', () => {
    const state = home(['twigjack'], { berries: 20 });
    nestAll(state);
    build(state, 'sawmill');
    const report = away(state);
    expect(state.stock.wood).toBeGreaterThan(0);
    expect(report.delta.wood).toBe(state.stock.wood);
    expect(state.tally.made.wood).toBe(state.stock.wood);
    expect(ids(report)).not.toContain('home.waiting');
    expect(ids(report)).not.toContain('home.idle.siteFull');
  });

  it('says the store is full when a keeper could make nothing more', () => {
    const state = home(['grubble'], { berries: 80, stone: STORE_CAP, ore: STORE_CAP });
    nestAll(state);
    build(state, 'quarry');
    const report = away(state);
    expect(state.stock.stone).toBe(STORE_CAP);
    expect(state.stock.ore).toBe(STORE_CAP);
    expect(line(report, 'home.idle.storeFull')).toMatchObject({
      tone: 'care',
      params: { keeper: 'grubble' },
    });
  });

  it('says nothing is wrong when Twigjack rests beside a full woodpile', () => {
    const state = home(['twigjack'], { berries: 80, wood: HEARTH.woodTarget });
    nestAll(state);
    build(state, 'sawmill');
    const report = away(state);
    expect(state.stock.wood).toBe(HEARTH.woodTarget);
    expect(ids(report).filter((id) => id.startsWith('home.idle'))).toEqual([]);
    expect(keeperOf(state, 'twigjack')!.skill).toBeGreaterThan(0);
  });

  it('says a smelter ran out of ore, and a brewer of berries', () => {
    const state = home(['kilnback', 'pailican'], { berries: 9 });
    nestAll(state);
    build(state, 'forge');
    build(state, 'still');
    setPin(state, 'kilnback', 'smelting');
    setPin(state, 'pailican', 'brewing');
    const report = away(state, 1);
    expect(line(report, 'home.lacks.ore')?.params).toEqual({ keeper: 'kilnback' });
    expect(line(report, 'home.lacks.berries')?.params).toEqual({ keeper: 'pailican' });
  });

  it('reports plans raised, gear finished, tiers, ranks and slots in the order they happened', () => {
    const state = home(['twigjack'], { berries: 20, wood: 30, stone: 10, fibre: 4 });
    nestAll(state);
    plan(state, 'sawmill');
    drainEvents(state);
    addLight(state, 45);
    const first = away(state, 2, true);
    expect(ids(first)).toEqual(expect.arrayContaining(['home.rank', 'home.slot', 'home.built']));
    expect(line(first, 'home.built')?.params).toEqual({ building: 'sawmill' });
    expect(line(first, 'home.rank')?.params).toEqual({ rank: 2 });
    queueUpgrade(state, 'staff');
    const second = away(state);
    expect(line(second, 'home.gear.staff1')).toMatchObject({
      tone: 'good',
      params: { keeper: 'twigjack', gear: 'staff', level: 1 },
    });
    const third = away(state);
    expect(line(third, 'home.tier2')?.params).toMatchObject({
      keeper: 'twigjack',
      blessing: 'galeStep',
      tier: 2,
    });
  });

  it('says a plan is still unfinished when nobody was free to raise it', () => {
    const state = home(['twigjack'], { berries: 20, wood: 30, stone: 10 });
    nestAll(state);
    setPin(state, 'twigjack', 'lumber');
    plan(state, 'sawmill');
    const report = away(state);
    expect(line(report, 'home.unbuilt')).toMatchObject({
      tone: 'care',
      params: { building: 'sawmill' },
    });
  });

  it('tells what the Hollow snuffed, to the unit', () => {
    const state = home(['twigjack'], { berries: 60 });
    nestAll(state);
    build(state, 'sawmill', { x: GRID.maxX - 2, y: GRID.maxY - 1 });
    setPin(state, 'twigjack', 'lumber');
    let told = 0;
    for (let i = 0; i < 6; i++) {
      const report = away(state);
      const snuffed = line(report, 'home.hollow.snuffed');
      if (!snuffed) continue;
      told++;
      expect(snuffed.tone).toBe('care');
      expect(snuffed.params.building).toBe('sawmill');
      expect(snuffed.params.wood).toBeGreaterThan(0);
    }
    expect(told).toBeGreaterThan(2);
    expect(state.tally.snuffed.wood).toBeGreaterThan(0);
  });

  it('gives the same report for the same hearth', () => {
    const a = home(['twigjack', 'tumblemoss'], { berries: 20 }, 5);
    const b = home(['twigjack', 'tumblemoss'], { berries: 20 }, 5);
    expect(simulateAway(a, 2)).toEqual(simulateAway(b, 2));
    expect(a).toEqual(b);
  });

  it('matches stepping the hearth by hand for the same time', () => {
    const a = home(['twigjack', 'tumblemoss'], { berries: 20 }, 5);
    const b = JSON.parse(JSON.stringify(a)) as HearthState;
    const report = simulateAway(a, 2);
    const events: HearthEvent[] = [];
    let guard = 0;
    while ((b.day !== a.day || b.time !== a.time) && guard++ < 10000) {
      stepHearth(b, 0.25, events);
    }
    expect(b).toEqual(a);
    expect(events).toEqual(report.events);
  });

  it('adds a new keeper after the report, ready to work that morning', () => {
    const state = home(['twigjack'], { berries: 20 });
    away(state);
    expect(addKeeper(state, 'tumblemoss')).toEqual({ ok: true });
    expect(addKeeper(state, 'tumblemoss')).toMatchObject({ ok: false, reason: 'no.alreadyHome' });
    stepHearth(state, 2);
    expect(keeperOf(state, 'tumblemoss')).toMatchObject({ activity: 'work', fed: true });
  });
});

describe('restUntilMorning', () => {
  it('ends at the next dawn with a report for the night', () => {
    const state = home(['twigjack'], { berries: 20 });
    nestAll(state);
    build(state, 'sawmill');
    const before = { ...state.stock };
    const report = restUntilMorning(state);
    expect(report).toMatchObject({ kind: 'rest', days: 0, fromDay: 1, toDay: 2 });
    expect(state.time).toBe(0);
    expect(auditReport(report, before, state)).toEqual([]);
    expect(report.lines[0]?.id).toMatch(/^home\.rest\./);
    expect(report.events).toContainEqual({ type: 'dawn', day: 2 });
  });

  it('from dawn, rests a whole day', () => {
    const state = home([]);
    restUntilMorning(state);
    restUntilMorning(state);
    expect(state.day).toBe(3);
    expect(state.time).toBe(0);
  });
});

describe('the auditors used by the story tests', () => {
  function truthful() {
    const state = home(['twigjack'], { berries: 1 });
    build(state, 'sawmill');
    const before = { ...state.stock };
    const report = simulateAway(state, 2);
    expect(auditReport(report, before, state)).toEqual([]);
    return { state, before, report };
  }

  it('catch a wrong number in the headline', () => {
    const { state, before, report } = truthful();
    report.lines[0]!.params.wood = Number(report.lines[0]!.params.wood ?? 0) + 1;
    expect(auditReport(report, before, state)).toContain('headline wood is wrong');
  });

  it('catch a wrong delta', () => {
    const { state, before, report } = truthful();
    report.delta.stone += 1;
    expect(auditReport(report, before, state).join()).toContain('delta.stone is wrong');
  });

  it('catch a hungry keeper left unsaid, and a fed one called hungry', () => {
    const { state, before, report } = truthful();
    const hungry = report.lines.findIndex((l) => l.id === 'home.hungry');
    expect(hungry).toBeGreaterThan(0);
    const [removed] = report.lines.splice(hungry, 1);
    expect(auditReport(report, before, state)).toContain(
      'twigjack is hungry and the report does not say so',
    );
    report.lines.push(removed!);
    keeperOf(state, 'twigjack')!.fed = true;
    expect(auditReport(report, before, state)).toContain(
      'twigjack is said to be hungry but is fed',
    );
  });

  it('catch an invented line', () => {
    const { state, before, report } = truthful();
    report.lines.push({ id: 'home.built', tone: 'good', params: { building: 'forge' } });
    expect(auditReport(report, before, state)).toContain('built lines do not match events');
    report.lines.pop();
    report.lines.push({ id: 'home.allWell', tone: 'good', params: {} });
    expect(auditReport(report, before, state)).toContain('all is not well');
  });

  it('catch a line that would not render', () => {
    const { state, before, report } = truthful();
    report.lines.find((l) => l.id === 'home.tired')!.params = {};
    expect(auditReport(report, before, state).join()).toContain('line does not render');
  });

  it('catch books that do not balance', () => {
    const { state } = truthful();
    expect(auditBooks(state)).toEqual([]);
    state.stock.wood += 1;
    expect(auditBooks(state)).toContain('wood store books off');
    state.stock.wood -= 1;
    state.tally.made.wood = state.tally.into.wood + 1;
    expect(auditBooks(state).join()).toContain('wood');
    state.tally.made.wood = 0;
    state.stock.berries = -1;
    expect(auditBooks(state)).toContain('berries stock is -1');
  });
});

describe('where keepers stand', () => {
  it('points a worker at its worksite, a sleeper at its nest, supper at the hearthstone', () => {
    const state = home(['twigjack'], { berries: 20 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0.1);
    const k = keeperOf(state, 'twigjack')!;
    expect(k.target).toEqual({ place: 'worksite', uid: mill.uid });
    expect(keeperTargetPos(state, 'twigjack')).toEqual(buildingCentre(mill));
    runTo(state, 0.65);
    expect(k.target.place).toBe('hearth');
    expect(keeperTargetPos(state, 'twigjack')).toEqual({ x: 0, y: 0 });
    runTo(state, 0.8);
    const nest = state.buildings.find((b) => b.kind === 'nest')!;
    expect(k.target).toEqual({ place: 'nest', uid: nest.uid });
    expect(keeperTargetPos(state, 'kilnback')).toEqual({ x: 0, y: 0 });
  });

  it('points a gatherer at a wild node', () => {
    const state = home(['tumblemoss'], { berries: 20 });
    nestAll(state);
    runTo(state, 0.1);
    const k = keeperOf(state, 'tumblemoss')!;
    expect(k.target.place).toBe('wild');
    const node = state.nodes.find((n) => n.id === k.target.uid)!;
    expect(keeperTargetPos(state, 'tumblemoss')).toEqual({
      x: (node.x + 0.5) * GRID.cell,
      y: (node.y + 0.5) * GRID.cell,
    });
  });
});
