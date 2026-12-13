import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import {
  addKeeper,
  availablePlans,
  canPlace,
  chooseTask,
  createHearth,
  helpBuild,
  ledgerRows,
  phaseOf,
  placePlan,
  queueUpgrade,
  setPin,
  supperNeed,
} from '../../rules/hearth';
import { build, clear, home, nestAll, run } from '../../rules/hearth/testkit';
import { RESOURCES } from '../../rules/types';
import {
  berriesWanted,
  type GuideView,
  hearthWhole,
  nextGoal,
  packLight,
  planWaiting,
  roadWith,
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
  it('asks for berries when the store has none for the road', () => {
    expect(nextGoal(createHearth(1), view()).step).toBe('pickForRoad');
  });

  it('points to the road when there is food for the road and nobody is home yet', () => {
    const state = createHearth(1);
    state.stock.berries = 4;
    // The first staff is a step of the opening (D-049.5): it is behind any hearth that is left.
    state.gear.staff = 1;
    expect(nextGoal(state, view())).toEqual({
      step: 'takeRoad',
      working: false,
      building: null,
      res: null,
      short: 0,
    });
  });

  it('asks for more berries while the sign would pack few, and never once it would pack a few', () => {
    const state = createHearth(1);
    state.stock.berries = 2;
    expect(packLight(state)).toBe(true);
    expect(nextGoal(state, view()).step).toBe('pickForRoad');
    state.stock.berries = 3;
    expect(packLight(state)).toBe(false);
    expect(nextGoal(state, view()).step).not.toBe('pickForRoad');
    // Nothing is carried at home (D-055): the pack itself is never what is asked about.
    expect(state.pack.berries).toBe(0);
  });

  it('leaves the keepers their supper when it counts what the sign would pack', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    state.stock.berries = supperNeed(state) + 1;
    expect(packLight(state)).toBe(true);
    state.stock.berries = supperNeed(state) + 3;
    expect(packLight(state)).toBe(false);
  });

  it('says to stay when there is no road left', () => {
    const state = createHearth(1);
    state.stock.berries = 4;
    state.gear.staff = 1;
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
    state.stock.berries = 4;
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

describe('never at a loose end (hearth-truth)', () => {
  const settled = (stock: Parameters<typeof home>[1]) => {
    const state = home(['twigjack'], stock);
    nestAll(state);
    state.loadout[0] = 'galeStep';
    return state;
  };

  it('asks for the work building while the store can pay for it', () => {
    const state = settled({ berries: 40, wood: 60, stone: 60, fibre: 60 });
    expect(nextGoal(state, view())).toEqual({
      step: 'buildWork',
      building: 'sawmill',
      keeper: 'twigjack',
    });
  });

  it('asks for gear once its bench stands, then for a hand while it is made', () => {
    // The cloak is the piece with a bench of its own (the first staff is bound at the store).
    const state = home(['twigjack', 'tumblemoss'], { berries: 40, wood: 60, stone: 60, fibre: 60 });
    nestAll(state);
    state.loadout[0] = 'galeStep';
    state.loadout[1] = 'rootSnare';
    state.gear.staff = 1;
    build(state, 'sawmill');
    const bed = build(state, 'gardenBed');
    run(state, 2);
    expect(nextGoal(state, view())).toMatchObject({ step: 'makeGear', gear: 'cloak', level: 1 });
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    run(state, 2);
    expect(nextGoal(state, view())).toEqual({
      step: 'helpGear',
      gear: 'cloak',
      level: 1,
      uid: bed.uid,
    });
  });

  it('asks for hands on a plan only when no keeper will raise it', () => {
    const state = settled({ berries: 40, wood: 60, stone: 60, fibre: 60 });
    state.gear.staff = 1;
    const r = placePlan(state, 'sawmill', 4, -4);
    if (!r.ok) throw new Error('setup');
    // Twigjack raises it by day: hands are only offered ("lend a hand"), after any errand.
    expect(nextGoal(state, view()).step).toBe('helpRaise');
    state.stock.berries = 0;
    expect(nextGoal(state, view()).step).toBe('pickForRoad');
    state.stock.berries = 40;
    // Pinned to its job, nobody will: then the hands are wanted.
    setPin(state, 'twigjack', 'lumber');
    expect(nextGoal(state, view())).toEqual({ step: 'raisePlan', building: 'sawmill', uid: r.uid });
  });

  it('says what to gather for gear the store cannot pay for yet', () => {
    const state = settled({ berries: 40 });
    build(state, 'sawmill');
    for (const res of RESOURCES) if (res !== 'berries') clear(state, res);
    run(state, 2);
    const goal = nextGoal(state, view({ roadAhead: false }));
    expect(goal.step).toBe('gatherForGear');
    if (goal.step === 'gatherForGear') {
      expect(goal.short).toBeGreaterThan(0);
      expect(state.nodes.some((n) => n.res === goal.res && n.amount >= 1)).toBe(true);
    }
  });

  it('never calls a new keeper idle while its building is still to come', () => {
    for (const id of ['twigjack', 'pailican'] as const) {
      const state = createHearth(1);
      addKeeper(state, id);
      // The scene gives it its task as it moves in (scenes/hearth/index.ts reconcile).
      chooseTask(state, state.keepers[0]!, phaseOf(state));
      const row = ledgerRows(state)[0]!;
      expect(row.state.id).toBe('state.waiting');
      expect(row.fix?.id).toBe('fix.planShort');
    }
  });
});

describe('a plan waiting on goods, and a hearth with nothing left to build (H-5, H-7)', () => {
  /** Twigjack home and nested, the store stocked, its blessing carried, the ledger read. */
  const late = (stock: Parameters<typeof home>[1]) => {
    const state = home(['twigjack'], stock);
    nestAll(state);
    state.loadout[0] = 'galeStep';
    return state;
  };
  /** No wild node has any of this good left. */
  const bare = (state: ReturnType<typeof home>, res: string): void => {
    for (const n of state.nodes) if (n.res === res) n.amount = 0;
  };

  it('names the first open plan the store cannot pay for, and the good it is short of', () => {
    const state = late({ berries: 40 });
    for (const res of RESOURCES) if (res !== 'berries') clear(state, res);
    const wait = planWaiting(state);
    expect(wait).not.toBeNull();
    if (!wait) return;
    const row = availablePlans(state).find((r) => !r.locked && !r.affordable);
    expect(wait.building).toBe(row?.kind);
    expect(wait.short).toBe((row?.cost[wait.res] ?? 0) - state.stock[wait.res]);
    expect(wait.short).toBeGreaterThan(0);
    // With everything paid for, nothing waits.
    for (const res of RESOURCES) state.stock[res] = 999;
    expect(planWaiting(state)).toBeNull();
  });

  it('the road chip carries the good a plan waits on when the meadow has none to gather', () => {
    const state = late({ berries: 40 });
    for (const res of RESOURCES) if (res !== 'berries') clear(state, res);
    for (const res of RESOURCES) if (res !== 'berries') bare(state, res);
    const goal = nextGoal(state, view());
    expect(goal.step).toBe('takeRoad');
    if (goal.step !== 'takeRoad') return;
    expect(goal.res).not.toBeNull();
    expect(goal.building).not.toBeNull();
    expect(goal.short).toBeGreaterThan(0);
    // After the last road the same waiting plan rides the rest step, and it is not "whole".
    const after = nextGoal(state, view({ roadAhead: false }));
    expect(after).toEqual({
      step: 'rest',
      whole: false,
      building: goal.building,
      res: goal.res,
      short: goal.short,
    });
  });

  it('a hearth with nothing left to set down, raise or upgrade is whole, and says so', () => {
    const state = late({ berries: 40 });
    expect(hearthWhole(state)).toBe(false);
    // Every plan stands at its top level: nothing is on the build list any more.
    state.plans = [];
    for (const b of state.buildings) b.level = 1 + BUILDING_DEFS[b.kind].upgrades.length;
    expect(availablePlans(state)).toEqual([]);
    expect(hearthWhole(state)).toBe(true);
    const goal = nextGoal(state, view({ roadAhead: false, ledgerSeen: true }));
    if (goal.step === 'rest') {
      expect(goal).toEqual({ step: 'rest', whole: true, building: null, res: null, short: 0 });
    } else {
      // (Something at home still wants a hand first; it is never the bare "rest".)
      expect(['stay', 'takeRoad']).not.toContain(goal.step);
    }
    // While something is going up, or a plan is still open, it is not whole.
    state.plans = ['sawmill'];
    expect(hearthWhole(state)).toBe(false);
    expect(hearthWhole(createHearth(1))).toBe(false);
  });

  it('knows which road has a good: the road ahead first, else a freed one walked again', () => {
    // The High Draught grows wood and stone; the Greenwake fibre and a little wood, no stone.
    expect(roadWith('wood', 'highDraught', [])).toEqual({ region: 'highDraught', again: false });
    expect(roadWith('stone', 'greenwake', ['highDraught'])).toEqual({
      region: 'highDraught',
      again: true,
    });
    expect(roadWith('fibre', 'greenwake', ['highDraught'])).toEqual({
      region: 'greenwake',
      again: false,
    });
    // After the ending there is no road ahead: a freed one, or none at all.
    expect(roadWith('wood', null, ['highDraught', 'greenwake'])).toEqual({
      region: 'highDraught',
      again: true,
    });
    expect(roadWith('wood', null, [])).toBeNull();
    expect(roadWith('ore', 'highDraught', [])).toBeNull();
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
