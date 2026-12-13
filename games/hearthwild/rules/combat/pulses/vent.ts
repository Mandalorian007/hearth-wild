/**
 * A vent across a stair (traversal §3.5): it hisses, then the ground over it burns for the `on`
 * seconds and rests. Standing in it costs flame on a half-second tick, the first as it lands;
 * a Hollow in it is hurt the same and goes on burning. It never covers a way round, so the
 * answer is the beat: cross while it rests.
 *
 * The burning ground stands in `hazards` (never armed: the ticks are counted here, under the
 * stage's cap) so that it is one more patch of fire to the scene and to anything that reads
 * the ground.
 */
import { addTelegraph, burnHollow, burnTraveller, damageHollow, isLive } from '../core';
import { pointInShape, type Shape } from '../geom';
import type { CombatState } from '../types';
import type { PulseHooks } from './kinds';
import { pulseFlameLeft, STONE_FIRE } from './stone';

/** One tick of fire in `shape`: the traveller (under the cap) and every Hollow. True if it took flame. */
export function burnIn(s: CombatState, shape: Shape, st: { b: number }): boolean {
  const r = STONE_FIRE.burn;
  for (const h of s.hollows) {
    if (!isLive(h) || h.boss || h.companion) continue;
    if (!pointInShape(shape, h.x, h.y, h.radius * 0.5)) continue;
    damageHollow(s, h, r.hollow, 'burning');
    if (isLive(h)) burnHollow(s, h, r.alight);
  }
  const t = s.traveller;
  if (s.status !== 'active' || t.invulnerable > 0) return false;
  if (!pointInShape(shape, t.x, t.y)) return false;
  const flame = Math.min(r.flame, pulseFlameLeft(s));
  if (flame <= 0) return false;
  burnTraveller(s, flame);
  st.b += flame;
  return true;
}

/** Fire on the ground that the bot and the scene can see, and that the pulse itself counts. */
export function showFire(s: CombatState, shape: Shape, seconds: number): void {
  s.hazards.push({
    id: s.nextId++,
    kind: 'burning',
    shape,
    armIn: seconds + 60,
    ttl: seconds,
    damage: 0,
    tick: 0,
    hold: 0,
    friendly: false,
  });
}

export const ventPulse: PulseHooks = {
  harm: true,
  onWarn(s, _index, def) {
    // A freed glade is quiet: the vents rest once the last pack is finished.
    if (s.status !== 'active') return;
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
    st.a = 1e9;
    if (s.status !== 'active') return false;
    showFire(s, def.shape, def.on);
    st.a = STONE_FIRE.burn.tick;
    return burnIn(s, def.shape, st);
  },
  whileOn(s, _index, def, st, dt) {
    st.a -= dt;
    if (st.a > 0 || s.status !== 'active') return;
    st.a += STONE_FIRE.burn.tick;
    burnIn(s, def.shape, st);
  },
};
