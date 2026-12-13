/**
 * Ordered gates (traversal §3.3): a gate marked `inOrder` wants its stones lit one, two,
 * three (`StoneDef.order`). A stone lit out of turn puts that gate's stones out and costs
 * nothing; after two wrong tries the next right stone beats gold (`orderHint`), and the page
 * says the rule each time (`ORDER_LINE`).
 *
 * `lightStone` asks `beforeLight` as a stone is about to light; the marker and the bot ask
 * `stoneInTurn`, so neither ever points at a stone that would not help.
 *
 * No state of its own: the count of wrong tries rides on the gate's last stone, which is never
 * lit before the gate opens (`litAt` = -1 - tries while it is dark).
 */
import { emit } from './core';
import { earthBolt } from './pulses/bolt';
import type { CombatState } from './types';

export const GATES = {
  /** Wrong tries before the next right stone beats gold. */
  hintAfter: 2,
} as const;

/** Said (as a `hint` event) each time a stone is lit out of turn. */
export const ORDER_LINE = 'expedition.order.wrong';

/** The ordered gate that wants stone `index` in its turn, or -1. */
function orderedGate(s: CombatState, index: number): number {
  const def = s.stage.stones?.[index];
  const gates = s.stage.gates;
  if (!def || def.order === undefined || !gates) return -1;
  for (let g = 0; g < gates.length; g++) {
    if (gates[g]!.inOrder && gates[g]!.stones.includes(def.id)) return g;
  }
  return -1;
}

/** How many of this gate's stones burn, and which stone (index) is its last in order. */
function litOf(s: CombatState, gate: number): number {
  const ids = s.stage.gates![gate]!.stones;
  const stones = s.stage.stones ?? [];
  let lit = 0;
  for (let i = 0; i < stones.length; i++) {
    if (s.stones[i]!.lit && ids.includes(stones[i]!.id)) lit += 1;
  }
  return lit;
}

function lastOf(s: CombatState, gate: number): number {
  const ids = s.stage.gates![gate]!.stones;
  const stones = s.stage.stones ?? [];
  let last = -1;
  let order = 0;
  for (let i = 0; i < stones.length; i++) {
    const o = stones[i]!.order ?? 0;
    if (o > order && ids.includes(stones[i]!.id)) {
      order = o;
      last = i;
    }
  }
  return last;
}

/** Wrong tries made at this gate so far. */
export function wrongTries(s: CombatState, gate: number): number {
  const last = lastOf(s, gate);
  const st = last >= 0 ? s.stones[last] : undefined;
  return st && !st.lit ? Math.max(0, -1 - st.litAt) : 0;
}

/**
 * True unless stone `index` belongs to an ordered gate and it is not its turn: that is, true
 * for every stone that would help if it were lit now.
 */
export function stoneInTurn(s: CombatState, index: number): boolean {
  const g = orderedGate(s, index);
  if (g < 0) return true;
  if (s.gates[g]!.opening || s.gates[g]!.open >= 1) return true;
  return s.stage.stones![index]!.order === litOf(s, g) + 1;
}

/** True when this dark stone should beat gold: it is the right one, after two wrong tries. */
export function orderHint(s: CombatState, index: number): boolean {
  const g = orderedGate(s, index);
  if (g < 0 || s.stones[index]!.lit) return false;
  return wrongTries(s, g) >= GATES.hintAfter && stoneInTurn(s, index);
}

/**
 * A stone is about to light. False if it was out of turn: its gate's stones go out, nothing
 * is lost, and the page says why. Also earths whatever its pulse was building.
 */
export function beforeLight(s: CombatState, index: number): boolean {
  const def = s.stage.stones![index]!;
  if (!stoneInTurn(s, index)) {
    const g = orderedGate(s, index);
    const tries = wrongTries(s, g) + 1;
    const ids = s.stage.gates![g]!.stones;
    const stones = s.stage.stones!;
    for (let i = 0; i < stones.length; i++) {
      if (!ids.includes(stones[i]!.id)) continue;
      s.stones[i]!.lit = false;
      s.stones[i]!.litAt = -1;
    }
    const last = lastOf(s, g);
    if (last >= 0) s.stones[last]!.litAt = -1 - tries;
    emit(s, { type: 'hint', id: ORDER_LINE });
    return false;
  }
  if (def.pulse) earthBolt(s, def.pulse);
  return true;
}
