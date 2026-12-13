/**
 * The bolt (traversal §3.5, Stormfield): a thin band between two iron rods that cracks on a
 * beat. It takes flame once from whoever stands in it and stops a Hollow where it stands.
 * Lighting the lamp on either rod earths the pair for good (the stone names the pulse:
 * `StoneDef.pulse`), and when the glade is cleared the storm is spent: every pair goes quiet.
 *
 * In the warn it stands in `telegraphs` like any attack, so it is drawn in frost at its true
 * size and the bot steps out of it. The telegraph carries no damage of its own: the crack is
 * dealt here, so the flame a stage's bolts may take can be capped.
 *
 * `PulseState.a` is the flame this pair has taken; `b` is the id of its telegraph while one
 * stands (0 otherwise).
 */
import type { PulseDef } from '../../../content/regions';
import { addTelegraph, damageHollow, damageTraveller, emit, isLive, staggerHollow } from '../core';
import { pointInShape } from '../geom';
import type { CombatState, PulseState } from '../types';
import type { PulseHooks } from './kinds';

export const BOLT = {
  /** Flame the crack takes from the traveller, once. */
  damage: 12,
  /** What it takes from a Hollow, and how long the Hollow stops. */
  hollow: 12,
  stop: 0.5,
  /** The most flame all the bolts of one stage take: after that they crack and take nothing. */
  cap: 30,
  /** The telegraph outlives the warn by this, so the crack (not the clock) takes it down. */
  slack: 0.25,
} as const;

/** Take this pair's telegraph off the ground, if one stands. True if there was one. */
function lift(s: CombatState, st: PulseState, landed: boolean, hit: boolean): boolean {
  const id = st.b;
  st.b = 0;
  if (id <= 0) return false;
  for (let i = 0; i < s.telegraphs.length; i++) {
    if (s.telegraphs[i]!.id !== id) continue;
    s.telegraphs.splice(i, 1);
    if (landed) emit(s, { type: 'telegraphLand', id, attack: 'bolt', hit });
    else emit(s, { type: 'telegraphCancel', id });
    return true;
  }
  return false;
}

/** Flame the bolts of this stage have taken so far. */
export function boltFlameTaken(s: CombatState): number {
  const defs = s.stage.pulses;
  if (!defs) return 0;
  let sum = 0;
  for (let i = 0; i < defs.length; i++) if (defs[i]!.kind === 'bolt') sum += s.pulses[i]!.a;
  return sum;
}

/**
 * A lamp on one of this pair's rods is being lit: whatever was building fizzles. (The stone
 * itself stops the pulse: `lightStone`.) Called by `gates.ts` as the stone lights.
 */
export function earthBolt(s: CombatState, pulseId: string): void {
  const defs = s.stage.pulses;
  if (!defs) return;
  for (let i = 0; i < defs.length; i++) {
    if (defs[i]!.id === pulseId && defs[i]!.kind === 'bolt') lift(s, s.pulses[i]!, false, false);
  }
}

function spent(s: CombatState): boolean {
  return s.status !== 'active';
}

export const boltPulse: PulseHooks = {
  harm: true,
  onWarn(s, _index, def: PulseDef, st) {
    // The glade is cleared: the storm is spent, and the rods stand quiet from here on.
    if (spent(s)) {
      st.stopped = true;
      return;
    }
    st.b = addTelegraph(s, {
      attack: 'bolt',
      owners: [],
      shape: def.shape,
      duration: def.warn + BOLT.slack,
      damage: 0,
      heavy: false,
    }).id;
  },
  onLand(s, _index, def, st) {
    const sh = def.shape;
    if (spent(s)) {
      lift(s, st, false, false);
      st.stopped = true;
      return false;
    }
    const hollows = s.hollows;
    for (let i = 0; i < hollows.length; i++) {
      const h = hollows[i]!;
      if (!isLive(h) || h.boss || h.companion || h.kind === 'wick') continue;
      if (!pointInShape(sh, h.x, h.y, h.radius)) continue;
      damageHollow(s, h, BOLT.hollow, 'burning');
      staggerHollow(s, h, BOLT.stop);
    }
    const t = s.traveller;
    let hit = false;
    if (pointInShape(sh, t.x, t.y)) {
      const left = BOLT.cap - boltFlameTaken(s);
      const amount = Math.min(BOLT.damage, left);
      if (amount > 0 && damageTraveller(s, amount, 'bolt')) {
        st.a += amount;
        hit = true;
      }
    }
    lift(s, st, true, hit);
    return hit;
  },
};
