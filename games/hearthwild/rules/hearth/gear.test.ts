import { describe, expect, it } from 'vitest';
import { BASE_PACK, GEAR_DEFS } from '../../content/gear';
import { HEARTH, RANK_AT, SLOT_RANKS, WARMTH } from '../../content/hearth';
import { SKILL } from '../../content/keepers';
import type { Stock } from '../types';
import { type KeeperId, MAX_SLOTS } from '../types';
import {
  addKeeper,
  addLight,
  addLoot,
  craftAt,
  eatFromStore,
  fillPack,
  gatherByHand,
  helpBuild,
  helpCraft,
  hungerShort,
  packCapacity,
  packForRoad,
  packToSupper,
  queueUpgrade,
  roadPack,
  setLoadout,
  setPack,
  setPin,
  spareBerries,
  supperNeed,
  supperShort,
  topUpPack,
  topUpRoom,
  unpack,
  upgradeBuilding,
} from './actions';
import { keeperOf, rankForWarmth, slotsFor, warmth } from './core';
import {
  blessingStatus,
  craftHelpers,
  craftSecondsLeft,
  expeditionKit,
  gearRows,
  hearthRank,
  openSlots,
  warmthProgress,
} from './selectors';
import { stepHearth } from './sim';
import { auditBooks, build, days, home, nestAll, run, runTo } from './testkit';

describe('warmth and rank', () => {
  it('counts light, keepers, buildings, mastery and gear', () => {
    const state = home([]);
    expect(warmth(state)).toBe(0);
    addLight(state, 7);
    expect(warmth(state)).toBe(7 * WARMTH.perLight);
    addKeeper(state, 'twigjack');
    expect(warmth(state)).toBe(7 + WARMTH.perKeeper);
    build(state, 'sawmill');
    expect(warmth(state)).toBe(7 + WARMTH.perKeeper + WARMTH.perBuildingLevel);
    keeperOf(state, 'twigjack')!.skill = SKILL.tier3;
    expect(warmth(state)).toBe(
      7 + WARMTH.perKeeper + WARMTH.perBuildingLevel + 2 * WARMTH.perMastery,
    );
    state.gear.staff = 2;
    expect(warmth(state)).toBe(
      7 +
        WARMTH.perKeeper +
        WARMTH.perBuildingLevel +
        2 * WARMTH.perMastery +
        2 * WARMTH.perGearLevel,
    );
  });

  it('maps warmth to rank by the thresholds', () => {
    expect(rankForWarmth(0)).toBe(1);
    for (let i = 1; i < RANK_AT.length; i++) {
      expect(rankForWarmth(RANK_AT[i]! - 1)).toBe(i);
      expect(rankForWarmth(RANK_AT[i]!)).toBe(i + 1);
    }
    expect(rankForWarmth(99999)).toBe(RANK_AT.length);
  });

  it('rises with light, says so once, and never falls', () => {
    const state = home(['twigjack']);
    expect(hearthRank(state)).toBe(1);
    addLight(state, RANK_AT[1]! - WARMTH.perKeeper - 1);
    expect(hearthRank(state)).toBe(1);
    addLight(state, 1);
    expect(hearthRank(state)).toBe(2);
    expect(run(state, 1).filter((e) => e.type === 'rankRose')).toEqual([
      { type: 'rankRose', rank: 2 },
    ]);
    expect(warmthProgress(state)).toEqual({ warmth: RANK_AT[1], next: RANK_AT[2] });
    // Losing warmth (a keeper's mastery cannot fall, but be sure) never lowers the rank.
    state.light = 0;
    days(state, 1);
    expect(hearthRank(state)).toBe(2);
    expect(openSlots(state)).toBe(2);
  });

  it('ignores light that is not there', () => {
    const state = home([]);
    addLight(state, 0);
    addLight(state, -5);
    addLight(state, 2.9);
    expect(state.light).toBe(2);
  });
});

