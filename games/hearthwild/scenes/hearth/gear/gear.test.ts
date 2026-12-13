import { describe, expect, it } from 'vitest';
import { GEAR_DEFS } from '../../../content/gear';
import { gearRows, queueUpgrade } from '../../../rules/hearth';
import { build, clear, home } from '../../../rules/hearth/testkit';
import { GEAR, type GearId, RESOURCES } from '../../../rules/types';
import type { Goal } from '../guide';
import { CELL } from '../world';
import { Bench, type BenchHost, workbenchAt } from './bench';
import { type GearGoalView, gearGoal, newGearSay } from './goal';
import {
  benchName,
  firstShort,
  gearName,
  gearWord,
  makingLine,
  nextLine,
  nowLine,
  regionOfKeeper,
  rowState,
  shortWords,
  stateLine,
  whenWords,
} from './words';

const rowOf = (state: ReturnType<typeof home>, gear: GearId) => {
  const row = gearRows(state).find((r) => r.gear === gear);
  if (!row) throw new Error('no row');
  return row;
};

describe('the words for gear', () => {
  it('names a piece one way as a heading and one way in a sentence', () => {
    expect(gearName('staff', 0)).toBe('Untempered staff');
    expect(gearName('staff', 1)).toBe('Bound staff');
    expect(gearWord('staff', 1)).toBe('bound staff');
    // The numeral of a name is dropped in running text.
    expect(gearWord('staff', 2)).not.toMatch(/ i+$/);
    // Past the top it is still the top name, never undefined.
    expect(gearName('pack', 99)).toBe(gearName('pack', GEAR_DEFS.pack.length));
  });

  it('says what a piece does in a number the player can feel, and what the next gives', () => {
    expect(nowLine('staff', 0)).toBe('Strike hits for 12');
    expect(nextLine('staff', 1)).toBe('Strike hits for 14, was 12');
    expect(nextLine('cloak', 1)).toBe('Flame 120, was 100');
    expect(nextLine('pack', 1)).toBe('Pack holds 6, was 4');
  });

  it('lists what is short in store order', () => {
    expect(shortWords({ wood: 6 })).toBe('6 more wood');
    expect(shortWords({ ingots: 2, fibre: 4 })).toBe('4 more fibre and 2 more ingots');
    expect(shortWords({})).toBe('');
    expect(firstShort({ ingots: 2, fibre: 4 })).toBe('fibre');
    expect(firstShort({ wood: 0 })).toBeNull();
    expect(firstShort(null)).toBeNull();
  });

  it('calls the store its workbench and every other bench by its own name', () => {
    expect(benchName('storeShelf')).toBe('workbench');
    expect(benchName('forge')).toBe('forge');
  });

  it('knows the road each keeper is befriended on', () => {
    expect(regionOfKeeper('twigjack')).toBe('highDraught');
    expect(regionOfKeeper('tumblemoss')).toBe('greenwake');
  });

  it('says why a piece cannot be started: goods, a maker, a bench, a bench level', () => {
    const fresh = home();
    for (const res of RESOURCES) clear(fresh, res);
    expect(rowState(rowOf(fresh, 'staff'))).toBe('short');
    expect(stateLine(rowOf(fresh, 'staff'))).toBe('Find 6 more wood');
    expect(rowState(rowOf(fresh, 'cloak'))).toBe('locked');
    expect(stateLine(rowOf(fresh, 'cloak'))).toBe(
      'Tumblemoss makes this. Befriend it on the road to the Greenwake',
    );
    expect(stateLine(rowOf(fresh, 'pack'))).toBe(
      'Twigjack makes this. Befriend it on the road to the High Draught',
    );

    const two = home(['twigjack', 'tumblemoss']);
    expect(stateLine(rowOf(two, 'cloak'))).toBe(
      'Made at a garden bed. Set one down from your plans',
    );
    expect(stateLine(rowOf(two, 'pack'))).toContain('level 2');
  });

  it('has a state for every row: can, making, best', () => {
    const state = home([], { wood: 10 });
    expect(rowState(rowOf(state, 'staff'))).toBe('can');
    expect(stateLine(rowOf(state, 'staff'))).toBe('');
    expect(queueUpgrade(state, 'staff').ok).toBe(true);
    expect(rowState(rowOf(state, 'staff'))).toBe('making');
    expect(stateLine(rowOf(state, 'staff'))).toBe('');
    state.gearQueue.length = 0;
    state.gear.staff = GEAR_DEFS.staff.length;
    expect(rowState(rowOf(state, 'staff'))).toBe('best');
  });

  it('never says seconds: a time word while the clock runs, the homecoming while it does not', () => {
    const state = home([], { wood: 10 });
    expect(queueUpgrade(state, 'staff').ok).toBe(true);
    expect(whenWords(state, 'staff', true)).toBe('when you come home');
    expect(makingLine(state, 'staff', true)).toBe('The bench is working. Ready when you come home');
    const running = makingLine(state, 'staff', false);
    expect(running).toMatch(
      /^The bench is working\. Ready (in about [12] minutes?|by nightfall|by morning|tomorrow)$/,
    );
    expect(running).not.toMatch(/second/);
  });
});

