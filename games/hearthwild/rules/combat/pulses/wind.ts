/**
 * A wind lane (traversal §3.2): while it blows it carries whoever walks in it along the lane.
 * It never hurts. A sidestep or a Gale Step is not carried: that is how a headwind is crossed
 * in one go; waiting for the lull is the other way.
 */
import { resolveBody } from '../core';
import { pointInShape } from '../geom';
import { TRAVERSAL } from '../traversal';
import type { PulseHooks } from './kinds';

export const windPulse: PulseHooks = {
  harm: false,
  whileOn(s, _index, def, _st, dt) {
    const sh = def.shape;
    if (sh.kind !== 'band') return;
    const r = TRAVERSAL.wind;
    const t = s.traveller;
    if (
      (s.status === 'active' || s.status === 'cleared') &&
      t.sidestepT <= 0 &&
      t.dashT <= 0 &&
      pointInShape(sh, t.x, t.y)
    ) {
      t.x += sh.dx * r.traveller * dt;
      t.y += sh.dy * r.traveller * dt;
      resolveBody(s, t);
    }
    for (const h of s.hollows) {
      if (h.broken || h.boss || h.kind === 'wick' || h.state === 'attack') continue;
      if (h.state === 'still' || h.state === 'kneel' || h.state === 'warmed') continue;
      if (!pointInShape(sh, h.x, h.y)) continue;
      const pace = h.kind === 'flit' ? r.flit : r.hollow;
      // (The Hollows are put back on the ground by their own step, which comes next.)
      h.x += sh.dx * pace * dt;
      h.y += sh.dy * pace * dt;
    }
  },
};
