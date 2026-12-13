import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS, STORE_CAP } from '../../content/buildings';
import { GATHER } from '../../content/gather';
import { GRID, HEARTH } from '../../content/hearth';
import { FORAGE, JOB_DEFS, KEEPER_DEFS, RAISE_NEED, SKILL } from '../../content/keepers';
import { hearthLine } from '../../content/lines/hearth';
import { BLESSING_OF_KEEPER, JOBS_OF_KEEPER, KEEPERS } from '../types';
import { addKeeper, addLoot, placePlan, setPin } from './actions';
import { createHearth, keeperOf, nestOf, WORK_DAY } from './core';
import { simulateAway } from './report';
import { blessingStatus, expeditionKit, keeperTargetPos, ledgerRows } from './selectors';
import { stepHearth } from './sim';
import { auditBooks, build, clear, days, home, nestAll, run, runTo, waitingAll } from './testkit';
import type { HearthEvent, HearthState } from './types';

describe('addKeeper', () => {
  it('brings a keeper home, unlocks its plans and the nest, and opens the first slot', () => {
    const state = createHearth(1);
    expect(addKeeper(state, 'twigjack')).toEqual({ ok: true });
    expect(state.keepers.map((k) => k.id)).toEqual(['twigjack']);
    expect(state.plans).toEqual(['nest', 'sawmill']);
    expect(state.slots).toBe(1);
    const events = run(state, 1);
    expect(events).toContainEqual({ type: 'planUnlocked', plan: 'sawmill' });
    expect(events).toContainEqual({ type: 'slotOpened', slots: 1 });
    expect(state.news.map((n) => n.id)).toEqual(['new.plan', 'new.plan', 'new.slot']);
  });

  it('unlocks each keeper’s own buildings', () => {
    for (const k of KEEPERS) {
      const state = createHearth(1);
      addKeeper(state, k);
      expect(state.plans).toEqual(['nest', ...KEEPER_DEFS[k].unlocks]);
    }
  });

  it('refuses a keeper who is already home', () => {
    const state = home(['twigjack']);
    const again = addKeeper(state, 'twigjack');
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.reason).toBe('no.alreadyHome');
    expect(state.keepers).toHaveLength(1);
  });

  it('arrives fed and rested, so a new blessing is never dim on day one', () => {
    const state = home(['pailican']);
    expect(blessingStatus(state, 'pailican')).toEqual({
      blessing: 'tideWall',
      tier: 1,
      effectiveTier: 1,
      dimmed: false,
      reason: null,
      mended: false,
    });
    expect(blessingStatus(state, 'grubble')).toBeNull();
  });

  it('gives a spare nest to the keeper who arrives next', () => {
    const state = home(['twigjack']);
    nestAll(state);
    addLoot(state, { wood: 4 });
    // A second nest cannot be planned for one keeper...
    const extra = placePlan(state, 'nest', 5, 5);
    expect(extra.ok).toBe(false);
    // ...but a keeper who arrives to an unowned nest takes it.
    nestOf(state, 'twigjack')!.owner = null;
    addKeeper(state, 'tumblemoss');
    expect(nestOf(state, 'tumblemoss')).not.toBeNull();
  });
});

