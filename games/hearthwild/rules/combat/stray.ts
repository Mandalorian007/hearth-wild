/**
 * The stray (traversal §3.7, Stormfield): a small frightened moth that follows the light home.
 *
 * It goes, at 300 px/s, to a lit lamp within 900 px that is nearer its home lamp than it is
 * itself (the nearest to home of those: lamp by lamp down the line, whatever order they were
 * lit in). With no such lamp it keeps the traveller company, but only over lit ground: it will
 * not go into the dark. While a Hollow is within 320 px of it, or there is nowhere lit to go,
 * it stays where it is and hides. Nothing can hurt it and no Hollow looks at it.
 *
 * Within 200 px of its home lamp once the glade is cleared, it gives its Light and every lamp
 * of the stage flares. Left behind, nothing is lost.
 *
 * Events: `{ type: 'stray', what, x, y }`: `follow` as it opens its wings to go, `hide` as a
 * Hollow frightens it, `home` as it gives its Light. The first two are at least 1.2 s apart.
 */
import type { StageDef } from '../../content/regions';
import { emit, isLive } from './core';
import { inMurk, lightStone } from './traversal';
import type { CombatState } from './types';

export const STRAY = {
  speed: 300,
  /** It keeps the traveller company from this near. */
  follow: 260,
  /** And stops this short of them. */
  stand: 80,
  /** A Hollow this near and it hides. */
  fear: 320,
  /** How far it will fly to a lit lamp. */
  lamp: 900,
  /** How near its home lamp it must be, the glade cleared, to give its Light. */
  home: 200,
  /** Where it settles by a lamp, from the lamp's foot. */
  perchX: 46,
  perchY: 18,
  /** A lamp must be this much nearer home than the stray is to be worth the flight. */
  nearer: 70,
  /** Seconds between two of its calls (a chirp is not a rattle). */
  hush: 1.2,
} as const;

/** Plain data only (the whole fight is JSON). */
export interface StrayState {
  x: number;
  y: number;
  /** 0 hiding, 1 following, 2 home. */
  mood: number;
  /** Moving this sub-step (the picture beats its wings). */
  flying: boolean;
  /** Seconds until it may call again. */
  hush: number;
  /** The lamp (stone index) it is flying to, or -1. */
  to: number;
  /** A Hollow is near: it will not move. */
  afraid: boolean;
}

/** Called once by `createCombat`. */
export function createStray(stage: StageDef): StrayState | null {
  const def = stage.stray;
  if (!def) return null;
  return { x: def.x, y: def.y, mood: 0, flying: false, hush: 0, to: -1, afraid: false };
}

function homeIndex(s: CombatState): number {
  const stones = s.stage.stones;
  const id = s.stage.stray!.homeStone;
  if (!stones) return -1;
  for (let i = 0; i < stones.length; i++) if (stones[i]!.id === id) return i;
  return -1;
}

function call(s: CombatState, what: string): void {
  const st = s.stray!;
  if (what !== 'home' && st.hush > 0) return;
  st.hush = STRAY.hush;
  emit(s, { type: 'stray', what, x: st.x, y: st.y });
}

/** Called every sub-step after the traveller has moved, before the Hollows do. */
export function stepStray(s: CombatState, dt: number): void {
  const st = s.stray;
  const def = s.stage.stray;
  if (!st || !def || st.mood === 2) return;
  st.hush = Math.max(0, st.hush - dt);
  st.flying = false;
  const stones = s.stage.stones ?? [];
  const home = homeIndex(s);
  const hx = home >= 0 ? stones[home]!.x : st.x;
  const hy = home >= 0 ? stones[home]!.y : st.y;
  const fromHome = Math.hypot(st.x - hx, st.y - hy);

  // Home, and the glade is quiet for good: its Light, and every lamp.
  if (s.status === 'cleared' && home >= 0 && fromHome <= STRAY.home) {
    st.mood = 2;
    s.traveller.light += def.light;
    emit(s, { type: 'lightReturned', x: st.x, y: st.y, flame: 0, light: def.light });
    for (let i = 0; i < stones.length; i++) lightStone(s, i);
    call(s, 'home');
    return;
  }
  if (s.status !== 'active' && s.status !== 'cleared') return;

  // Afraid?
  let afraid = false;
  for (const h of s.hollows) {
    if (!isLive(h)) continue;
    const dx = h.x - st.x;
    const dy = h.y - st.y;
    if (dx * dx + dy * dy <= STRAY.fear * STRAY.fear) {
      afraid = true;
      break;
    }
  }

  // Where to: the lit lamp nearest home that is in reach and nearer home than here (or than
  // the lamp it is already flying to).
  let gx = 0;
  let gy = 0;
  if (st.to >= 0 && !s.stones[st.to]?.lit) st.to = -1;
  let best = fromHome - STRAY.nearer;
  if (st.to >= 0) best = Math.hypot(stones[st.to]!.x - hx, stones[st.to]!.y - hy);
  for (let i = 0; i < stones.length; i++) {
    if (!s.stones[i]!.lit) continue;
    const d = stones[i]!;
    if (Math.hypot(d.x - st.x, d.y - st.y) > STRAY.lamp) continue;
    const dh = Math.hypot(d.x - hx, d.y - hy);
    if (dh >= best) continue;
    best = dh;
    st.to = i;
  }
  let found = st.to >= 0;
  if (found) {
    gx = stones[st.to]!.x + STRAY.perchX;
    gy = stones[st.to]!.y + STRAY.perchY;
    // Landed: it waits here, wings shut, until there is somewhere better.
    if (Math.hypot(gx - st.x, gy - st.y) < 1) {
      st.to = -1;
      found = false;
    }
  }
  if (!found) {
    // No lamp to go to: keep the traveller company, over lit ground only.
    const t = s.traveller;
    const dx = st.x - t.x;
    const dy = st.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d <= STRAY.follow) {
      const k = d > 1 ? STRAY.stand / d : 0;
      gx = d > STRAY.stand ? t.x + dx * k : st.x;
      gy = d > STRAY.stand ? t.y + dy * k : st.y;
      found = !inMurk(s, gx, gy);
    }
  }

  const mood = found && !afraid ? 1 : 0;
  if (afraid && !st.afraid) call(s, 'hide');
  st.afraid = afraid;
  if (mood !== st.mood) {
    st.mood = mood;
    if (mood === 1) call(s, 'follow');
  }
  if (mood === 0) return;
  const dx = gx - st.x;
  const dy = gy - st.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return;
  const step = Math.min(d, STRAY.speed * dt);
  st.x += (dx / d) * step;
  st.y += (dy / d) * step;
  st.flying = d > 2;
}
