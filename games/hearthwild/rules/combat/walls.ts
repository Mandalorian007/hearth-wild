/**
 * Walls: axis-aligned rectangles nothing walks into (traversal §3.1). Pure geometry over
 * `CombatState.walls`; no allocation. A gate is a wall that stops being solid.
 */
import type { CombatState, Hollow, WallState } from './types';

/** How far a body's centre may be inside a wall and still be put back the way it came. */
const DEEP = 1e9;

/**
 * Flits fly: over a drop or over water they cross the edge of the ground (never a hedge, a
 * gate or a rock face).
 */
export function fliesOver(s: CombatState, h: { kind: Hollow['kind'] }): boolean {
  const edge = s.stage.edge;
  return h.kind === 'flit' && (edge === 'drop' || edge === 'water');
}

/** Passes over the walls: a push out of one wall can leave the body touching one already done. */
const PASSES = 4;
/** A face already tried and found to lead into another wall. */
const TRIED = 4e9;

/**
 * Push a round body out of every solid wall. `flies`: only gates stop it. Returns true if it
 * touched one. Where walls meet in a corner the body ends outside all of them: a face that
 * leads into another wall is not a way out, and the walls are gone over again until none is
 * touched.
 */
export function pushOutOfWalls(
  s: CombatState,
  a: { x: number; y: number; radius: number },
  flies = false,
): boolean {
  let touched = false;
  const W = s.stage.width;
  const H = s.stage.height;
  const r = a.radius;
  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < s.walls.length; i++) {
      const w = s.walls[i]!;
      if (!w.solid || (flies && w.gate < 0)) continue;
      const x1 = w.x + w.w;
      const y1 = w.y + w.h;
      if (a.x <= w.x - r || a.x >= x1 + r || a.y <= w.y - r || a.y >= y1 + r) continue;
      const cx = Math.max(w.x, Math.min(x1, a.x));
      const cy = Math.max(w.y, Math.min(y1, a.y));
      const dx = a.x - cx;
      const dy = a.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      const d = Math.sqrt(d2);
      if (d >= 0.0001) {
        a.x = cx + (dx / d) * r;
        a.y = cy + (dy / d) * r;
        touched = moved = true;
        continue;
      }
      // Centre inside (or on the very edge): out through the nearest face that is not the edge
      // of the stage and does not lead into another wall.
      let left = w.x <= 0 ? DEEP : a.x - w.x;
      let right = x1 >= W ? DEEP : x1 - a.x;
      let up = w.y <= 0 ? DEEP : a.y - w.y;
      let down = y1 >= H ? DEEP : y1 - a.y;
      const first = Math.min(left, right, up, down);
      let ex = a.x;
      let ey = a.y;
      let found = false;
      for (let k = 0; k < 4 && !found; k++) {
        const m = k === 0 ? first : Math.min(left, right, up, down);
        if (m >= DEEP && k > 0) break;
        ex = a.x;
        ey = a.y;
        if (m === left) {
          ex = w.x - r;
          left = TRIED;
        } else if (m === right) {
          ex = x1 + r;
          right = TRIED;
        } else if (m === up) {
          ey = w.y - r;
          up = TRIED;
        } else {
          ey = y1 + r;
          down = TRIED;
        }
        found = !inWall(s, ex, ey, r * 0.5, flies);
      }
      if (!found) {
        // Walled in on every side: the nearest face, as a lone wall would have it.
        ex = a.x;
        ey = a.y;
        const lf = w.x <= 0 ? DEEP : a.x - w.x;
        const rt = x1 >= W ? DEEP : x1 - a.x;
        const tp = w.y <= 0 ? DEEP : a.y - w.y;
        if (first === lf) ex = w.x - r;
        else if (first === rt) ex = x1 + r;
        else if (first === tp) ey = w.y - r;
        else ey = y1 + r;
      }
      a.x = ex;
      a.y = ey;
      touched = moved = true;
    }
    if (!moved) break;
  }
  return touched;
}

/** True when the segment misses this wall grown by `pad` (slab test). */
function segmentMisses(
  w: WallState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pad: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lx = w.x - pad;
  const hx = w.x + w.w + pad;
  const ly = w.y - pad;
  const hy = w.y + w.h + pad;
  if (Math.abs(dx) < 1e-9) {
    if (x0 <= lx || x0 >= hx) return true;
  } else {
    let a = (lx - x0) / dx;
    let b = (hx - x0) / dx;
    if (a > b) {
      const c = a;
      a = b;
      b = c;
    }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 >= t1) return true;
  }
  if (Math.abs(dy) < 1e-9) {
    if (y0 <= ly || y0 >= hy) return true;
  } else {
    let a = (ly - y0) / dy;
    let b = (hy - y0) / dy;
    if (a > b) {
      const c = a;
      a = b;
      b = c;
    }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 >= t1) return true;
  }
  return false;
}

/** True when a body `pad` wide can go straight from one point to the other past every wall. */
export function clearLine(
  s: CombatState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pad = 0,
  flies = false,
): boolean {
  for (let i = 0; i < s.walls.length; i++) {
    const w = s.walls[i]!;
    if (!w.solid || (flies && w.gate < 0)) continue;
    if (!segmentMisses(w, x0, y0, x1, y1, pad)) return false;
  }
  return true;
}

/** True when the point lies inside a solid wall grown by `pad`. */
export function inWall(s: CombatState, x: number, y: number, pad = 0, flies = false): boolean {
  for (let i = 0; i < s.walls.length; i++) {
    const w = s.walls[i]!;
    if (!w.solid || (flies && w.gate < 0)) continue;
    if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) return true;
  }
  return false;
}

const CLIP_STEP = 16;

/**
 * How far along the way from (x0, y0) to (x1, y1) a body of `radius` gets before a wall: 0..1.
 * A lunge or a charge ends there rather than on the far side.
 */
export function clipMove(
  s: CombatState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  flies = false,
): number {
  if (s.walls.length === 0 || clearLine(s, x0, y0, x1, y1, radius * 0.6, flies)) return 1;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(len / CLIP_STEP);
  let ok = 0;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    if (inWall(s, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, radius * 0.6, flies)) break;
    ok = u;
  }
  return ok;
}

/**
 * Where a Hollow authored to rise at (x, y) round a pack at (cx, cy) does rise: the same place,
 * pulled in toward the pack until it stands on open ground in sight of the pack's middle. (A
 * pack in a narrow room rises in the room, never in the hedge or beyond it.)
 */
export function riseAt(
  s: CombatState,
  cx: number,
  cy: number,
  x: number,
  y: number,
  out: { x: number; y: number },
): void {
  out.x = x;
  out.y = y;
  if (s.walls.length === 0) return;
  for (let k = 0; k <= 8; k++) {
    const f = 1 - k / 8;
    out.x = cx + (x - cx) * f;
    out.y = cy + (y - cy) * f;
    if (!inWall(s, out.x, out.y, 34) && clearLine(s, cx, cy, out.x, out.y, 0)) return;
  }
}