describe('hunger', () => {
  it('has Tumblemoss pick berries first when tonight’s supper is not in the store', () => {
    const state = home(['twigjack', 'tumblemoss']);
    runTo(state, 0.55);
    const k = keeperOf(state, 'tumblemoss')!;
    expect(k).toMatchObject({ activity: 'work', job: 'gathering' });
    expect(state.nodes.find((n) => n.id === k.target.uid)?.res).toBe('berries');
    days(state, 2);
    // Once supper for everyone is in, it turns to reeds.
    expect(state.stock.fibre).toBeGreaterThan(0);
    expect(keeperOf(state, 'twigjack')?.fed).toBe(true);
    expect(k.fed).toBe(true);
  });

  it('feeds keepers at dusk from the store, in the order they came home', () => {
    const state = home(['twigjack', 'grubble', 'tumblemoss'], { berries: 3 });
    setPin(state, 'tumblemoss', 'planting');
    const events = runTo(state, HEARTH.duskAt);
    // Twigjack eats 1, Grubble eats 2, nothing is left for Tumblemoss.
    expect(events.filter((e) => e.type === 'ate')).toEqual([
      { type: 'ate', keeper: 'twigjack', berries: 1 },
      { type: 'ate', keeper: 'grubble', berries: 2 },
    ]);
    expect(events).toContainEqual({ type: 'wentHungry', keeper: 'tumblemoss' });
    expect(state.stock.berries).toBe(0);
    expect(keeperOf(state, 'tumblemoss')?.fed).toBe(false);
  });

  it('dims a hungry keeper’s blessing with the reason, and a late supper mends it at once', () => {
    const state = home(['twigjack']);
    nestAll(state);
    runTo(state, HEARTH.duskAt);
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: true, reason: 'hungry' });
    const row = ledgerRows(state)[0]!;
    expect(row.state.id).toBe('state.hungry');
    expect(row.fix?.id).toBe('fix.food');
    // With nothing to eat it stays hungry through the night.
    runTo(state, HEARTH.nightAt);
    expect(blessingStatus(state, 'twigjack')?.dimmed).toBe(true);
    // Berries reach the store the same night: it eats on the next tick, not at the next dusk.
    addLoot(state, { berries: 5 });
    const events = stepHearth(state, 1);
    expect(events).toContainEqual({ type: 'ate', keeper: 'twigjack', berries: 1, late: true });
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: false, reason: null });
    expect(state.stock.berries).toBe(4);
    // The late supper was last night's: tonight's is eaten at dusk as always.
    runTo(state, 0.3);
    runTo(state, HEARTH.duskAt);
    expect(keeperOf(state, 'twigjack')?.fed).toBe(true);
    expect(state.stock.berries).toBe(3);
  });

  it('a late supper waits for a whole one: a big eater does not nibble', () => {
    const state = home(['kilnback'], { berries: 1 });
    runTo(state, HEARTH.duskAt);
    expect(keeperOf(state, 'kilnback')?.fed).toBe(false);
    stepHearth(state, 5);
    expect(state.stock.berries).toBe(1);
    addLoot(state, { berries: 1 });
    stepHearth(state, 1);
    expect(keeperOf(state, 'kilnback')?.fed).toBe(true);
    expect(state.stock.berries).toBe(0);
  });

  it('never takes the store below zero when there is not enough for a big eater', () => {
    const state = home(['kilnback'], { berries: 1 });
    days(state, 3);
    expect(state.stock.berries).toBe(1);
    expect(keeperOf(state, 'kilnback')?.fed).toBe(false);
    expect(auditBooks(state)).toEqual([]);
  });
});

describe('rest', () => {
  it('leaves a keeper with no nest tired at dawn, dimming its blessing', () => {
    const state = home(['twigjack'], { berries: 9 });
    const events = runTo(state, 0);
    expect(events).toContainEqual({ type: 'sleptRough', keeper: 'twigjack' });
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: true, reason: 'tired' });
    const row = ledgerRows(state)[0]!;
    expect(row.state.id).toBe('state.tired');
    expect(row.fix?.id).toBe('fix.nest');
  });

  it('is mended by a night in a nest of its own', () => {
    const state = home(['twigjack'], { berries: 9 });
    runTo(state, 0);
    build(state, 'nest');
    expect(nestOf(state, 'twigjack')?.owner).toBe('twigjack');
    expect(blessingStatus(state, 'twigjack')?.dimmed).toBe(true);
    runTo(state, 0);
    expect(blessingStatus(state, 'twigjack')?.dimmed).toBe(false);
  });

  it('gives each nest to one keeper only', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 20 });
    build(state, 'nest');
    runTo(state, 0);
    expect(keeperOf(state, 'twigjack')?.rested).toBe(true);
    expect(keeperOf(state, 'tumblemoss')?.rested).toBe(false);
  });

  it('reports hunger before tiredness when both are true', () => {
    const state = home(['twigjack']);
    days(state, 1);
    expect(blessingStatus(state, 'twigjack')?.reason).toBe('hungry');
  });
});

