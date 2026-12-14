import { describe, expect, it } from 'vitest';
import { RESOURCES } from '../types';
import { setPin } from './actions';
import { carryToStore, oneGardenBed } from './migrate';
import { simulateAway } from './report';
import { auditBooks, build, days, home, nestAll, run } from './testkit';
import type { HearthState } from './types';

const none = () => Object.fromEntries(RESOURCES.map((r) => [r, 0]));

/**
 * A hearth as version 1 saved it: goods waiting at two buildings, a load in Twigjack's arms,
 * Twigjack pinned to hauling, food in the pack, and the old `taken` tally.
 */
function oldSave(): Record<string, unknown> {
  const state = home(['twigjack', 'tumblemoss'], { berries: 12, wood: 5, tonics: 1 });
  nestAll(state);
  build(state, 'sawmill');
  build(state, 'gardenBed');
  days(state, 1);
  const raw = JSON.parse(JSON.stringify(state));
  for (const b of raw.buildings) {
    delete b.cold;
    b.waiting = none();
  }
  raw.buildings.find((b: { kind: string }) => b.kind === 'sawmill').waiting.wood = 9;
  raw.buildings.find((b: { kind: string }) => b.kind === 'gardenBed').waiting.berries = 4;
  // Old books: what was made and not yet taken waits at the building or is in a keeper's arms.
  raw.tally.made.wood += 9 + 3;
  raw.tally.made.berries += 4;
  raw.tally.taken = { ...none(), wood: 3 };
  for (const k of raw.keepers) k.haul = null;
  const twig = raw.keepers[0];
  twig.pin = 'hauling';
  twig.job = 'hauling';
  twig.activity = 'work';
  twig.haul = { site: 2, phase: 'back', t: 4, load: { ...none(), wood: 3 } };
  raw.pack = { berries: 3, tonics: 2 };
  return raw;
}

