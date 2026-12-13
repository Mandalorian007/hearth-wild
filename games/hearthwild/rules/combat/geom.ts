/** Ground shapes: what a telegraph draws is exactly what it hits. Pure maths, no state. */

/** A disc. */
export interface CircleShape {
  kind: 'circle';
  x: number;
  y: number;
  r: number;
}
/** A straight strip: starts at (x, y), runs `len` along the unit vector (dx, dy), `half` wide each side. */
export interface BandShape {
  kind: 'band';
  x: number;
  y: number;
  dx: number;
  dy: number;
  len: number;
  half: number;
}
/** A wedge: apex at (x, y), pointing along angle `dir` (radians), `half` each side, radius `r`. */
export interface ConeShape {
  kind: 'cone';
  x: number;
  y: number;
  dir: number;
  half: number;
  r: number;
}
export type Shape = CircleShape | BandShape | ConeShape;

export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** True when the point lies in the shape, optionally grown by `pad` px on every side. */
export function pointInShape(s: Shape, px: number, py: number, pad = 0): boolean {
  if (s.kind === 'circle') {
    const r = s.r + pad;
    const ox = px - s.x;
    const oy = py - s.y;
    return ox * ox + oy * oy <= r * r;
  }
  if (s.kind === 'band') {
    const ox = px - s.x;
    const oy = py - s.y;
    const along = ox * s.dx + oy * s.dy;
    const side = -ox * s.dy + oy * s.dx;
    return along >= -pad && along <= s.len + pad && Math.abs(side) <= s.half + pad;
  }
  const ox = px - s.x;
  const oy = py - s.y;
  const d = Math.hypot(ox, oy);
  if (d > s.r + pad) return false;
  if (d < 1 + pad) return true;
  const off = Math.abs(angleDiff(Math.atan2(oy, ox), s.dir));
  if (off <= s.half) return true;
  // Padding at the straight edges: distance from the nearer edge ray.
  return pad > 0 && off < Math.PI / 2 + s.half && d * Math.sin(off - s.half) <= pad;
}

/** Scratch result of `exitFrom`: the shortest way out of a shape. */
export interface Exit {
  x: number;
  y: number;
  dist: number;
}

/**
 * The shortest straight way out of a shape from a point inside it: writes a unit direction
 * and the distance to the edge into `out`. Used by the bot (and usable by scene hints).
 */
export function exitFrom(s: Shape, px: number, py: number, out: Exit): Exit {
  if (s.kind === 'circle') {
    const ox = px - s.x;
    const oy = py - s.y;
    const d = Math.hypot(ox, oy);
    if (d < 1) {
      out.x = 1;
      out.y = 0;
    } else {
      out.x = ox / d;
      out.y = oy / d;
    }
    out.dist = Math.max(0, s.r - d);
    return out;
  }
  if (s.kind === 'band') {
    const ox = px - s.x;
    const oy = py - s.y;
    const along = ox * s.dx + oy * s.dy;
    const side = -ox * s.dy + oy * s.dx;
    const sideDist = s.half - Math.abs(side);
    const backDist = along;
    const frontDist = s.len - along;
    const sign = side >= 0 ? 1 : -1;
    if (sideDist <= backDist && sideDist <= frontDist) {
      out.x = -s.dy * sign;
      out.y = s.dx * sign;
      out.dist = Math.max(0, sideDist);
    } else if (frontDist <= backDist) {
      out.x = s.dx;
      out.y = s.dy;
      out.dist = Math.max(0, frontDist);
    } else {
      out.x = -s.dx;
      out.y = -s.dy;
      out.dist = Math.max(0, backDist);
    }
    return out;
  }
  const ox = px - s.x;
  const oy = py - s.y;
  const d = Math.hypot(ox, oy);
  const ang = Math.atan2(oy, ox);
  const off = angleDiff(ang, s.dir);
  const edgeDist = d * Math.sin(Math.min(Math.PI / 2, s.half - Math.abs(off)));
  const rimDist = s.r - d;
  if (edgeDist <= rimDist || d < 1) {
    // Step sideways across the nearer straight edge.
    const sign = off >= 0 ? 1 : -1;
    const edge = s.dir + sign * s.half;
    out.x = -Math.sin(edge) * sign;
    out.y = Math.cos(edge) * sign;
    out.dist = Math.max(0, edgeDist);
  } else {
    out.x = ox / d;
    out.y = oy / d;
    out.dist = Math.max(0, rimDist);
  }
  return out;
}

/** The far end of a band. */
export function bandEndX(s: BandShape): number {
  return s.x + s.dx * s.len;
}
export function bandEndY(s: BandShape): number {
  return s.y + s.dy * s.len;
}

/** A point that stands for the middle of a shape (where a puddle or cinders are left). */
export function shapeAnchor(s: Shape): { x: number; y: number } {
  if (s.kind === 'circle') return { x: s.x, y: s.y };
  if (s.kind === 'band') return { x: bandEndX(s), y: bandEndY(s) };
  return { x: s.x + Math.cos(s.dir) * s.r * 0.6, y: s.y + Math.sin(s.dir) * s.r * 0.6 };
}