describe('the mending bench', () => {
  it('makes a hungry keeper’s blessing whole at dawn, until it next goes without', () => {
    const state = home(['twigjack']);
    nestAll(state);
    build(state, 'mendingBench');
    runTo(state, HEARTH.duskAt);
    // Supper was missed: dim through the night, bench or no bench.
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: true, mended: false });
    runTo(state, 0);
    expect(blessingStatus(state, 'twigjack')).toEqual({
      blessing: 'galeStep',
      tier: 1,
      effectiveTier: 1,
      dimmed: false,
      reason: 'hungry',
      mended: true,
    });
    // The keeper itself is no better off: still hungry, still slow, and the ledger says so.
    expect(ledgerRows(state)[0]!.state.id).toBe('state.hungry');
    runTo(state, HEARTH.duskAt);
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: true, mended: false });
  });

  it('mends a tired keeper’s blessing too, and carries it whole in the kit', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 30 });
    keeperOf(state, 'tumblemoss')!.skill = SKILL.tier3;
    build(state, 'mendingBench');
    runTo(state, 0);
    expect(keeperOf(state, 'tumblemoss')).toMatchObject({ rested: false, mended: true });
    expect(blessingStatus(state, 'tumblemoss')).toMatchObject({
      tier: 3,
      effectiveTier: 3,
      dimmed: false,
      reason: 'tired',
      mended: true,
    });
  });

  it('does nothing until it is built, and nothing for a keeper who is cared for', () => {
    const state = home(['twigjack'], { berries: 30 });
    runTo(state, 0);
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: true, mended: false });
    nestAll(state);
    build(state, 'mendingBench');
    days(state, 1);
    expect(blessingStatus(state, 'twigjack')).toMatchObject({
      dimmed: false,
      reason: null,
      mended: false,
    });
  });

  it('keeps the homecoming report true: no line says a mended blessing is dimmer', () => {
    const state = home(['twigjack']);
    build(state, 'mendingBench');
    const report = simulateAway(state, 2);
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ dimmed: false, mended: true });
    expect(report.lines.some((l) => l.id === 'home.hungry' || l.id === 'home.tired')).toBe(false);
    const bare = home(['twigjack']);
    const told = simulateAway(bare, 2);
    expect(told.lines.some((l) => l.id === 'home.hungry')).toBe(true);
  });
});

describe('pace', () => {
  it('halves the work of a hungry or tired keeper', () => {
    const wood = (cared: boolean) => {
      const state = home(['twigjack'], { berries: cared ? 40 : 0 });
      nestAll(state);
      build(state, 'sawmill');
      setPin(state, 'twigjack', 'lumber');
      runTo(state, 0);
      clear(state, 'wood');
      runTo(state, HEARTH.duskAt - 0.01);
      return waitingAll(state).wood;
    };
    const full = wood(true);
    const half = wood(false);
    expect(full).toBeGreaterThan(8);
    expect(half).toBeGreaterThanOrEqual(Math.floor(full / 2) - 1);
    expect(half).toBeLessThanOrEqual(Math.ceil(full / 2));
  });

  it('makes a day of lumber worth what the content says', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    clear(state, 'wood');
    runTo(state, HEARTH.duskAt);
    const perDay = JOB_DEFS.lumber.outputs[0]!.perDay;
    expect(Math.abs(waitingAll(state).wood - perDay)).toBeLessThanOrEqual(1);
    expect(WORK_DAY).toBe(HEARTH.daySeconds * HEARTH.duskAt);
  });
});

