/**
 * Slice C (storm and the hall): the bolt between two rods, the rods themselves, the moth, the
 * pips of an ordered gate, and the six rings of the Ringworks hall.
 *
 * `STORM_DRAW.bolt` is the pulse skin (`draw-traversal.ts` picks it up): the thin frost line
 * that is always there between two live rods, thickening through the warn, and the crack. The
 * band itself, at its true size, is the telegraph the rule puts down (drawn in frost by the
 * scene like any attack). `drawStorm` draws what must show whether a pulse runs or not: an
 * earthed pair is a warm wire where the frost was.
 *
 * Frost is only ever on the ground a bolt will strike. The moth, the pips and an earthed wire
 * are gold. No allocation per frame.
 */
import { PALETTE, type Stage } from '../../art';
import { EL } from '../../art/ink';
import type { PulseDef } from '../../content/regions';
import { SIX_ROOMS } from '../../content/regions/ringworks';
import type { CombatState, PulseState } from '../../rules/combat';
import { orderHint } from '../../rules/combat/gates';
import type { PulseDraw } from './draw-traversal';

const GOLD = PALETTE.glow;
const INK = PALETTE.ink;
const CREAM = PALETTE.cream;
const FROST = PALETTE.frost;
const IRON = '#3b3a46';
const IRON_LIT = '#6a6472';
const MOTH = '#f6e2a8';
const MOTH_WING = '#ffe9b0';
/** How tall a rod stands, and how high the moth flies. */
const ROD = 128;
const FLY = 44;

/** The ring over each room's door, in the colour of the country the room recalls. */
const ROOM_RING: readonly string[] = [EL.wind, EL.leaf, EL.water, EL.stone, EL.fire, EL.spark];

function fract(v: number): number {
  return v - Math.floor(v);
}

/** The live bolt: a thin frost line, the gathering, and the crack. */
function drawBolt(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'band') return;
  const rot = Math.atan2(sh.dy, sh.dx);
  const cx = sh.x + (sh.dx * sh.len) / 2;
  const cy = sh.y + (sh.dy * sh.len) / 2;
  const g = stage.ground;
  const warn = st.phase === 'warn' ? st.u : 0;
  const on = st.phase === 'on';
  // Always there: the line the bolt will take, and how wide it will be (two faint sides).
  g.rect(cx, cy, sh.len, sh.half * 2, FROST, 0.1 + warn * 0.22, 4, 8, rot);
  g.rect(cx, cy, sh.len, 5 + warn * 10, FROST, 0.55 + warn * 0.4, 1.5, 2, rot);
  for (let e = -1; e <= 1; e += 2) {
    g.rect(
      cx - sh.dy * sh.half * e,
      cy + sh.dx * sh.half * e,
      sh.len,
      3,
      FROST,
      0.36 + warn * 0.4,
      1,
      1,
      rot,
    );
  }
  if (warn > 0) {
    // It gathers on the rod tops.
    for (let e = 0; e <= 1; e++) {
      const x = sh.x + sh.dx * sh.len * e;
      const y = sh.y + sh.dy * sh.len * e - ROD;
      stage.fx.dab(x, y, 8 + warn * 12, 8 + warn * 12, FROST, 0.5 + warn * 0.4, 0.6, 1);
    }
  }
  if (!on) return;
  // The crack: a jagged line rod to rod, bright at once and gone in a quarter of a second.
  const a = 1 - st.u * 0.8;
  g.rect(cx, cy, sh.len, sh.half * 2, FROST, 0.5 * a, 6, 10, rot);
  const n = 7;
  const seed = calm ? 0 : Math.floor(time * 30);
  let px = sh.x;
  let py = sh.y;
  for (let i = 1; i <= n; i++) {
    const d = (i / n) * sh.len;
    const j = i === n || calm ? 0 : (fract(Math.sin(seed * 12.9 + i * 78.2) * 43758.5) - 0.5) * 44;
    const x = sh.x + sh.dx * d - sh.dy * j;
    const y = sh.y + sh.dy * d + sh.dx * j;
    stage.fx.streak(px, py - 26, x, y - 26, 12, FROST, 0.55 * a);
    stage.fx.streak(px, py - 26, x, y - 26, 4, CREAM, a);
    px = x;
    py = y;
  }
  stage.light(cx, cy, sh.len * 0.7, 'cold', 0.7 * a);
}

