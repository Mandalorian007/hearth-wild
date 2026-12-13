/**
 * Ground that does something on a beat (traversal §3.2–3.5): the clock is here and is the same
 * for every skin; what a skin does when it warns, lands and stays on is in its own file.
 *
 * To add a skin: write `pulses/<kind>.ts` exporting a `PulseHooks`, list it below. Nothing
 * else in the rules changes.
 */
import type { PulseDef, PulseKind } from '../../../content/regions';
import { emit } from '../core';
import type { CombatState, PulsePhase } from '../types';
import { boltPulse } from './bolt';
import { kilnPulse } from './kiln';
import type { PulseHooks } from './kinds';
import { stonePulse } from './stone';
import { ventPulse } from './vent';
import { wavePulse } from './wave';
import { windPulse } from './wind';

export type { PulseHooks } from './kinds';

export const PULSE_KINDS: Record<PulseKind, PulseHooks> = {
  wind: windPulse,
  wave: wavePulse,
  stone: stonePulse,
  vent: ventPulse,
  kiln: kilnPulse,
  bolt: boltPulse,
};

const clock: { phase: PulsePhase; u: number } = { phase: 'idle', u: 0 };

/**
 * Where a pulse is in its beat at stage time `time`: a pure function of the two. The result
 * object is shared: read it before calling again.
 */
export function pulseClock(def: PulseDef, time: number): { phase: PulsePhase; u: number } {
  let tt = time - def.offset;
  if (tt < 0) {
    clock.phase = 'idle';
    clock.u = 0;
    return clock;
  }
  tt %= def.period;
  if (tt < def.warn) {
    clock.phase = 'warn';
    clock.u = tt / def.warn;
  } else if (tt < def.warn + def.on) {
    clock.phase = 'on';
    clock.u = (tt - def.warn) / def.on;
  } else {
    clock.phase = 'idle';
    clock.u = (tt - def.warn - def.on) / Math.max(0.001, def.period - def.warn - def.on);
  }
  return clock;
}

/** Seconds until this pulse next lands (0 while it is on). */
export function pulseLandsIn(def: PulseDef, time: number): number {
  let tt = time - def.offset;
  if (tt < 0) return def.warn - tt;
  tt %= def.period;
  if (tt < def.warn) return def.warn - tt;
  if (tt < def.warn + def.on) return 0;
  return def.period - tt + def.warn;
}

/** Once a sub-step, after the traveller has moved and before the Hollows do. */
export function stepPulses(s: CombatState, dt: number): void {
  const defs = s.stage.pulses;
  if (!defs) return;
  for (let i = 0; i < defs.length; i++) {
    const def = defs[i]!;
    const st = s.pulses[i]!;
    // A freed glade is quiet, and says so at once: stones, vents and kilns rest for good the
    // moment the last pack is finished (a bolt lifts its own warning first; wind and water only
    // push, and go on).
    if (!st.stopped && s.status !== 'active' && def.kind !== 'bolt' && PULSE_KINDS[def.kind].harm)
      st.stopped = true;
    if (st.stopped) {
      st.phase = 'idle';
      st.u = 0;
      continue;
    }
    const c = pulseClock(def, s.time);
    const phase = c.phase;
    const u = c.u;
    const hooks = PULSE_KINDS[def.kind];
    if (phase !== st.phase) {
      // A long sub-step never skips a landing: warn → idle still lands.
      if (phase === 'warn') {
        emit(s, { type: 'pulseWarn', pulse: i, kind: def.kind });
        hooks.onWarn?.(s, i, def, st);
      } else if (st.phase === 'warn') {
        const hit = hooks.onLand?.(s, i, def, st) ?? false;
        emit(s, { type: 'pulseLand', pulse: i, kind: def.kind, hit });
      }
      st.phase = phase;
    }
    st.u = u;
    if (phase === 'on') hooks.whileOn?.(s, i, def, st, dt);
  }
}