describe('skill, mastery and tiers', () => {
  function worker(cared: boolean) {
    const state = home(['twigjack'], { berries: cared ? 80 : 0 });
    if (cared) nestAll(state);
    build(state, 'sawmill');
    runTo(state, 0);
    return state;
  }
  /** Whole days of work, with the wood cleared away each dawn so the saw never backs up. */
  function work(state: HearthState, n: number): HearthEvent[] {
    const events: HearthEvent[] = [];
    for (let d = 0; d < n; d++) {
      clear(state, 'wood');
      for (const e of days(state, 1)) events.push(e);
    }
    return events;
  }

  it('grows by a point for each good day of work and raises the tier at the thresholds', () => {
    const state = worker(true);
    const events = work(state, SKILL.tier2 - 1);
    expect(keeperOf(state, 'twigjack')?.skill).toBe(SKILL.tier2 - 1);
    expect(events.filter((e) => e.type === 'tierRose')).toEqual([]);
    const more = work(state, 1);
    expect(more).toContainEqual({
      type: 'tierRose',
      keeper: 'twigjack',
      blessing: 'galeStep',
      tier: 2,
    });
    expect(blessingStatus(state, 'twigjack')?.tier).toBe(2);
    expect(state.news.some((n) => n.id === 'new.tier')).toBe(true);
    work(state, SKILL.tier3 - SKILL.tier2);
    expect(blessingStatus(state, 'twigjack')?.tier).toBe(3);
    days(state, 5);
    expect(blessingStatus(state, 'twigjack')?.tier).toBe(3);
  });

  it('grows at half speed for a keeper who is not cared for', () => {
    const state = worker(false);
    work(state, 4);
    expect(keeperOf(state, 'twigjack')?.skill).toBe(4 * SKILL.uncaredRate);
  });

  it('does not grow on a day with no work', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    days(state, 3);
    expect(keeperOf(state, 'twigjack')?.skill).toBe(0);
  });

  it('grows faster with a feeding trough', () => {
    const state = worker(true);
    build(state, 'trough');
    work(state, 2);
    expect(keeperOf(state, 'twigjack')?.skill).toBe(2.5);
  });

  it('carries a dimmed blessing one tier lower, never below Tier I', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 0 });
    keeperOf(state, 'twigjack')!.skill = SKILL.tier3;
    keeperOf(state, 'tumblemoss')!.skill = 0;
    keeperOf(state, 'twigjack')!.fed = false;
    keeperOf(state, 'tumblemoss')!.fed = false;
    expect(blessingStatus(state, 'twigjack')).toMatchObject({ tier: 3, effectiveTier: 2 });
    expect(blessingStatus(state, 'tumblemoss')).toMatchObject({ tier: 1, effectiveTier: 1 });
    state.slots = 2;
    state.loadout = ['galeStep', 'rootSnare', null, null];
    expect(expeditionKit(state).loadout).toEqual([
      { blessing: 'galeStep', tier: 2, dimmed: true },
      { blessing: 'rootSnare', tier: 1, dimmed: true },
    ]);
  });
});