describe('blessing slots', () => {
  it('opens the first with the first keeper, then at ranks 2, 4 and 6', () => {
    expect(slotsFor(0, 1)).toBe(0);
    expect(slotsFor(1, 1)).toBe(1);
    expect(slotsFor(1, SLOT_RANKS[0]!)).toBe(2);
    expect(slotsFor(3, SLOT_RANKS[1]! - 1)).toBe(2);
    expect(slotsFor(3, SLOT_RANKS[1]!)).toBe(3);
    expect(slotsFor(5, SLOT_RANKS[2]!)).toBe(4);
    expect(slotsFor(6, 8)).toBe(MAX_SLOTS);
    expect(slotsFor(0, 8)).toBe(0);
  });

  it('tells the scene when a slot opens', () => {
    const state = home([]);
    expect(openSlots(state)).toBe(0);
    addKeeper(state, 'twigjack');
    expect(openSlots(state)).toBe(1);
    expect(run(state, 1)).toContainEqual({ type: 'slotOpened', slots: 1 });
  });
});

describe('the loadout', () => {
  it('takes only blessings of keepers at home, each once, in open slots', () => {
    const state = home(['twigjack', 'tumblemoss']);
    expect(openSlots(state)).toBe(1);
    expect(setLoadout(state, ['galeStep'])).toEqual({ ok: true });
    expect(state.loadout).toEqual(['galeStep', null, null, null]);
    expect(setLoadout(state, ['galeStep', 'rootSnare'])).toMatchObject({
      ok: false,
      reason: 'no.slots',
    });
    expect(state.loadout).toEqual(['galeStep', null, null, null]);
    addLight(state, 60);
    expect(openSlots(state)).toBe(2);
    expect(setLoadout(state, ['galeStep', 'rootSnare'])).toEqual({ ok: true });
    expect(setLoadout(state, ['rootSnare', 'rootSnare'])).toMatchObject({
      ok: false,
      reason: 'no.duplicate',
    });
    expect(setLoadout(state, ['galeStep', 'kilnBreath'])).toMatchObject({
      ok: false,
      reason: 'no.notHome',
      params: { keeper: 'kilnback' },
    });
    expect(state.loadout).toEqual(['galeStep', 'rootSnare', null, null]);
    expect(setLoadout(state, [null, 'rootSnare'])).toEqual({ ok: true });
    expect(state.loadout).toEqual([null, 'rootSnare', null, null]);
    expect(setLoadout(state, [])).toEqual({ ok: true });
    expect(state.loadout).toEqual([null, null, null, null]);
  });
});

describe('the expedition kit', () => {
  it('is bare before anything is made', () => {
    const state = home([]);
    expect(expeditionKit(state)).toEqual({
      maxFlame: HEARTH.baseFlame,
      staffLevel: 0,
      loadout: [],
      berries: 0,
      tonics: 0,
    });
  });

  it('carries tier and dimming as the keepers stand, the cloak, the staff and the pack', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 10, tonics: 3 });
    addLight(state, 60);
    nestAll(state);
    keeperOf(state, 'twigjack')!.skill = SKILL.tier2;
    keeperOf(state, 'tumblemoss')!.skill = SKILL.tier3;
    setLoadout(state, ['rootSnare', 'galeStep']);
    state.gear.cloak = 2;
    state.gear.staff = 3;
    fillPack(state);
    expect(expeditionKit(state)).toEqual({
      maxFlame: HEARTH.baseFlame + GEAR_DEFS.cloak[1]!.value,
      staffLevel: 3,
      loadout: [
        { blessing: 'rootSnare', tier: 3, dimmed: false },
        { blessing: 'galeStep', tier: 2, dimmed: false },
      ],
      berries: 2,
      tonics: 2,
    });
    // A hungry keeper's blessing is carried one tier lower and marked dimmed.
    keeperOf(state, 'tumblemoss')!.fed = false;
    keeperOf(state, 'twigjack')!.rested = false;
    expect(expeditionKit(state).loadout).toEqual([
      { blessing: 'rootSnare', tier: 2, dimmed: true },
      { blessing: 'galeStep', tier: 1, dimmed: true },
    ]);
    expect(blessingStatus(state, 'tumblemoss')).toEqual({
      blessing: 'rootSnare',
      tier: 3,
      effectiveTier: 2,
      dimmed: true,
      reason: 'hungry',
      mended: false,
    });
    expect(blessingStatus(state, 'twigjack')?.reason).toBe('tired');
    expect(blessingStatus(state, 'kilnback')).toBeNull();
  });

  it('never dims a Tier I blessing below Tier I, and leaves empty slots empty', () => {
    const state = home(['twigjack']);
    addLight(state, 60);
    setLoadout(state, [null, 'galeStep']);
    keeperOf(state, 'twigjack')!.fed = false;
    expect(expeditionKit(state).loadout).toEqual([
      null,
      { blessing: 'galeStep', tier: 1, dimmed: true },
    ]);
  });
});

