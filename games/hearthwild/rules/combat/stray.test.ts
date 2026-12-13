import { describe, expect, it } from 'vitest';
import type { StageDef } from '../../content/regions';
import { createCombat } from './sim';
import { createStray, STRAY } from './stray';
import { arena, dummy, kit, ofType, run } from './testkit';
import { lightStone } from './traversal';
import type { CombatState } from './types';

/** A dark field with four lamps in a row, the first lit, and a moth beside it. */
const DARK: Partial<StageDef> = {
  start: { x: 300, y: 850 },
  murk: [{ x: 0, y: 0, w: 3000, h: 1700 }],
  stones: [
    { id: 'a', x: 400, y: 850, skin: 'field', lit: true },
    { id: 'b', x: 800, y: 850, skin: 'field' },
    { id: 'c', x: 1200, y: 850, skin: 'field' },
    { id: 'home', x: 1600, y: 850, skin: 'field' },
  ],
  stray: { x: 440, y: 860, homeStone: 'home', light: 4 },
};

function dark(over: Partial<StageDef> = {}): CombatState {
  const s = createCombat(arena('stormfield', { ...DARK, ...over }), kit(), 7);
  s.twist = null;
  return s;
}

const near = (s: CombatState, x: number, y: number) => Math.hypot(s.stray!.x - x, s.stray!.y - y);

describe('the stray', () => {
  it('is only where a stage has one', () => {
    expect(createStray(arena())).toBeNull();
    expect(dark().stray).toMatchObject({ x: 440, y: 860 });
  });

  it('stays by its lamp when the traveller walks on into the dark', () => {
    const s = dark();
    run(s, 2, { moveX: 1 });
    expect(s.traveller.x).toBeGreaterThan(800);
    expect(near(s, 400, 850)).toBeLessThan(260);
    expect(s.stray!.mood).toBe(0);
  });

  it('flies to a newly lit lamp at 300 px/s and waits there', () => {
    const s = dark();
    s.traveller.x = 2000;
    run(s, 0.5);
    lightStone(s, 1);
    run(s, 0.5);
    expect(s.stray!.mood).toBe(1);
    expect(s.stray!.flying).toBe(true);
    // Half a second at 300 px/s.
    expect(s.stray!.x - 440).toBeGreaterThan(120);
    expect(s.stray!.x - 440).toBeLessThanOrEqual(STRAY.speed * 0.5 + 1);
    run(s, 2);
    expect(near(s, 800, 850)).toBeLessThan(60);
    // Landed: wings shut, waiting for the next lamp.
    expect(s.stray!.mood).toBe(0);
    expect(s.stray!.flying).toBe(false);
  });

  it('chirps as it opens its wings to go', () => {
    const s = dark();
    s.traveller.x = 2000;
    run(s, 2);
    lightStone(s, 1);
    expect(ofType(run(s, 0.2), 'stray').map((e) => e.what)).toEqual(['follow']);
  });

  it('comes down the line lamp by lamp whatever order they were lit in, and passes a dark one', () => {
    const s = dark();
    lightStone(s, 2);
    run(s, 4);
    expect(near(s, 1200, 850)).toBeLessThan(60);
  });

  it('will not fly to a lamp more than 900 px off', () => {
    const s = dark();
    lightStone(s, 3);
    run(s, 4);
    expect(near(s, 400, 850)).toBeLessThan(60);
  });

  it('hides while a Hollow is within 320 px of it, and nothing hurts it', () => {
    const s = dark();
    s.traveller.x = 2000;
    run(s, 0.5);
    const at = { x: s.stray!.x, y: s.stray!.y };
    const h = dummy(s, 0, 0);
    h.x = at.x + 300;
    h.y = at.y;
    lightStone(s, 1);
    const ev = run(s, 2);
    expect(s.stray!.mood).toBe(0);
    expect(s.stray).toMatchObject(at);
    expect(ofType(ev, 'stray').map((e) => e.what)).toContain('hide');
    // The Hollow goes: it comes on.
    h.x = at.x + 2000;
    run(s, 3);
    expect(near(s, 800, 850)).toBeLessThan(60);
  });

  it('with no lamp to go to it keeps the traveller company over lit ground, and stops at the dark', () => {
    const s = dark({ stones: DARK.stones!.slice(0, 1), stray: { ...DARK.stray!, homeStone: 'a' } });
    run(s, 0.4, { moveY: 1 });
    // Still in the lamp's light (240): the moth has come along, a little behind.
    expect(s.stray!.mood).toBe(1);
    const gap = near(s, s.traveller.x, s.traveller.y);
    expect(gap).toBeLessThanOrEqual(STRAY.follow);
    run(s, 3, { moveY: 1 });
    expect(Math.hypot(s.stray!.x - 400, s.stray!.y - 850)).toBeLessThanOrEqual(240 + 1);
    expect(s.stray!.mood).toBe(0);
  });

  it('home, the glade cleared: 4 Light and every lamp flares', () => {
    const s = dark();
    const light = s.traveller.light;
    for (const i of [1, 2]) lightStone(s, i);
    run(s, 4);
    lightStone(s, 3);
    run(s, 2);
    expect(near(s, 1600, 850)).toBeLessThan(STRAY.home);
    // Not yet: the glade is not cleared.
    expect(s.stray!.mood).not.toBe(2);
    expect(s.traveller.light).toBe(light);
    s.stones[1]!.lit = false;
    s.status = 'cleared';
    const ev = run(s, 0.2);
    expect(ofType(ev, 'stray').map((e) => e.what)).toContain('home');
    expect(ofType(ev, 'lightReturned')[0]).toMatchObject({ light: 4, flame: 0 });
    expect(s.traveller.light).toBe(light + 4);
    expect(s.stones.every((st) => st.lit)).toBe(true);
    expect(s.stray!.mood).toBe(2);
    // Once.
    run(s, 2);
    expect(s.traveller.light).toBe(light + 4);
  });

  it('left behind, nothing is given and nothing is lost', () => {
    const s = dark();
    const t = s.traveller;
    const light = t.light;
    s.status = 'cleared';
    const ev = run(s, 3, { moveX: 1 });
    expect(t.light).toBe(light);
    expect(ofType(ev, 'stray').some((e) => e.what === 'home')).toBe(false);
    expect(s.stray!.mood).not.toBe(2);
  });

  it('is deterministic: same seed, same moth', () => {
    const a = dark();
    const b = dark();
    for (const s of [a, b]) {
      lightStone(s, 1);
      run(s, 1.3, { moveX: 1 });
    }
    expect(a.stray).toEqual(b.stray);
  });
});
