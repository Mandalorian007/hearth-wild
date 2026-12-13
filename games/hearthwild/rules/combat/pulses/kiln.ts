/**
 * The turning kiln (traversal §3.5): a cone of breath that goes round and round and never
 * rests. In it, flame goes on a half-second tick and a Hollow burns. It reaches less far than
 * its yard is wide, and it turns slower the nearer you stand, so the answer is to go round with
 * it and close in. A tick of fire undoes a hold, so the plate at its foot can only be held
 * while the breath is somewhere else; holding it banks the kiln for good (`StoneDef.pulse`).
 *
 * Authored with `warn: 0` and `on` = `period` = one full turn: it is always on. (With a `warn`
 * and a shorter `on` it rests between breaths, and a frost cone shows where the next begins.)
 * `a` is where
 * the breath points now (the scene reads it), `b` the flame it has taken.
 */
import { addTelegraph, emit } from '../core';
import type { ConeShape } from '../geom';
import type { PulseHooks } from './kinds';
import { STONE_FIRE } from './stone';
import { burnIn } from './vent';

const TURN = Math.PI * 2;
/** The breath is heard this often (the scene pans it with the cone). */
const BREATH = 2;
/** Seconds of its turning that count as harm to come, for whoever reads the ground. */
const LEAD = 0.5;
/** Scratch: the breath as it is this sub-step. */
const BREATH_CONE: ConeShape = { kind: 'cone', x: 0, y: 0, dir: 0, half: 0, r: 0 };

export const kilnPulse: PulseHooks = {
  harm: true,
  // A kiln that rests between breaths (a hall's, not a yard's) shows where the next one starts.
  onWarn(s, _index, def, st) {
    const sh = def.shape;
    if (sh.kind !== 'cone' || def.warn <= 0 || s.status !== 'active') return;
    const turn = def.turn ?? Math.PI / 4;
    st.a = (sh.dir + turn * Math.max(0, s.time + def.warn - def.offset)) % TURN;
    addTelegraph(s, {
      attack: 'boulder',
      owners: [],
      shape: { kind: 'cone', x: sh.x, y: sh.y, dir: st.a, half: sh.half, r: sh.r },
      duration: def.warn,
      damage: 0,
      heavy: true,
    });
  },
  whileOn(s, index, def, st, dt) {
    const sh = def.shape;
    // A freed glade is quiet: the kilns bank themselves once the last pack is finished.
    if (sh.kind !== 'cone' || s.status !== 'active') return;
    const turn = def.turn ?? Math.PI / 4;
    const time = Math.max(0, s.time - def.offset);
    st.a = (sh.dir + turn * time) % TURN;
    // What anything that reads the ground is told: the breath, and where it will be in the next
    // `LEAD` seconds (never armed: the ticks are counted here, under the stage's cap).
    const lead = (turn * LEAD) / 2;
    let seen: ConeShape | null = null;
    for (const hz of s.hazards) {
      const c = hz.shape;
      if (hz.kind !== 'burning' || c.kind !== 'cone' || c.x !== sh.x || c.y !== sh.y) continue;
      hz.ttl = 0.25;
      seen = c;
      break;
    }
    if (!seen) {
      seen = { kind: 'cone', x: sh.x, y: sh.y, dir: 0, half: sh.half + Math.abs(lead), r: sh.r };
      s.hazards.push({
        id: s.nextId++,
        kind: 'burning',
        shape: seen,
        armIn: 1e9,
        ttl: 0.25,
        damage: 0,
        tick: 0,
        hold: 0,
        friendly: false,
      });
    }
    seen.dir = st.a + lead;
    BREATH_CONE.x = sh.x;
    BREATH_CONE.y = sh.y;
    BREATH_CONE.dir = st.a;
    BREATH_CONE.half = sh.half;
    BREATH_CONE.r = sh.r;
    const cone = BREATH_CONE;
    const tick = STONE_FIRE.burn.tick;
    if (Math.floor(time / tick) !== Math.floor((time - dt) / tick)) {
      if (burnIn(s, cone, st))
        emit(s, { type: 'pulseLand', pulse: index, kind: 'kiln', hit: true });
    }
    if (Math.floor(time / BREATH) !== Math.floor((time - dt) / BREATH)) {
      emit(s, { type: 'pulseWarn', pulse: index, kind: 'kiln' });
    }
  },
};