describe('the store workbench', () => {
  it('stands at the front of the store and moves with it', () => {
    const state = home();
    const a = workbenchAt(state);
    expect(a.on).toBe(true);
    const x = a.x;
    const y = a.y;
    const store = state.buildings.find((b) => b.kind === 'storeShelf');
    if (!store) throw new Error('no store');
    store.x += 2;
    store.y -= 1;
    const b = workbenchAt(state);
    expect(b.x - x).toBe(2 * CELL);
    expect(b.y - y).toBe(-CELL);
    store.built = false;
    expect(workbenchAt(state).on).toBe(false);
  });
});

describe('the hold at the bench', () => {
  const at = () => {
    const state = home();
    state.stock.wood = 10;
    const seen = { opened: 0, started: 0, kind: '' };
    const host: BenchHost = {
      prompt: (_text, kind) => {
        seen.kind = kind;
      },
      hint: () => {},
      openGear: () => {
        seen.opened++;
      },
      started: () => {
        seen.started++;
      },
    };
    return { state, seen, host, bench: new Bench() };
  };

  it('starts the piece on a one-second hold, and a tap opens the gear page', () => {
    const { state, seen, host, bench } = at();
    bench.step(host, state, 'storeShelf', true, true, 0.1, false);
    expect(seen.kind).toBe('bench-start');
    bench.step(host, state, 'storeShelf', false, false, 0.1, false);
    expect([seen.opened, seen.started]).toEqual([1, 0]);
    for (let i = 0; i < 12 && seen.started === 0; i++) {
      bench.step(host, state, 'storeShelf', i === 0, true, 0.1, false);
    }
    expect([seen.opened, seen.started]).toEqual([1, 1]);
    expect(state.gearQueue.map((j) => j.gear)).toEqual(['staff']);
  });

  it('does not take a hold broken off by a page or a moment for a tap', () => {
    const { state, seen, host, bench } = at();
    bench.step(host, state, 'storeShelf', true, true, 0.1, false);
    // The scene stops stepping the bench (a moment is up) and says the hold is over.
    bench.rest();
    bench.step(host, state, 'storeShelf', false, false, 0.1, false);
    expect([seen.opened, seen.started]).toEqual([0, 0]);
  });
});