export const STORM_DRAW: { bolt?: PulseDraw } = { bolt: drawBolt };

/** One iron rod, standing at the end of its band. */
function rod(stage: Stage, x: number, y: number, earthed: boolean): void {
  const g = stage.ground;
  g.dab(x, y + 2, 22, 9, INK, 0.4, 0.3);
  g.rect(x, y - ROD / 2, 9, ROD, earthed ? IRON_LIT : IRON, 1, 1, 3);
  g.rect(x, y - ROD * 0.36, 17, 5, earthed ? IRON_LIT : IRON, 1, 1, 2);
  g.rect(x, y - ROD * 0.62, 13, 5, earthed ? IRON_LIT : IRON, 1, 1, 2);
  g.dab(x, y - ROD, 8, 8, earthed ? GOLD : IRON, 1);
}

function rods(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  const pulses = s.stage.pulses;
  if (!pulses) return;
  const g = stage.ground;
  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i]!;
    const sh = p.shape;
    if (p.kind !== 'bolt' || sh.kind !== 'band') continue;
    const cx = sh.x + (sh.dx * sh.len) / 2;
    const cy = sh.y + (sh.dy * sh.len) / 2;
    const r = sh.len / 2 + 160;
    if (cx + r < stage.viewX || cx - r > stage.viewX + stage.viewW) continue;
    if (cy + r < stage.viewY || cy - r > stage.viewY + stage.viewH) continue;
    const earthed = s.pulses[i]!.stopped;
    if (earthed) {
      // Warm where the frost was: a slack gold wire on the ground, and it will not bite again.
      const rot = Math.atan2(sh.dy, sh.dx);
      const beat = calm ? 0 : Math.sin(time * 2 + i) * 0.06;
      g.rect(cx, cy, sh.len, 5, GOLD, 0.5 + beat, 1.5, 2, rot);
      g.rect(cx, cy, sh.len, sh.half * 2, GOLD, 0.06, 10, 12, rot);
    }
    rod(stage, sh.x, sh.y, earthed);
    rod(stage, sh.x + sh.dx * sh.len, sh.y + sh.dy * sh.len, earthed);
  }
}

/** One, two or three pips at the foot of an ordered stone; the right one beats after two slips. */
function pips(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  const stones = s.stage.stones;
  if (!stones) return;
  const g = stage.ground;
  for (let i = 0; i < stones.length; i++) {
    const d = stones[i]!;
    const n = d.order;
    if (n === undefined) continue;
    if (d.x < stage.viewX - 200 || d.x > stage.viewX + stage.viewW + 200) continue;
    if (d.y < stage.viewY - 200 || d.y > stage.viewY + stage.viewH + 200) continue;
    const lit = s.stones[i]!.lit;
    const y = d.y + 58;
    g.rect(d.x, y, 34 + n * 30, 34, INK, 0.55, 2, 17);
    for (let k = 0; k < n; k++) {
      const x = d.x + (k - (n - 1) / 2) * 30;
      g.dab(x, y, 10, 10, GOLD, lit ? 1 : 0.85);
      if (lit) stage.fx.dab(x, y, 12, 12, GOLD, 0.6, 0.6, 1);
    }
    if (orderHint(s, i)) {
      const u = calm ? 0.5 : fract(time * 1.2);
      g.ring(d.x, d.y + 8, 70 + u * 46, 32 + u * 22, GOLD, 7, 0, 0, 0, 1 - u);
      stage.light(d.x, d.y - 40, 190, 'warm', 0.5);
    }
  }
}