describe('Auto and pins', () => {
  it('lets a keeper on Auto do both its jobs: Twigjack saws and hauls', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    build(state, 'sawmill');
    runTo(state, 0);
    const events = runTo(state, HEARTH.duskAt);
    expect(events.some((e) => e.type === 'hauled' && e.by === 'twigjack')).toBe(true);
    expect(state.stock.wood).toBeGreaterThan(4);
    expect(auditBooks(state)).toEqual([]);
  });

  it('keeps a pinned keeper to its pin', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    build(state, 'sawmill');
    expect(setPin(state, 'twigjack', 'lumber')).toEqual({ ok: true });
    runTo(state, 0);
    const jobs = new Set<string | null>();
    for (let i = 0; i < 170; i++) {
      run(state, 1);
      jobs.add(keeperOf(state, 'twigjack')!.job);
    }
    expect([...jobs]).toEqual(['lumber']);
    expect(state.stock.wood).toBe(0);
    expect(ledgerRows(state)[0]?.pin).toBe('lumber');

    setPin(state, 'twigjack', 'hauling');
    run(state, 60);
    expect(state.stock.wood).toBeGreaterThan(0);
    setPin(state, 'twigjack', null);
    expect(keeperOf(state, 'twigjack')?.pin).toBeNull();
  });

  it('refuses a pin that is not one of the keeper’s two jobs, or a keeper not home', () => {
    const state = home(['twigjack']);
    const wrong = setPin(state, 'twigjack', 'smelting');
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.reason).toBe('no.notItsJob');
    const away = setPin(state, 'glimmoth', 'charging');
    if (!away.ok) expect(away.reason).toBe('no.notHome');
    expect(away.ok).toBe(false);
  });

  it('says what is in the way when a keeper has nothing it can do', () => {
    // The store can pay for the sawmill and nothing lies loose in the meadow.
    const state = home(['twigjack'], { berries: 40, ...BUILDING_DEFS.sawmill.cost });
    nestAll(state);
    for (const n of state.nodes) n.amount = 0;
    run(state, 2);
    const row = ledgerRows(state)[0]!;
    expect(row.doing.id).toBe('doing.idle');
    expect(row.fix).toEqual({ id: 'fix.plan', params: { building: 'sawmill' } });
    expect(row.jobs).toEqual(JOBS_OF_KEEPER.twigjack);
  });

  it('never tells the traveller to set down a plan the store cannot pay for', () => {
    const state = home(['twigjack'], { berries: 40, wood: 5 });
    nestAll(state);
    for (const n of state.nodes) n.amount = 0;
    run(state, 2);
    const row = ledgerRows(state)[0]!;
    expect(row.doing.id).toBe('doing.idle');
    const cost = BUILDING_DEFS.sawmill.cost;
    expect(row.fix).toEqual({
      id: 'fix.planShort',
      params: { building: 'sawmill', wood: cost.wood! - 5, stone: cost.stone! },
    });
    expect(hearthLine(row.fix!.id, row.fix!.params)).toBe(
      `The sawmill plan needs ${cost.wood! - 5} wood and ${cost.stone} stone more in the store.`,
    );
    // Once the store can pay, the advice is to set it down.
    addLoot(state, cost);
    expect(ledgerRows(state)[0]?.fix?.id).toBe('fix.plan');
  });

  it('tells a smith with no ore that it needs ore', () => {
    const state = home(['kilnback'], { berries: 40 });
    nestAll(state);
    build(state, 'forge');
    setPin(state, 'kilnback', 'smelting');
    runTo(state, 0.4);
    const row = ledgerRows(state)[0]!;
    expect(row.state.id).toBe('state.needsOre');
    expect(row.fix?.id).toBe('fix.ore');
  });

  it('lets free keepers on Auto raise a waiting plan, and Grubble raises it faster', () => {
    const raise = (keeper: 'twigjack' | 'grubble') => {
      const state = home([keeper], { berries: 40, wood: 40, stone: 40, fibre: 40 });
      nestAll(state);
      state.plans.push('gardenBed');
      runTo(state, 0);
      const placed = placePlan(state, 'gardenBed', 4, 4);
      expect(placed.ok).toBe(true);
      let seconds = 0;
      while (!state.buildings.find((b) => b.kind === 'gardenBed')!.built && seconds < 500) {
        run(state, 1);
        seconds++;
      }
      return seconds;
    };
    const slow = raise('twigjack');
    const fast = raise('grubble');
    expect(slow).toBe(40);
    expect(fast).toBe(Math.ceil(40 / HEARTH.builderMult));
  });

  it('does not let a pinned keeper wander off to raise a plan', () => {
    const state = home(['twigjack'], { berries: 40, wood: 40, stone: 40, fibre: 40 });
    nestAll(state);
    build(state, 'sawmill');
    state.plans.push('gardenBed');
    setPin(state, 'twigjack', 'lumber');
    runTo(state, 0);
    placePlan(state, 'gardenBed', 4, 4);
    run(state, 150);
    expect(state.buildings.find((b) => b.kind === 'gardenBed')?.built).toBe(false);
  });
});