describe('what the chip says about gear', () => {
  const view = (over: Partial<GearGoalView> = {}): GearGoalView => ({
    next: 'highDraught',
    freed: [],
    ended: false,
    ...over,
  });
  const REST: Goal = { step: 'rest', whole: false, building: null, res: null, short: 0 };
  const ROAD: Goal = { step: 'takeRoad', working: false, building: null, res: null, short: 0 };
  const help: Goal = { step: 'helpGear', gear: 'cloak', level: 1, uid: 3 };

  it('lets a plan that waits on goods speak first', () => {
    const state = home(['tumblemoss'], { fibre: 0 });
    build(state, 'gardenBed');
    state.gear.staff = 1;
    const say = newGearSay();
    const goal: Goal = { ...REST, building: 'sawmill', res: 'wood', short: 4 };
    expect(gearGoal(goal, state, view({ next: null }), say)).toBe(goal);
    expect(say.kind).toBeNull();
  });

  it('leaves every nearer goal alone', () => {
    const state = home();
    const say = newGearSay();
    const goal: Goal = { step: 'pickForRoad' };
    expect(gearGoal(goal, state, view(), say)).toBe(goal);
    expect(say.kind).toBeNull();
    expect(say.sig).toBe(0);
  });

  it('never asks for a hand at the bench: it sends the traveller out (D-049.5)', () => {
    const state = home(['twigjack']);
    const say = newGearSay();
    expect(gearGoal(help, state, view(), say)).toMatchObject({ step: 'takeRoad', working: true });
    expect(say).toMatchObject({ kind: 'road', gear: 'cloak', level: 1 });
    // No road left: rest with keepers home, stay with none. The guide's own words stand.
    expect(gearGoal(help, state, view({ next: null }), say).step).toBe('rest');
    expect(say.kind).toBeNull();
    expect(gearGoal(help, home(), view({ next: null }), say).step).toBe('stay');
  });

  it('names the good a piece waits on and the road that has it (H-5)', () => {
    const state = home();
    clear(state, 'wood');
    const say = newGearSay();
    // The road ahead has wood: say so, and point at the road even when the guide said rest.
    expect(gearGoal(REST, state, view(), say).step).toBe('takeRoad');
    expect(say).toMatchObject({ kind: 'roadFor', gear: 'staff', level: 1, res: 'wood' });
    expect(gearGoal(ROAD, state, view(), say)).toBe(ROAD);
    expect(say.kind).toBe('roadFor');
    // The road ahead has none: the story comes first, in the guide's own words.
    expect(gearGoal(ROAD, state, view({ next: 'cinderSteps' }), say)).toBe(ROAD);
    expect(say.kind).toBeNull();
  });

  it('after the last road: a freed road walked again, or the meadow by morning (H-5)', () => {
    const state = home();
    clear(state, 'wood');
    const say = newGearSay();
    const told = view({ next: null, ended: true, freed: ['cinderSteps', 'highDraught'] });
    expect(gearGoal(REST, state, told, say)).toBe(REST);
    expect(say).toMatchObject({ kind: 'freedFor', gear: 'staff', res: 'wood' });
    // No freed road has it, the meadow grows it: rest.
    expect(state.nodes.some((n) => n.res === 'wood')).toBe(true);
    expect(
      gearGoal({ step: 'stay' }, state, view({ next: null, freed: ['cinderSteps'] }), say),
    ).toMatchObject({ step: 'rest' });
    expect(say.kind).toBe('restFor');
  });

  it('a good a keeper makes at home is waited on, not walked for', () => {
    const state = home(['kilnback'], { wood: 20 });
    state.gear.staff = 1;
    build(state, 'forge');
    clear(state, 'ingots');
    const say = newGearSay();
    expect(gearGoal(REST, state, view({ next: null, freed: ['stormfield'] }), say)).toBe(REST);
    expect(say).toMatchObject({ kind: 'waitsOn', gear: 'staff', level: 2, res: 'ingots' });
  });

  it('when gear is the last thing built: one warm line, and no more asking for rest (H-7)', () => {
    const state = home(['twigjack']);
    for (const g of GEAR) state.gear[g] = GEAR_DEFS[g].length;
    const say = newGearSay();
    expect(gearGoal(REST, state, view({ next: null, ended: true }), say)).toEqual({ step: 'stay' });
    expect(say.kind).toBe('allDone');
    // Before the ending the guide's rest stands.
    expect(gearGoal(REST, state, view({ next: null }), say)).toBe(REST);
    expect(say.kind).toBeNull();
  });

  it('gives each thing it can say its own signature, so the chip is rewritten only on change', () => {
    const state = home();
    clear(state, 'wood');
    const a = newGearSay();
    const b = newGearSay();
    gearGoal(REST, state, view(), a);
    gearGoal(REST, state, view({ next: null, freed: ['highDraught'] }), b);
    expect(a.sig).not.toBe(0);
    expect(a.sig).not.toBe(b.sig);
    const again = newGearSay();
    gearGoal(REST, state, view(), again);
    expect(again.sig).toBe(a.sig);
  });
});