/** The hall: a ring over each room's door, and a groove of the same ring worked in its floor. */
function hall(stage: Stage, s: CombatState): void {
  const def = s.stage;
  if (def.destination !== 'ringworks' || !def.walls || !def.gates) return;
  const g = stage.ground;
  const midY = (SIX_ROOMS.doorTop + SIX_ROOMS.doorBottom) / 2;
  for (let i = 0; i < ROOM_RING.length; i++) {
    const x0 = SIX_ROOMS.pitch * i;
    if (x0 + SIX_ROOMS.pitch < stage.viewX - 100 || x0 > stage.viewX + stage.viewW + 100) continue;
    const col = ROOM_RING[i]!;
    // Worked in the floor, faint: this room is that country's.
    const fx = x0 + SIX_ROOMS.wide / 2;
    g.ring(fx, midY, 210, 150, INK, 14, 0, 0, 0, 0.16);
    g.ring(fx, midY, 210, 150, col, 5, 0, 0, 0, 0.3);
    // Over the way out of the room (the last room's is over the way out of the hall).
    const dx = i < ROOM_RING.length - 1 ? x0 + SIX_ROOMS.wide + 30 : def.exit.x;
    const dy = i < ROOM_RING.length - 1 ? SIX_ROOMS.doorTop - 64 : def.exit.y - 190;
    g.dab(dx, dy, 44, 44, INK, 0.6);
    g.ring(dx, dy, 30, 30, INK, 13, 0, 0, 0, 1);
    g.ring(dx, dy, 30, 30, col, 8, 0, 0, 0, 1);
  }
}

/** The moth: wings shut and a gold curl over it while it waits, open and bright on the wing. */
function moth(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  const st = s.stray;
  if (!st) return;
  if (st.x < stage.viewX - 120 || st.x > stage.viewX + stage.viewW + 120) return;
  if (st.y < stage.viewY - 120 || st.y > stage.viewY + stage.viewH + 160) return;
  const open = st.mood !== 0;
  const bob = calm ? 0 : Math.sin(time * (open ? 7 : 2) + 1.3) * (open ? 5 : 1.5);
  const x = st.x;
  const y = st.y - FLY + bob;
  stage.ground.dab(st.x, st.y + 4, 15, 6, INK, 0.3, 0.5);
  stage.light(x, y, 60, 'warm', open ? 0.95 : 0.6);
  const fx = stage.fx;
  if (open) {
    const flap = calm ? 0.8 : st.flying ? 0.35 + 0.65 * Math.abs(Math.sin(time * 22)) : 0.85;
    for (let e = -1; e <= 1; e += 2) {
      fx.dab(x + e * 13 * flap, y - 5, 13 * flap + 2, 11, INK, 0.55);
      fx.dab(x + e * 13 * flap, y - 5, 12 * flap, 9.5, MOTH_WING, 1, 0, 1);
      fx.dab(x + e * 9 * flap, y + 7, 7 * flap, 6, MOTH, 1, 0, 1);
    }
    fx.dab(x, y, 15, 15, GOLD, 0.35, 1, 1);
  } else {
    fx.dab(x, y - 2, 8.5, 14, INK, 0.55);
    fx.dab(x, y - 2, 6.5, 12, MOTH, 0.9, 0, 0.6);
    // "?": not frost, never a warning. It is waiting for somewhere lit to go.
    const qy = y - 34;
    fx.ring(x + 1, qy - 8, 6, 6, GOLD, 3, 0.95);
    fx.dab(x - 6, qy - 5, 5, 6, INK, 0);
    fx.streak(x + 5, qy - 3, x + 1, qy + 3, 3, GOLD, 0.95);
    fx.dab(x + 1, qy + 10, 2.4, 2.4, GOLD, 0.95, 0, 1);
  }
  fx.dab(x, y, 3.6, 9, INK, 0.9);
  fx.dab(x, y - 8, 3.4, 3.4, INK, 0.9);
  if (st.mood === 2) {
    const u = calm ? 0.5 : fract(time * 0.8);
    fx.ring(x, y, 20 + u * 40, 20 + u * 40, GOLD, 4, 1 - u);
  }
}

/** Everything of slice C that is not a running pulse. Called once a frame by `TraversalDraw`. */
export function drawStorm(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  hall(stage, s);
  rods(stage, s, time, calm);
  pips(stage, s, time, calm);
  moth(stage, s, time, calm);
}
