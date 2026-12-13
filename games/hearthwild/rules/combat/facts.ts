/**
 * Plain facts a HUD may read off the fight without knowing the rules behind them.
 * Pure and allocation-free: safe to call every frame.
 */
import { type CompanionMode, WARDEN_DEFS } from '../../content/wardens';
import type { ElementId } from '../types';
import { companionMode, findHollow, wardenOpen } from './core';
import type { CombatState, Hazard } from './types';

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
 * - `closed`: no damage (D-049). The guard is shut until one of its moves is answered: step
 *   out of the move and the guard opens; leave it unanswered a few times and it tires.
 * - `open`: every hit counts in full, for as long as the opening lasts (`wardenOpenLeft`) or
 *   while the Warden reels.
 * - `shell`: no damage. Stone shell (Cairn, the Ringwright's stone ring): only a full
 *   three-swing combo cracks a layer; Tide Wall or Kiln Breath break it outright.
 * - `wick`: no damage. A cold wick stands close enough to shield it: snuff the wick.
 * - `down`: the ring is broken and the Warden kneels; nothing more to hurt.
 *
 * A Warden's guard is never hurt at a reduced rate: it is all or nothing.
 */
export type WardenGuard = 'absent' | 'open' | 'closed' | 'shell' | 'wick' | 'down';

export function wardenGuard(s: CombatState): WardenGuard {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b) return 'absent';
  if (w.broken || w.state === 'kneel' || w.state === 'still' || w.state === 'warmed') return 'down';
  if (w.shielded) return 'wick';
  if (b.shell > 0) return 'shell';
  return wardenOpen(w) ? 'open' : 'closed';
}

/** How much of the opening is left, 1..0 (0 when the guard is not open). */
export function wardenOpenLeft(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b || !wardenOpen(w) || w.shielded || b.shell > 0) return 0;
  if (w.state === 'stagger') return Math.max(0, 1 - w.stateT / Math.max(0.001, w.stateDuration));
  return b.openMax > 0 ? Math.max(0, Math.min(1, b.openFor / b.openMax)) : 0;
}

/**
 * The Ringwright's guard is open on a stolen ring that its own blessing would crack if cast now:
 * that ring's element, else null. The same test `answerRing` makes, for a HUD to show.
 */
export function wardenRingOpen(s: CombatState): ElementId | null {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b || w.broken || w.hp <= 0 || !wardenOpen(w) || w.shielded || b.shell > 0) return null;
  if (b.phase >= b.phases - 1 || (b.quiet ?? 0) > 0) return null;
  const phase = WARDEN_DEFS[b.warden].phases[b.phase];
  if (!phase?.ring || w.hp - phase.until * w.maxHp <= 0) return null;
  return phase.ring;
}

/** Strikes land harder for this opening (the Warden is caught in its own bramble). */
export function wardenSnagged(s: CombatState): boolean {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  return !!w?.boss && w.boss.openFor > 0 && w.boss.bonus > 1;
}

/** The act the Warden's phase belongs to, counted from 1 (0: this Warden has no acts). */
export function wardenAct(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!b) return 0;
  const phases = WARDEN_DEFS[b.warden].phases;
  for (let i = b.phase; i >= 0; i--) {
    const act = phases[i]!.act;
    if (act !== undefined) return act;
  }
  return 0;
}

/** How many acts the Warden's fight has (0: none). */
export function wardenActs(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!b) return 0;
  let n = 0;
  for (const p of WARDEN_DEFS[b.warden].phases) if (p.act !== undefined && p.act > n) n = p.act;
  return n;
}

/** What the Warden's companion is doing in this phase: held back, in the fight, or refusing. */
export function companionMood(s: CombatState): CompanionMode {
  return companionMode(s);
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

/**
 * How much of this round's guard is left, 0..1, or 0 when no Warden stands. Each round has a
 * bar of its own: it starts full when the round starts and is empty when the round ends, so a
 * new round never opens on a part-spent bar.
 */
/**
 * Whether a hazard on the ground does the traveller harm (roots, burns or shoves). Terrain that only
 * slows (brambles, puddles) and the traveller's own wind are not harm, so they are not drawn in frost.
 */
export function isHarm(hz: Hazard): boolean {
  return !hz.friendly && (hz.kind === 'thorns' || hz.kind === 'burning' || hz.kind === 'gale');
}

/** How near a Hollow must stand to the Warden to be "beside it" (px). */
const BESIDE = 280;

/**
 * The Warden's guard is open: this is the time to strike (the HUD says so and it is drawn
 * open). The same as `wardenGuard(s) === 'open'`; kept under its old name.
 */
export function wardenTired(s: CombatState): boolean {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b || wardenGuard(s) !== 'open') return false;
  return true;
}

/** A Hollow still in the fight stands beside the Warden (it shields nothing: D-032). */
export function hollowBesideWarden(s: CombatState): boolean {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  if (!w?.boss) return false;
  for (const h of s.hollows) {
    if (h === w || h.broken || h.state === 'still' || h.state === 'warmed') continue;
    if (Math.hypot(h.x - w.x, h.y - w.y) <= BESIDE) return true;
  }
  return false;
}

export function wardenRoundLeft(s: CombatState): number {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b || w.maxHp <= 0) return 0;
  const phases = WARDEN_DEFS[b.warden].phases;
  const top = b.phase > 0 ? phases[b.phase - 1]!.until : 1;
  const bottom = phases[b.phase]!.until;
  const u = (w.hp / w.maxHp - bottom) / Math.max(0.001, top - bottom);
  return Math.max(0, Math.min(1, u));
}