describe('daily rhythm', () => {
  it('sends day keepers to supper at dusk and to bed at night', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 40 });
    nestAll(state);
    build(state, 'sawmill');
    runTo(state, 0.65);
    expect(state.keepers.map((k) => k.activity)).toEqual(['supper', 'supper']);
    expect(ledgerRows(state)[0]?.doing.id).toBe('doing.supper');
    runTo(state, 0.8);
    expect(state.keepers.map((k) => k.activity)).toEqual(['sleep', 'sleep']);
    expect(keeperOf(state, 'twigjack')?.target).toEqual({
      place: 'nest',
      uid: nestOf(state, 'twigjack')?.uid,
    });
    expect(ledgerRows(state)[0]?.doing.id).toBe('doing.sleeping');
  });

  it('has Kilnback smelt through the night and nap in the morning', () => {
    const state = home(['kilnback'], { berries: 40, ore: 40 });
    nestAll(state);
    build(state, 'forge');
    runTo(state, 0.8);
    const k = keeperOf(state, 'kilnback')!;
    expect(k.activity).toBe('work');
    expect(k.job).toBe('smelting');
    const before = waitingAll(state).ingots + state.stock.ingots;
    runTo(state, 0.99);
    expect(waitingAll(state).ingots + state.stock.ingots).toBeGreaterThan(before);
    runTo(state, 0.1);
    expect(k.activity).toBe('sleep');
    runTo(state, HEARTH.napUntil + 0.05);
    expect(k.activity).toBe('work');
    expect(auditBooks(state)).toEqual([]);
  });

  it('has Kilnback kindle the hearthstone by day, widening the light', () => {
    const state = home(['kilnback'], { berries: 40 });
    nestAll(state);
    setPin(state, 'kilnback', 'kindling');
    runTo(state, 0);
    runTo(state, 0.5);
    expect(state.kindle).toBeGreaterThan(0.5);
    const k = state.kindle;
    setPin(state, 'kilnback', 'smelting');
    days(state, 1);
    expect(state.kindle).toBeLessThan(k);
    expect(state.kindle).toBeGreaterThanOrEqual(0);
  });

  it('has Glimmoth keep watch at night when the lamps are dark', () => {
    const state = home(['glimmoth'], { berries: 40 });
    nestAll(state);
    runTo(state, 0.8);
    const k = keeperOf(state, 'glimmoth')!;
    expect(k.job).toBe('nightWatch');
    expect(ledgerRows(state)[0]?.doing.id).toBe('doing.nightWatch');
  });

  it('points every keeper somewhere a scene can walk it to', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'lumber');
    setPin(state, 'tumblemoss', 'gathering');
    runTo(state, 0.1);
    const pos = keeperTargetPos(state, 'twigjack');
    expect(pos.x).toBe((mill.x + 1.5) * 150);
    expect(pos.y).toBe((mill.y + 1) * 150);
    const moss = keeperOf(state, 'tumblemoss')!;
    expect(moss.target.place).toBe('wild');
    const node = state.nodes.find((n) => n.id === moss.target.uid)!;
    expect(keeperTargetPos(state, 'tumblemoss')).toEqual({
      x: (node.x + 0.5) * 150,
      y: (node.y + 0.5) * 150,
    });
    expect(keeperTargetPos(state, 'glimmoth')).toEqual({ x: 0, y: 0 });
  });

  it('names each keeper’s blessing in the ledger', () => {
    const state = home([...KEEPERS], { berries: 80 });
    expect(ledgerRows(state).map((r) => r.blessing.blessing)).toEqual(
      KEEPERS.map((k) => BLESSING_OF_KEEPER[k]),
    );
  });
});

