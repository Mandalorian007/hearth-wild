/**
 * Plain facts a HUD may read off the fight without knowing the rules behind them.
 * Pure and allocation-free: safe to call every frame.
 */
import { findHollow } from './core';
import type { CombatState } from './types';

/**
 * Hollows still to break before the way opens: the ones standing now and every wave that has
 * not risen yet, across the whole stage. A Warden, its companion and anything a Warden calls
 * are not counted (the Warden has its own guard bar). It only ever falls.
 */
export function hollowsLeft(s: CombatState): number {
  let left = 0;
  const defs = s.stage.encounters;
  for (let i = 0; i < defs.length; i++) {
    const def = defs[i]!;
    const e = s.encounters[i]!;
    if (def.warden || e.state === 'cleared') continue;
    // Waiting: every wave is still to come. Active: the waves after the one standing.
    const from = e.state === 'waiting' ? 0 : e.wave + 1;
    for (let w = from; w < def.waves.length; w++) left += def.waves[w]!.length;
  }
  for (const h of s.hollows) {
    if (h.broken || h.companion || h.boss) continue;
    const def = defs[h.encounter];
    if (def && !def.warden) left += 1;
  }
  return left;
}

/**
 * Whether the Warden's guard can be hurt right now, and what stands in the way.
 *
 * - `absent`: no Warden has risen in this stage (or it is gone).
 * - `open`: every hit counts in full. This is the case while the companion still stands,
 *   while the Warden rises, rests, winds up, reels or changes phase: none of those protect it.
 * - `shell`: no damage. Stone shell (Cairn, the Ringwright's stone ring): only a full
 *   three-swing combo cracks a layer; Tide Wall or Kiln Breath break it outright.
 * - `wick`: no damage. A cold wick stands close enough to shield it: snuff the wick.
 * - `down`: the ring is broken and the Warden kneels; nothing more to hurt.
 *
 * A Warden's guard is never hurt at a reduced rate: it is all or nothing.
 */
export type WardenGuard = 'absent' | 'open' | 'shell' | 'wick' | 'down';

export function wardenGuard(s: CombatState): WardenGuard {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b) return 'absent';
  if (w.broken || w.state === 'kneel' || w.state === 'still' || w.state === 'warmed') return 'down';
  if (w.shielded) return 'wick';
  if (b.shell > 0) return 'shell';
  return 'open';
}

/** The Warden's phase, counted from 1, or 0 when no Warden stands. */
export function wardenPhase(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  return w?.boss ? w.boss.phase + 1 : 0;
}

/** How many phases the Warden has, or 0 when no Warden stands. */
export function wardenPhases(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  return w?.boss ? w.boss.phases : 0;
}