describe('gear', () => {
  it('needs its maker at home and its bench standing', () => {
    const state = home([], { wood: 40, fibre: 40, ingots: 40 });
    expect(queueUpgrade(state, 'staff')).toMatchObject({
      ok: false,
      reason: 'no.notHome',
      params: { keeper: 'twigjack' },
    });
    addKeeper(state, 'twigjack');
    expect(queueUpgrade(state, 'staff')).toMatchObject({
      ok: false,
      reason: 'no.needsBuilding',
      params: { building: 'sawmill' },
    });
    expect(queueUpgrade(state, 'pack')).toMatchObject({
      ok: false,
      reason: 'no.needsBuildingLevel',
      params: { building: 'storeShelf' },
    });
    expect(state.stock.wood).toBe(40);
  });

  it('is made sooner with the traveller\u2019s hands at the bench', () => {
    const state = home(['twigjack'], { wood: 6, fibre: 4, berries: 20 });
    build(state, 'sawmill');
    const mill = state.buildings.find((b) => b.kind === 'sawmill')!;
    expect(craftAt(state, mill.uid)).toBeNull();
    expect(helpCraft(state, mill.uid, 1)).toMatchObject({ ok: false });
    queueUpgrade(state, 'staff');
    const effort = GEAR_DEFS.staff[0]!.effort;
    expect(helpCraft(state, mill.uid, 1)).toEqual({
      ok: true,
      done: false,
      gear: 'staff',
      level: 1,
    });
    expect(craftAt(state, mill.uid)?.progress).toBe(HEARTH.travellerCraftRate);
    expect(helpCraft(state, mill.uid, effort)).toMatchObject({ ok: true, done: true });
    expect(state.gear.staff).toBe(1);
    expect(state.gearQueue).toEqual([]);
    expect(state.events.some((e) => e.type === 'gearFinished')).toBe(true);
  });

  it('says how long the gear has left, and that its maker finishes it alone', () => {
    const state = home(['twigjack'], { wood: 6, fibre: 4, berries: 20 });
    build(state, 'sawmill');
    const mill = state.buildings.find((b) => b.kind === 'sawmill')!;
    expect(craftSecondsLeft(state, mill.uid, true)).toBe(0);
    queueUpgrade(state, 'staff');
    const effort = GEAR_DEFS.staff[0]!.effort;
    const k = state.keepers[0]!;
    k.fed = true;
    k.rested = true;
    k.activity = 'idle';
    expect(craftSecondsLeft(state, mill.uid, false)).toBe(-1);
    expect(craftSecondsLeft(state, mill.uid, true)).toBe(effort / HEARTH.travellerCraftRate);
    k.activity = 'craft';
    expect(craftHelpers(state, mill.uid)).toBe(1);
    expect(craftSecondsLeft(state, mill.uid, false)).toBe(effort);
    expect(craftSecondsLeft(state, mill.uid, true)).toBe(
      Math.ceil(effort / (1 + HEARTH.travellerCraftRate)),
    );
  });

  it('takes the cost when queued and is finished by its maker over time', () => {
    const state = home(['twigjack'], { wood: 6, fibre: 4, berries: 20 });
    nestAll(state);
    build(state, 'sawmill');
    runTo(state, 0);
    const def = GEAR_DEFS.staff[0]!;
    expect(gearRows(state)[0]).toMatchObject({
      gear: 'staff',
      level: 0,
      next: { level: 1, cost: def.cost, affordable: true, maker: 'twigjack', at: 'sawmill' },
      progress: null,
    });
    const had = { ...state.stock };
    expect(queueUpgrade(state, 'staff')).toEqual({ ok: true, level: 1 });
    expect(state.stock.wood).toBe(had.wood - (def.cost.wood ?? 0));
    expect(state.stock.fibre).toBe(had.fibre - (def.cost.fibre ?? 0));
    expect(queueUpgrade(state, 'staff')).toMatchObject({ ok: false, reason: 'no.busy' });
    run(state, def.effort / 2);
    expect(keeperOf(state, 'twigjack')?.activity).toBe('craft');
    expect(gearRows(state)[0]).toMatchObject({ level: 0, next: null });
    expect(gearRows(state)[0]?.progress).toBeCloseTo(0.5, 1);
    expect(state.gear.staff).toBe(0);
    const events = run(state, def.effort / 2 + 2);
    expect(events).toContainEqual({
      type: 'gearFinished',
      gear: 'staff',
      level: 1,
      keeper: 'twigjack',
    });
    expect(state.gear.staff).toBe(1);
    expect(state.gearQueue).toEqual([]);
    expect(expeditionKit(state).staffLevel).toBe(1);
    expect(auditBooks(state)).toEqual([]);
  });

  it('refuses when the store cannot pay', () => {
    const state = home(['twigjack'], { wood: 5, fibre: 4 });
    build(state, 'sawmill');
    state.stock.wood = 5;
    state.tally.out.wood = state.tally.into.wood - 5;
    expect(queueUpgrade(state, 'staff')).toMatchObject({ ok: false, reason: 'no.cost' });
    expect(state.gearQueue).toEqual([]);
    expect(gearRows(state)[0]?.next?.affordable).toBe(false);
  });

  it('has Kilnback temper the staff at the forge, even pinned elsewhere', () => {
    const state = home(['twigjack', 'kilnback'], { ingots: 4, wood: 4, berries: 40 });
    nestAll(state);
    build(state, 'forge');
    state.gear.staff = 1;
    setPin(state, 'kilnback', 'kindling');
    expect(queueUpgrade(state, 'staff')).toEqual({ ok: true, level: 2 });
    const events = days(state, 1);
    expect(events).toContainEqual({
      type: 'gearFinished',
      gear: 'staff',
      level: 2,
      keeper: 'kilnback',
    });
  });

  it('stops at the top level', () => {
    const state = home(['tumblemoss']);
    build(state, 'gardenBed');
    state.gear.cloak = GEAR_DEFS.cloak.length;
    expect(queueUpgrade(state, 'cloak')).toMatchObject({ ok: false, reason: 'no.maxLevel' });
    expect(gearRows(state)[1]).toMatchObject({ gear: 'cloak', next: null, progress: null });
  });

  it('makes a roomier pack once the store is built up', () => {
    const state = home(['twigjack'], { wood: 60, stone: 60, fibre: 20, berries: 30 });
    nestAll(state);
    expect(packCapacity(state)).toBe(BASE_PACK);
    state.rank = 5;
    upgradeBuilding(state, 1);
    helpBuild(state, 1, 999);
    expect(queueUpgrade(state, 'pack')).toEqual({ ok: true, level: 1 });
    runTo(state, 0);
    runTo(state, 0.5);
    expect(state.gear.pack).toBe(1);
    expect(packCapacity(state)).toBe(GEAR_DEFS.pack[0]!.value);
  });
});

