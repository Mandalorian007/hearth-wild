import { describe, expect, it } from 'vitest';
import type { StageDef } from '../../content/regions';
import { box, carve } from '../../content/regions/kit';
import { beforeLight, GATES, ORDER_LINE, orderHint, stoneInTurn, wrongTries } from './gates';
import { createCombat } from './sim';
import { arena, kit, ofType, run } from './testkit';
import { gateLit, lightStone } from './traversal';
import type { CombatState } from './types';

/** A room with three ring stones and a door that wants them in order; the exit is beyond. */
const ROOM: Partial<StageDef> = {
  start: { x: 400, y: 850 },
  walls: carve(3000, 1700, [
    box(0, 0, 1400, 1700),
    box(1400, 730, 1460, 970),
    box(1460, 0, 3000, 1700),
  ]),
  stones: [
    { id: 'one', x: 1200, y: 300, skin: 'ring', order: 1 },
    { id: 'two', x: 600, y: 1400, skin: 'ring', order: 2 },
    { id: 'three', x: 1200, y: 1400, skin: 'ring', order: 3 },
    { id: 'free', x: 300, y: 300, skin: 'ring' },
  ],
  gates: [
    { id: 'door', wall: box(1400, 730, 1460, 970), stones: ['one', 'two', 'three'], inOrder: true },
  ],
};

function room(): CombatState {
  const s = createCombat(arena('ringworks', ROOM), kit(), 7);
  s.twist = null;
  return s;
}

const lit = (s: CombatState) => s.stones.map((st) => (st.lit ? 1 : 0)).join('');

describe('an ordered gate', () => {
  it('opens when its stones are lit one, two, three', () => {
    const s = room();
    for (const i of [0, 1, 2]) {
      expect(stoneInTurn(s, i)).toBe(true);
      lightStone(s, i);
    }
    expect(lit(s)).toBe('1110');
    expect(gateLit(s, 0)).toBe(3);
    const ev = run(s, 1.5);
    expect(ofType(ev, 'gateOpened')).toHaveLength(1);
    expect(ofType(ev, 'hint')).toHaveLength(0);
  });

  it('a stone lit out of turn puts that gate’s stones out, costs nothing, and says why', () => {
    const s = room();
    const t = s.traveller;
    lightStone(s, 0);
    expect(stoneInTurn(s, 2)).toBe(false);
    lightStone(s, 2);
    expect(lit(s)).toBe('0000');
    expect(wrongTries(s, 0)).toBe(1);
    expect(s.events.filter((e) => e.type === 'hint')[0]).toMatchObject({ id: ORDER_LINE });
    expect(t.flame).toBe(t.maxFlame);
    expect(s.gates[0]!.opening).toBe(false);
    // And it can be begun again, as often as it takes.
    for (const i of [0, 1, 2]) lightStone(s, i);
    expect(lit(s)).toBe('1110');
  });

  it('a stone of no ordered gate lights whenever it likes and is never put out', () => {
    const s = room();
    lightStone(s, 3);
    lightStone(s, 1);
    expect(lit(s)).toBe('0001');
    expect(stoneInTurn(s, 3)).toBe(true);
    expect(beforeLight(s, 3)).toBe(true);
  });

  it('after two wrong tries the next right stone beats gold, and only that one', () => {
    const s = room();
    lightStone(s, 1);
    expect(orderHint(s, 0)).toBe(false);
    lightStone(s, 2);
    expect(wrongTries(s, 0)).toBe(GATES.hintAfter);
    expect([0, 1, 2, 3].map((i) => orderHint(s, i))).toEqual([true, false, false, false]);
    lightStone(s, 0);
    expect([0, 1, 2, 3].map((i) => orderHint(s, i))).toEqual([false, true, false, false]);
    lightStone(s, 1);
    lightStone(s, 2);
    expect([0, 1, 2, 3].map((i) => orderHint(s, i))).toEqual([false, false, false, false]);
    expect(lit(s)).toBe('1110');
  });

  it('the marker points at the stone whose turn it is, never at the nearest', () => {
    const s = room();
    // Stand beside the second stone: the marker still wants the first.
    s.traveller.x = 600;
    s.traveller.y = 1300;
    run(s, 0.1);
    expect(s.objective).toMatchObject({ id: 'lightWay', lit: 0, of: 3 });
    expect(s.pathMarker).toMatchObject({ x: 1200, y: 300 });
    lightStone(s, 0);
    run(s, 0.1);
    expect(s.objective).toMatchObject({ id: 'lightWay', lit: 1, of: 3 });
    expect(s.pathMarker).toMatchObject({ x: 600, y: 1400 });
  });
});
