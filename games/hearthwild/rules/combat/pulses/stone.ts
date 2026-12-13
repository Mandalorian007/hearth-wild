/**
 * Falling stone (traversal §3.5): a circle of the road a stone comes down on, on a beat. The
 * frost ring is the whole of it: whoever stands inside when it lands is struck, the traveller
 * for flame and a Hollow for more, and a plated Hollow loses its plate. The rubble that lies
 * for the `on` seconds is a picture: it stops nobody.
 *
 * Also here, because the three skins of stone and fire share it: the cap on what the road
 * itself may take from the lantern in one stage (D-055).
 */
import { addTelegraph, damageHollow, damageTraveller, emit, isLive } from '../core';
import { pointInShape } from '../geom';
import type { CombatState } from '../types';
import type { PulseHooks } from './kinds';

export const STONE_FIRE = {
  /** Flame a stage's stone, vents and kilns may take between them. After that they are spent. */
  cap: 30,
  stone: {
    flame: 10,
    hollow: 20,
  },
  /** Vent and kiln: flame each tick, seconds a tick, seconds a Hollow goes on burning. */
  burn: {
    flame: 3,
    tick: 0.5,
    hollow: 3,
    alight: 1.5,
  },
} as const;

/** Flame the pulses of this stage may still take (each skin keeps what it took in `b`). */
export function pulseFlameLeft(s: CombatState): number {
  let took = 0;
  for (const p of s.pulses) took += p.b;
  return Math.max(0, STONE_FIRE.cap - took);
}

export const stonePulse: PulseHooks = {
  harm: true,
  onWarn(s, _index, def) {
    // A freed glade is quiet: nothing falls once the last pack is finished.
    if (s.status !== 'active') return;
    // The frost ring and the bot's dodge; the blow itself is `onLand`, so the cap holds.
    addTelegraph(s, {
      attack: 'boulder',
      owners: [],
      shape: def.shape,
      duration: def.warn,
      damage: 0,
      heavy: true,
    });
  },
  onLand(s, _index, def, st) {
    if (s.status !== 'active') return false;
    const sh = def.shape;
    const r = STONE_FIRE.stone;
    for (const h of s.hollows) {
      if (!isLive(h) || h.boss || h.companion) continue;
      if (!pointInShape(sh, h.x, h.y, h.radius * 0.5)) continue;
      if (h.plated) {
        h.plated = false;
        emit(s, { type: 'plateCracked', id: h.id });
      }
      damageHollow(s, h, r.hollow, 'burning');
    }
    const t = s.traveller;
    if (!pointInShape(sh, t.x, t.y)) return false;
    const flame = Math.min(r.flame, pulseFlameLeft(s));
    if (flame <= 0) return false;
    if (!damageTraveller(s, flame, 'boulder')) return false;
    st.b += flame;
    return true;
  },
};