describe('the pack', () => {
  it('fills with tonics for up to half, berries for the rest', () => {
    const state = home([], { berries: 10, tonics: 5 });
    expect(fillPack(state)).toEqual({ ok: true, berries: 2, tonics: 2 });
    expect(state.stock).toMatchObject({ berries: 8, tonics: 3 });
    expect(state.pack).toEqual({ berries: 2, tonics: 2 });
  });

  it('takes what there is when the store is short', () => {
    const state = home([], { berries: 1 });
    expect(fillPack(state)).toEqual({ ok: true, berries: 1, tonics: 0 });
    expect(state.stock.berries).toBe(0);
    expect(fillPack(state)).toEqual({ ok: true, berries: 1, tonics: 0 });
  });

  it('says so when there is no food at all', () => {
    const state = home([]);
    expect(fillPack(state)).toMatchObject({ ok: false, reason: 'no.storeEmpty' });
  });

  it('takes what is asked for, within the pack and the store', () => {
    const state = home([], { berries: 10, tonics: 5 });
    expect(fillPack(state, { berries: 1, tonics: 3 })).toEqual({ ok: true, berries: 1, tonics: 3 });
    expect(fillPack(state, { berries: 9, tonics: 9 })).toEqual({ ok: true, berries: 0, tonics: 4 });
    expect(fillPack(state, { berries: 9, tonics: 0 })).toEqual({ ok: true, berries: 4, tonics: 0 });
    expect(fillPack(state, { berries: -3, tonics: -1 })).toEqual({
      ok: true,
      berries: 0,
      tonics: 0,
    });
    // Refilling never loses or invents food.
    expect(state.stock.berries + state.pack.berries).toBe(10);
    expect(state.stock.tonics + state.pack.tonics).toBe(5);
    expect(auditBooks(state)).toEqual([]);
  });

  it('picked berries go to the store at once: the traveller holds none at the hearth', () => {
    const state = home([]);
    const bushes = state.nodes.filter((n) => n.res === 'berries');
    expect(gatherByHand(state, bushes[0]!.id)).toMatchObject({ n: 2, packed: 0, stored: 2 });
    expect(gatherByHand(state, bushes[1]!.id)).toMatchObject({ n: 2, packed: 0, stored: 2 });
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    expect(state.stock.berries).toBe(4);
    expect(auditBooks(state)).toEqual([]);
  });

  it('shows at home what the road sign will pack, and packs exactly that', () => {
    const cases: [KeeperId[], Partial<Stock>][] = [
      [[], {}],
      [[], { berries: 10, tonics: 5 }],
      [[], { berries: 1 }],
      [['twigjack', 'grubble'], { berries: 4 }],
      [['twigjack', 'grubble'], { berries: 3, tonics: 1 }],
      [['twigjack'], { berries: 40, tonics: 9 }],
    ];
    for (const [keepers, stock] of cases) {
      const state = home(keepers, stock);
      const total = { berries: state.stock.berries, tonics: state.stock.tonics };
      const shown = roadPack(state);
      expect(state.pack).toEqual({ berries: 0, tonics: 0 });
      expect(shown.tonics).toBe(Math.min(total.tonics, Math.floor(packCapacity(state) / 2)));
      expect(shown.berries + shown.tonics).toBeLessThanOrEqual(packCapacity(state));
      expect(packForRoad(state)).toEqual(shown);
      expect(state.pack).toEqual(shown);
      // Supper stays in the store, and looking again says the same.
      expect(state.stock.berries).toBeGreaterThanOrEqual(
        Math.min(total.berries, supperNeed(state)),
      );
      expect(roadPack(state)).toEqual(shown);
      // Home again with nothing eaten: all of it is back in the store.
      unpack(state);
      expect(state.pack).toEqual({ berries: 0, tonics: 0 });
      expect(state.stock).toMatchObject(total);
      expect(auditBooks(state)).toEqual([]);
    }
  });

  it('a bite at home is from the store, by the road sign’s rule, and never from supper', () => {
    const state = home(['twigjack', 'grubble'], { berries: 5, tonics: 1 });
    expect(supperNeed(state)).toBe(3);
    expect(roadPack(state)).toEqual({ berries: 2, tonics: 1 });
    expect(eatFromStore(state, 'berries')).toEqual({ ok: true, food: 'berries', left: 1 });
    expect(eatFromStore(state, 'tonics')).toEqual({ ok: true, food: 'tonics', left: 0 });
    expect(eatFromStore(state, 'berries')).toEqual({ ok: true, food: 'berries', left: 0 });
    expect(eatFromStore(state, 'berries')).toMatchObject({ ok: false });
    expect(eatFromStore(state, 'tonics')).toMatchObject({ ok: false });
    expect(state.stock).toMatchObject({ berries: 3, tonics: 0 });
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('tops up from the store without emptying the pack first', () => {
    const state = home([], { berries: 10, tonics: 5 });
    state.pack.berries = 1;
    expect(topUpPack(state)).toEqual({ ok: true, berries: 1, tonics: 2 });
    expect(state.pack).toEqual({ berries: 2, tonics: 2 });
    expect(topUpPack(state)).toEqual({ ok: true, berries: 0, tonics: 0 });
    expect(state.stock).toMatchObject({ berries: 9, tonics: 3 });
    const bare = home([]);
    expect(topUpPack(bare)).toMatchObject({ ok: false, reason: 'no.storeEmpty' });
    bare.pack.berries = packCapacity(bare);
    expect(topUpPack(bare)).toEqual({ ok: true, berries: 0, tonics: 0 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('leaves the keepers’ supper in the store when it fills or tops up', () => {
    // Twigjack eats 1 and Grubble 2: three berries are tonight's supper.
    const state = home(['twigjack', 'grubble'], { berries: 4 });
    expect(supperNeed(state)).toBe(3);
    expect(spareBerries(state)).toBe(1);
    expect(topUpRoom(state)).toBe(1);
    expect(topUpPack(state)).toEqual({ ok: true, berries: 1, tonics: 0 });
    expect(state.stock.berries).toBe(3);
    // Only supper is left: there is nothing to take, and asking takes nothing.
    expect(topUpRoom(state)).toBe(0);
    expect(topUpPack(state)).toEqual({ ok: true, berries: 0, tonics: 0 });
    expect(fillPack(state)).toEqual({ ok: true, berries: 1, tonics: 0 });
    expect(state.stock.berries).toBe(3);
    // Supper is then eaten by everyone.
    const events = runTo(state, HEARTH.duskAt);
    expect(events.some((e) => e.type === 'wentHungry')).toBe(false);
    expect(state.keepers.every((k) => k.fed)).toBe(true);
    // An asked-for count is the caller's own choice and may reach into supper.
    const own = home(['twigjack'], { berries: 2 });
    expect(fillPack(own, { berries: 2, tonics: 0 })).toEqual({ ok: true, berries: 2, tonics: 0 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('gives a hungry keeper its supper from the pack, no more than supper lacks', () => {
    const state = home(['twigjack', 'grubble'], { berries: 1 });
    runTo(state, HEARTH.duskAt);
    // Twigjack ate the one berry; Grubble (2) went hungry.
    expect(keeperOf(state, 'grubble')?.fed).toBe(false);
    expect(supperShort(state)).toBe(3);
    expect(hungerShort(state)).toBe(2);
    state.pack.berries = 5;
    expect(packToSupper(state)).toEqual({ ok: true, berries: 2 });
    expect(state.pack.berries).toBe(3);
    expect(packToSupper(state)).toMatchObject({ ok: false, reason: 'no.supperStocked' });
    const events = stepHearth(state, 1);
    expect(events).toContainEqual({ type: 'ate', keeper: 'grubble', berries: 2, late: true });
    expect(state.stock.berries).toBe(0);
    expect(hungerShort(state)).toBe(0);
    // Hungry with an empty pack: nothing to give.
    runTo(state, 0.3);
    runTo(state, HEARTH.duskAt);
    state.pack.berries = 0;
    expect(packToSupper(state)).toMatchObject({ ok: false, reason: 'no.packNoBerries' });
    expect(auditBooks(state)).toEqual([]);
  });

  it('comes home with what was not eaten, and can be unpacked', () => {
    const state = home([], { berries: 10, tonics: 5 });
    fillPack(state);
    setPack(state, 1, 9);
    expect(state.pack).toEqual({ berries: 1, tonics: 2 });
    setPack(state, -4, 0);
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    fillPack(state);
    unpack(state);
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    expect(state.stock).toMatchObject({ berries: 8, tonics: 3 });
    expect(auditBooks(state)).toEqual([]);
  });
});

describe('the traveller’s hands', () => {
  it('gathers a little from a wild node, which grows back', () => {
    const state = home([]);
    const node = state.nodes.find((n) => n.res === 'wood')!;
    const full = node.amount;
    expect(gatherByHand(state, node.id)).toEqual({
      ok: true,
      res: 'wood',
      n: HEARTH.handGather,
      packed: 0,
      stored: HEARTH.handGather,
    });
    expect(state.stock.wood).toBe(HEARTH.handGather);
    expect(node.amount).toBe(full - HEARTH.handGather);
    while (gatherByHand(state, node.id).ok) {}
    expect(node.amount).toBe(0);
    expect(gatherByHand(state, node.id)).toMatchObject({ ok: false, reason: 'no.nothingToGather' });
    expect(gatherByHand(state, 999)).toMatchObject({ ok: false, reason: 'no.unknown' });
    days(state, 1);
    expect(node.amount).toBeGreaterThan(0);
    days(state, 5);
    expect(node.amount).toBe(node.max);
    expect(auditBooks(state)).toEqual([]);
  });

  it('brings loot straight into the store, in whole goods', () => {
    const state = home([]);
    addLoot(state, { wood: 3.9, ore: 0, stone: -2 });
    expect(state.stock).toMatchObject({ wood: 3, ore: 0, stone: 0 });
    expect(auditBooks(state)).toEqual([]);
  });
});