describe('fetching loose goods from the meadow', () => {
  const loose = (state: HearthState, res: 'wood' | 'stone' | 'berries' | 'fibre') =>
    state.nodes.filter((n) => n.res === res).reduce((sum, n) => sum + n.amount, 0);
  const wildHauls = (events: readonly HearthEvent[]) =>
    events.filter((e) => e.type === 'hauled' && e.wild === true);

  it('has a hauler with nothing to carry bring in loose wood and stone, a little at a time', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const before = { wood: loose(state, 'wood'), stone: loose(state, 'stone') };
    // One round trip: out to the node and back.
    const events = run(state, 2 * FORAGE.legSeconds + 1);
    const hauls = wildHauls(events);
    expect(hauls).toHaveLength(1);
    const goods = (hauls[0] as Extract<HearthEvent, { type: 'hauled' }>).goods;
    expect((goods.wood ?? 0) + (goods.stone ?? 0)).toBe(FORAGE.load);
    expect(state.stock.wood + state.stock.stone).toBe(FORAGE.load);
    expect(before.wood + before.stone - loose(state, 'wood') - loose(state, 'stone')).toBe(
      FORAGE.load,
    );
    expect(auditBooks(state)).toEqual([]);
  });

  it('is slower than the traveller’s hands, by a wide margin', () => {
    const keeper = FORAGE.load / (2 * FORAGE.legSeconds);
    const byHand = HEARTH.handGather / GATHER.hold;
    expect(byHand / keeper).toBeGreaterThan(20);
    // And less wanted than any other work a hauler can choose.
    for (const job of JOBS_OF_KEEPER.twigjack) {
      expect(FORAGE.need).toBeLessThan(Math.min(JOB_DEFS[job].need, JOB_DEFS[job].needLow));
    }
    expect(FORAGE.need).toBeLessThan(RAISE_NEED);
  });

  it('brings in all the loose wood and stone within two days, and leaves berries and reeds', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const berries = loose(state, 'berries');
    const fibre = loose(state, 'fibre');
    const start = loose(state, 'wood') + loose(state, 'stone');
    days(state, 2);
    expect(state.stock.wood + state.stock.stone).toBeGreaterThanOrEqual(start);
    expect(loose(state, 'berries')).toBe(berries);
    expect(loose(state, 'fibre')).toBe(fibre);
    expect(state.stock.fibre).toBe(0);
    expect(auditBooks(state)).toEqual([]);
  });

  it('shows in the ledger as fetching, with the advice that would give it real work', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    run(state, 3);
    const out = ledgerRows(state)[0]!;
    expect(out.doing.id).toBe('doing.foraging');
    expect(out.state.id).toBe('state.foraging');
    expect(out.fix?.id).toBe('fix.planShort');
    expect(keeperOf(state, 'twigjack')?.target.place).toBe('wild');
    const node = state.nodes.find((n) => n.id === keeperOf(state, 'twigjack')?.target.uid)!;
    expect(['wood', 'stone']).toContain(node.res);
    expect(keeperTargetPos(state, 'twigjack')).toEqual({
      x: (node.x + 0.5) * GRID.cell,
      y: (node.y + 0.5) * GRID.cell,
    });
    // On the way back it carries the load to the store.
    run(state, FORAGE.legSeconds);
    expect(keeperOf(state, 'twigjack')?.haul?.phase).toBe('back');
    expect(keeperOf(state, 'twigjack')?.target.place).toBe('store');
    expect(ledgerRows(state)[0]?.doing.id).toBe('doing.foraging');
  });

  it('fetches whichever of wood and stone the store holds less of', () => {
    const state = home(['twigjack'], { berries: 40, wood: 30 });
    nestAll(state);
    run(state, 2 * FORAGE.legSeconds + 1);
    expect(state.stock.stone).toBe(FORAGE.load);
    expect(state.stock.wood).toBe(30);
  });

  it('does not count as a day’s work: mastery comes from worksites', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const events = days(state, 2);
    expect(wildHauls(events).length).toBeGreaterThan(5);
    expect(keeperOf(state, 'twigjack')?.skill).toBe(0);
  });

  it('is dropped at once for real work, and never chosen while there is any', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    run(state, 3);
    expect(keeperOf(state, 'twigjack')?.job).toBe('hauling');
    const mill = build(state, 'sawmill');
    run(state, 1);
    expect(keeperOf(state, 'twigjack')?.job).toBe('lumber');
    expect(keeperOf(state, 'twigjack')?.haul).toBeNull();
    // With a sawmill to work, the loose goods are left for the traveller.
    runTo(state, 0);
    for (const n of state.nodes) n.amount = n.max;
    const wood = loose(state, 'wood');
    const stone = loose(state, 'stone');
    const events = runTo(state, HEARTH.duskAt);
    expect(wildHauls(events)).toEqual([]);
    expect(loose(state, 'wood')).toBe(wood);
    expect(loose(state, 'stone')).toBe(stone);
    expect(mill.waiting.wood + state.stock.wood).toBeGreaterThan(0);
    expect(auditBooks(state)).toEqual([]);
  });

  it('carries worksite goods before anything loose', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const mill = build(state, 'sawmill');
    setPin(state, 'twigjack', 'hauling');
    mill.waiting.wood = 6;
    state.tally.made.wood += 6;
    const events = run(state, 2 * HEARTH.haulLegSeconds + 1);
    const hauled = events.filter((e) => e.type === 'hauled');
    expect(hauled).toHaveLength(1);
    expect(hauled[0]).toEqual({ type: 'hauled', by: 'twigjack', goods: { wood: 6 } });
    // Then, pinned to hauling with nothing waiting, it fetches loose goods.
    const later = run(state, 2 * FORAGE.legSeconds + 2);
    expect(wildHauls(later)).toHaveLength(1);
    expect(auditBooks(state)).toEqual([]);
  });

  it('fetches nothing the store has no room for', () => {
    const state = home(['twigjack'], { berries: 40, wood: STORE_CAP, stone: STORE_CAP - 1 });
    nestAll(state);
    const wood = loose(state, 'wood');
    const events = run(state, 80);
    expect(state.stock.wood).toBe(STORE_CAP);
    expect(state.stock.stone).toBe(STORE_CAP);
    expect(loose(state, 'wood')).toBe(wood);
    expect(wildHauls(events)).toEqual([
      { type: 'hauled', by: 'twigjack', goods: { stone: 1 }, wild: true },
    ]);
    expect(ledgerRows(state)[0]?.doing.id).not.toBe('doing.foraging');
    expect(auditBooks(state)).toEqual([]);
  });

  it('brings its load in when supper is called mid-trip', () => {
    const state = home(['twigjack'], { berries: 40 });
    nestAll(state);
    const k = keeperOf(state, 'twigjack')!;
    // Stop the clock just short of dusk with a load on its back.
    while (!(k.haul?.phase === 'back')) run(state, 1);
    const carried = k.haul!.load.wood + k.haul!.load.stone;
    expect(carried).toBe(FORAGE.load);
    for (const n of state.nodes) n.regrow = 0;
    const start =
      carried + state.stock.wood + state.stock.stone + loose(state, 'wood') + loose(state, 'stone');
    state.time = Math.round(HEARTH.daySeconds * HEARTH.duskAt) - 1;
    run(state, 2);
    expect(k.haul).toBeNull();
    expect(
      state.stock.wood + state.stock.stone + loose(state, 'wood') + loose(state, 'stone'),
    ).toBe(start);
  });

  it('runs the same way for the same seed', () => {
    const a = home(['twigjack', 'tumblemoss'], { berries: 40 }, 7);
    const b = home(['twigjack', 'tumblemoss'], { berries: 40 }, 7);
    nestAll(a);
    nestAll(b);
    days(a, 3);
    days(b, 3);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
