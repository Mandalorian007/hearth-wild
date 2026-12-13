import { describe, expect, it } from 'vitest';
import { addKeeper, canPlace, createHearth, helpBuild, placePlan } from '../../rules/hearth';
import {
  berriesWanted,
  type GuideView,
  nextGoal,
  packLight,
  sameGoal,
  workPlanLacking,
  workUnderWay,
} from './guide';

const view = (over: Partial<GuideView> = {}): GuideView => ({
  placing: null,
  atHearthstone: false,
  ledgerSeen: true,
  roadAhead: true,
  ...over,
});

describe('the first berries', () => {
  it('asks for two handfuls, never more than the pack holds', () => {
    expect(berriesWanted(4, 2)).toBe(4);
    expect(berriesWanted(3, 2)).toBe(3);
    expect(berriesWanted(8, 2)).toBe(4);
  });
});

describe('what to do next', () => {
  it('asks for berries when the pack is empty and the store has none', () => {
    expect(nextGoal(createHearth(1), view()).step).toBe('pickForPack');
  });

  it('points to the road when the pack is ready and nobody is home yet', () => {
    const state = createHearth(1);
    state.pack.berries = 4;
    expect(nextGoal(state, view())).toEqual({ step: 'takeRoad', working: false });
  });

  it('asks for more berries while the pack is light, and never once it holds a few', () => {
    const state = createHearth(1);
    state.pack.berries = 2;
    expect(packLight(state)).toBe(true);
    expect(nextGoal(state, view()).step).toBe('pickForPack');
    state.stock.berries = 5;
    expect(nextGoal(state, view()).step).toBe('fillPack');
    state.pack.berries = 3;
    expect(packLight(state)).toBe(false);
  });

  it('says to stay when there is no road left', () => {
    const state = createHearth(1);
    state.pack.berries = 4;
    expect(nextGoal(state, view({ roadAhead: false })).step).toBe('stay');
  });

  it('walks a new keeper to a nest: open plans, place, raise', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    const open = nextGoal(state, view());
    expect(open).toEqual({ step: 'openPlans', keeper: 'twigjack' });

    expect(nextGoal(state, view({ placing: 'nest' }))).toEqual({
      step: 'placePlan',
      building: 'nest',
    });

    let uid = -1;
    for (let x = 3; x < 8 && uid < 0; x++) {
      if (!canPlace(state, 'nest', x, 3).ok) continue;
      const r = placePlan(state, 'nest', x, 3);
      if (r.ok) uid = state.buildings[state.buildings.length - 1]?.uid ?? -1;
    }
    expect(uid).toBeGreaterThanOrEqual(0);
    const raise = nextGoal(state, view());
    expect(raise.step).toBe('raisePlan');

    for (let i = 0; i < 2000 && !state.buildings.find((b) => b.uid === uid)?.built; i++) {
      helpBuild(state, uid, 0.1);
    }
    expect(state.buildings.find((b) => b.uid === uid)?.built).toBe(true);
    const after = nextGoal(state, view());
    expect(['openPlans', 'placePlan', 'raisePlan']).not.toContain(after.step);
  });

  it('always has something to do once a keeper is home', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    state.pack.berries = 4;
    const steps = new Set<string>();
    for (const roadAhead of [true, false]) {
      for (const atHearthstone of [true, false]) {
        steps.add(nextGoal(state, view({ roadAhead, atHearthstone })).step);
      }
    }
    expect(steps.has('stay')).toBe(false);
  });

  it('asks for the work building a keeper lacks, or the goods it wants', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    const lacking = workPlanLacking(state);
    if (lacking) {
      expect(state.buildings.some((b) => b.kind === lacking.building)).toBe(false);
      if (lacking.short) expect(lacking.short.short).toBeGreaterThan(0);
    }
    expect(workPlanLacking(createHearth(1))).toBeNull();
    expect(workUnderWay(createHearth(1))).toBe(false);
  });
});

describe('sameGoal', () => {
  it('compares the step and its details', () => {
    expect(sameGoal(null, { step: 'stay' })).toBe(false);
    expect(sameGoal({ step: 'stay' }, { step: 'stay' })).toBe(true);
    expect(
      sameGoal(
        { step: 'pickBerries', have: 1, need: 4 },
        { step: 'pickBerries', have: 2, need: 4 },
      ),
    ).toBe(false);
  });
});
