/**
 * The lock's wave (traversal §3.5): a band of the channel that fills on a beat. It pushes and
 * soaks whoever stands in it, the Hollows too, and puts a cold wick out for a while. It never
 * hurts; a sidestep through it stays dry.
 */
import { emit, isLive, pushHollow, pushTraveller, soakHollow } from '../core';
import { pointInShape } from '../geom';
import { TRAVERSAL } from '../traversal';
import type { PulseHooks } from './kinds';

export const wavePulse: PulseHooks = {
  harm: false,
  onLand(s, _index, def) {
    const sh = def.shape;
    if (sh.kind !== 'band') return false;
    const r = TRAVERSAL.wave;
    for (const h of s.hollows) {
      if (!isLive(h) || h.boss || !pointInShape(sh, h.x, h.y, h.radius)) continue;
      if (h.kind === 'wick') {
        soakHollow(s, h, r.wick);
        continue;
      }
      if (h.kind === 'flit') continue; // Overhead.
      if (h.state !== 'attack') pushHollow(h, sh.dx, sh.dy, r.push);
      soakHollow(s, h, r.soak);
    }
    const t = s.traveller;
    if (s.status !== 'active' && s.status !== 'cleared') return false;
    if (!pointInShape(sh, t.x, t.y)) return false;
    if (t.invulnerable > 0) return false;
    pushTraveller(s, sh.dx, sh.dy, r.push);
    t.soaked = Math.max(t.soaked, r.soak);
    t.burning = 0;
    emit(s, { type: 'status', target: 'traveller', status: 'soaked', seconds: r.soak });
    return true;
  },
};
