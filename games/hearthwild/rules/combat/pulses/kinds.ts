/**
 * What a pulse skin may do. One file per skin beside this one; `index.ts` lists them in
 * `PULSE_KINDS`. A skin never keeps anything outside `PulseState` (`a`, `b` are its to use).
 */
import type { PulseDef } from '../../../content/regions';
import type { CombatState, PulseState } from '../types';

export interface PulseHooks {
  /**
   * True if this skin can hurt: the scene then draws it in frost and the bot treats it as an
   * attack. A harmless skin (wind, water) is drawn pale and never frost.
   */
  harm: boolean;
  /** The warning starts (the shape shows). A harmful skin may `addTelegraph` here. */
  onWarn?(s: CombatState, index: number, def: PulseDef, st: PulseState): void;
  /** The warning ends and it lands. Return true if it caught the traveller. */
  onLand?(s: CombatState, index: number, def: PulseDef, st: PulseState): boolean;
  /** Every sub-step while it is on. */
  whileOn?(s: CombatState, index: number, def: PulseDef, st: PulseState, dt: number): void;
}

/** A skin that does nothing yet. */
export const NOT_BUILT: PulseHooks = { harm: true };