describe('old saves (D-055)', () => {
  it('moves goods waiting at buildings, in a keeper’s arms and in the pack into the store', () => {
    const old = oldSave();
    const stock = old.stock as Record<string, number>;
    const before = { ...stock };
    const state = carryToStore(old) as HearthState;
    expect(state.stock.wood).toBe(before.wood! + 9 + 3);
    expect(state.stock.berries).toBe(before.berries! + 4 + 3);
    expect(state.stock.tonics).toBe(before.tonics! + 2);
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    for (const b of state.buildings) {
      expect('waiting' in b).toBe(false);
      expect(b.cold).toEqual([0, 0]);
    }
    for (const k of state.keepers) expect('haul' in k).toBe(false);
    expect(state.keepers[0]).toMatchObject({ pin: null, job: null, activity: 'idle' });
    expect('taken' in state.tally).toBe(false);
    expect(auditBooks(state)).toEqual([]);
    // The save it was given is not touched.
    expect(old.pack).toEqual({ berries: 3, tonics: 2 });
  });

  it('leaves the pack alone while the traveller is on the road', () => {
    const state = carryToStore(oldSave(), false) as HearthState;
    expect(state.pack).toEqual({ berries: 3, tonics: 2 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('gives a hearth that plays on: days pass, goods are made, the books balance', () => {
    const state = carryToStore(oldSave()) as HearthState;
    const wood = state.stock.wood;
    expect(setPin(state, 'twigjack', 'lumber').ok).toBe(true);
    const report = simulateAway(state, 2);
    expect(report.lines.length).toBeGreaterThan(0);
    expect(state.stock.wood).toBeGreaterThan(wood);
    expect(auditBooks(state)).toEqual([]);
  });

  it('changes nothing in a hearth that is already new, and is safe on anything', () => {
    const state = home(['twigjack'], { berries: 12 });
    nestAll(state);
    build(state, 'sawmill');
    days(state, 2);
    expect(carryToStore(state)).toEqual(state);
    const once = carryToStore(oldSave());
    expect(carryToStore(once)).toEqual(once);
    expect(carryToStore(null)).toBeNull();
    expect(carryToStore('x')).toBe('x');
    expect(carryToStore({ day: 3 })).toEqual({ day: 3 });
  });
});

type RawBed = Record<string, unknown> & { uid: number; x: number; level: number };

/**
 * A hearth as it was saved when up to three beds could stand: `n` garden beds side by side,
 * the first one raised by the rules, the others copies of it (the rules no longer place them).
 */
function bedsSave(n: number): { raw: Record<string, unknown>; beds: RawBed[] } {
  const state = home(['twigjack', 'tumblemoss', 'pailican'], { berries: 30, wood: 5 });
  nestAll(state);
  build(state, 'sawmill');
  const first = build(state, 'gardenBed', { x: 2, y: 2 });
  days(state, 1);
  const raw = JSON.parse(JSON.stringify(state));
  const beds: RawBed[] = [raw.buildings.find((b: RawBed) => b.uid === first.uid)];
  for (let i = 1; i < n; i++) {
    const copy = { ...beds[0]!, uid: raw.nextUid++, x: beds[0]!.x + i * 3, acc: [0, 0] };
    raw.buildings.push(copy);
    beds.push(copy);
  }
  return { raw, beds };
}

const bedsOf = (state: HearthState) => state.buildings.filter((b) => b.kind === 'gardenBed');

describe('old saves with more than one garden bed (one-garden)', () => {
  it('leaves a hearth with one bed, or none, as it is', () => {
    const { raw } = bedsSave(1);
    expect(oneGardenBed(raw)).toBe(raw);
    const none = home(['twigjack']);
    expect(oneGardenBed(none)).toBe(none);
    // One bed part-way to its next level keeps building it.
    const { raw: mid, beds } = bedsSave(1);
    beds[0]!.upgrading = true;
    beds[0]!.progress = 12;
    const state = oneGardenBed(mid) as HearthState;
    expect(bedsOf(state)[0]).toMatchObject({ level: 1, upgrading: true, progress: 12 });
    expect(oneGardenBed(null)).toBeNull();
    expect(oneGardenBed('x')).toBe('x');
    expect(oneGardenBed({ day: 3 })).toEqual({ day: 3 });
  });

  it('makes two beds one bed at level 2, where the first stood, and frees the other cells', () => {
    const { raw, beds } = bedsSave(2);
    const before = JSON.stringify(raw);
    const state = oneGardenBed(raw) as HearthState;
    const [bed, ...rest] = bedsOf(state);
    expect(rest).toEqual([]);
    expect(bed).toMatchObject({ uid: beds[0]!.uid, x: 2, y: 2, level: 2, built: true });
    expect(bed!.upgrading).toBe(false);
    expect(state.buildings.some((b) => b.uid === beds[1]!.uid)).toBe(false);
    expect(state.buildings.length).toBe((raw.buildings as unknown[]).length - 1);
    expect(state.stock).toEqual(raw.stock);
    expect(auditBooks(state)).toEqual([]);
    // The save it was given is not touched, and a second pass changes nothing.
    expect(JSON.stringify(raw)).toBe(before);
    expect(oneGardenBed(state)).toBe(state);
  });

  it('makes three beds one bed at level 3, and never lowers the level it had', () => {
    const three = bedsSave(3);
    expect(bedsOf(oneGardenBed(three.raw) as HearthState)).toMatchObject([
      { uid: three.beds[0]!.uid, level: 3 },
    ]);
    // Two beds, the first built up: 1.5 + 1 is more than level 2 bears, so level 3.
    const two = bedsSave(2);
    two.beds[0]!.level = 2;
    expect(bedsOf(oneGardenBed(two.raw) as HearthState)).toMatchObject([{ level: 3 }]);
    // A hand-made save whose first bed is already level 3 keeps it.
    const high = bedsSave(2);
    high.beds[0]!.level = 3;
    expect(bedsOf(oneGardenBed(high.raw) as HearthState)).toMatchObject([{ level: 3 }]);
  });

  it('counts a level being built as built, and gives back levels the one bed cannot hold', () => {
    // Bed two is half-way to its old level 2: paid for, so it counts. 1 + 1.5 → level 3.
    const mid = bedsSave(2);
    mid.beds[1]!.upgrading = true;
    mid.beds[1]!.progress = 20;
    const a = oneGardenBed(mid.raw) as HearthState;
    expect(bedsOf(a)).toMatchObject([{ level: 3, upgrading: false, progress: 0 }]);
    expect(a.stock).toEqual(mid.raw.stock);
    // Three beds all at the old level 2 bore 4.5; level 3 bears 3.5. Two old levels come back.
    const full = bedsSave(3);
    for (const b of full.beds) b.level = 2;
    const stock = full.raw.stock as Record<string, number>;
    const b = oneGardenBed(full.raw) as HearthState;
    expect(bedsOf(b)).toMatchObject([{ level: 3 }]);
    expect(b.stock.wood).toBe(stock.wood! + 16);
    expect(b.stock.stone).toBe(stock.stone! + 12);
    expect(b.stock.fibre).toBe(stock.fibre! + 8);
    expect(auditBooks(b)).toEqual([]);
    // The kept bed mid-way itself: its level counts too, and it is not left building.
    const own = bedsSave(3);
    own.beds[0]!.upgrading = true;
    own.beds[0]!.progress = 30;
    expect(bedsOf(oneGardenBed(own.raw) as HearthState)).toMatchObject([
      { level: 3, upgrading: false, progress: 0 },
    ]);
  });

  it('takes back a bed that was still a plan: what was paid returns to the store', () => {
    const { raw, beds } = bedsSave(2);
    Object.assign(beds[1]!, { built: false, progress: 3, paid: { wood: 6, fibre: 4 } });
    const stock = raw.stock as Record<string, number>;
    const state = oneGardenBed(raw) as HearthState;
    expect(bedsOf(state)).toMatchObject([{ uid: beds[0]!.uid, level: 1, built: true }]);
    expect(state.stock.wood).toBe(stock.wood! + 6);
    expect(state.stock.fibre).toBe(stock.fibre! + 4);
    expect(auditBooks(state)).toEqual([]);
    // The standing bed is the one kept even when the plan was placed first.
    const swap = bedsSave(2);
    Object.assign(swap.beds[0]!, { built: false, paid: { wood: 6 } });
    expect(bedsOf(oneGardenBed(swap.raw) as HearthState)).toMatchObject([
      { uid: swap.beds[1]!.uid, built: true, level: 1 },
    ]);
    // Two plans, none raised: the first stays a plan, the other is refunded.
    const plans = bedsSave(2);
    for (const b of plans.beds) Object.assign(b, { built: false, paid: { wood: 2 } });
    const wood = (plans.raw.stock as Record<string, number>).wood!;
    const c = oneGardenBed(plans.raw) as HearthState;
    expect(bedsOf(c)).toMatchObject([{ uid: plans.beds[0]!.uid, built: false, level: 1 }]);
    expect(c.stock.wood).toBe(wood + 2);
  });

  it('loses no goods: waiting goods, part-grown berries and a Hollow’s cold are carried', () => {
    const { raw, beds } = bedsSave(3);
    beds[0]!.acc = [0.5, 0];
    beds[1]!.acc = [0.75, 0];
    beds[2]!.acc = [0.5, 0];
    beds[1]!.waiting = { ...none(), berries: 5 };
    beds[2]!.cold = [2, 0];
    (raw.tally as { made: Record<string, number> }).made.berries! += 5;
    const stock = raw.stock as Record<string, number>;
    const state = oneGardenBed(raw) as HearthState;
    const bed = bedsOf(state)[0]!;
    // 5 waiting and one whole berry of the 1.75 part-grown; the 0.75 left stays in the bed.
    expect(state.stock.berries).toBe(stock.berries! + 5 + 1);
    expect(bed.acc).toEqual([0.75, 0]);
    expect(bed.cold).toEqual([2, 0]);
    expect('waiting' in bed).toBe(false);
    expect(auditBooks(state)).toEqual([]);
  });

  it('sends keepers, a load and a Hollow at a removed bed somewhere that still stands', () => {
    const { raw, beds } = bedsSave(3);
    const keepers = raw.keepers as Record<string, unknown>[];
    const gone = beds[2]!.uid;
    Object.assign(keepers[1]!, {
      activity: 'work',
      job: 'planting',
      site: gone,
      target: { place: 'worksite', uid: gone },
    });
    Object.assign(keepers[2]!, { site: -1, target: { place: 'worksite', uid: beds[1]!.uid } });
    keepers[0]!.haul = { site: gone, phase: 'back', t: 1, load: { ...none(), berries: 2 } };
    raw.hollow = { outcome: 'snuffed', target: gone };
    const stock = raw.stock as Record<string, number>;
    const state = oneGardenBed(raw) as HearthState;
    for (const k of state.keepers) {
      expect(k).toMatchObject({ site: -1, job: null, activity: 'idle' });
      expect(k.target).toEqual({ place: 'hearth', uid: -1 });
      expect('haul' in k).toBe(false);
    }
    expect(state.stock.berries).toBe(stock.berries! + 2);
    expect(state.hollow!.target).toBe(beds[0]!.uid);
    const uids = new Set(state.buildings.map((b) => b.uid));
    for (const k of state.keepers) expect(k.site === -1 || uids.has(k.site)).toBe(true);
  });

  it('gives a hearth that plays on, and whose bed bears as much as the beds did', () => {
    const { raw } = bedsSave(3);
    const state = oneGardenBed(carryToStore(raw)) as HearthState;
    expect(setPin(state, 'tumblemoss', 'planting').ok).toBe(true);
    const made = state.tally.made.berries;
    run(state, 5);
    days(state, 2);
    // Three beds bore 3 x 4 a work day; level 3 bears 3.5 x 4.
    expect(state.tally.made.berries - made).toBeGreaterThanOrEqual(2 * 12);
    expect(auditBooks(state)).toEqual([]);
  });
});
