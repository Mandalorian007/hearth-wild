// Ink helpers: a faithful port of the pitch artifact's Canvas2D drawing helpers
// (docs/design/pitch-demo.html). Every shape is jittered by a seeded LCG, so the same seed
// always gives the same drawing, and three seeds give the three "boil" variants.
//
// The helpers draw into one module-level context (`c`), exactly as the artifact does. Set it
// with `setCtx` before painting. Nothing here touches the DOM, so the module loads in Node.

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Fill = string | CanvasGradient | 0 | null;

export const INK = '#2a2130';
export const TAU = 6.2832;

/** Palette (docs/design/art-direction.md). */
export const PALETTE = {
  dusk: '#3b3350',
  sage: '#6f8256',
  ochre: '#b99766',
  parchment: '#e6d5ae',
  lantern: '#f2b54a',
  glow: '#ffd983',
  frost: '#bfeee6',
  ink: INK,
  page: '#2a2433',
  cream: '#f6ead0',
  ember: '#d9623a',
} as const;

export type ElementKey = 'leaf' | 'water' | 'stone' | 'fire' | 'spark' | 'wind';
/** Element paint colours. */
export const EL: Record<ElementKey, string> = {
  leaf: '#7d9a4e',
  water: '#4f8fa3',
  stone: '#9a8f80',
  fire: '#d9623a',
  spark: '#e8c14a',
  wind: '#a9c7b8',
};
/** Element glow colours, sRGB 0..255. */
export const ELR: Record<ElementKey, readonly [number, number, number]> = {
  leaf: [170, 214, 120],
  water: [120, 190, 215],
  stone: [200, 190, 170],
  fire: [255, 150, 90],
  spark: [255, 226, 130],
  wind: [185, 228, 208],
};
export const WARM_RGB: readonly [number, number, number] = [255, 214, 150];
export const COLD_RGB: readonly [number, number, number] = [150, 235, 225];

/** The current drawing context. Painters read it directly, like the artifact's `c`. */
export let c: Ctx2D = null as unknown as Ctx2D;
export function setCtx(ctx: Ctx2D): void {
  c = ctx;
}

let seed = 7;
export function setSeed(s: number): void {
  seed = s;
}
export function getSeed(): number {
  return seed;
}
/** Seeded LCG, 0..1. */
export function R(): number {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
/** The boil seed of variant `i` (0..2): the artifact's `1000+(floor(t/.32)%3)*131`. */
export function boilSeed(i: number): number {
  return 1000 + (((i % 3) + 3) % 3) * 131;
}
export const BOIL_PERIOD = 0.32;

export function j(v: number, a?: number): number {
  return v + (R() - 0.5) * 2 * (a == null ? 0.9 : a);
}
export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}
export function ease(u: number): number {
  return u * u * (3 - 2 * u);
}
export function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}
export function tri(u: number): number {
  const f = u - Math.floor(u);
  return 1 - Math.abs(f * 2 - 1);
}
/** Keyframes `[time, v1, v2…]`, eased between; `k` picks the value column. */
export function kf(t: number, K: readonly (readonly number[])[], k = 1): number {
  if (t <= K[0]![0]!) return K[0]![k]!;
  for (let i = 1; i < K.length; i++) {
    if (t <= K[i]![0]!) {
      const a = K[i - 1]!;
      const b = K[i]!;
      return a[k]! + (b[k]! - a[k]!) * ease((t - a[0]!) / (b[0]! - a[0]!));
    }
  }
  return K[K.length - 1]![k]!;
}

/** Trace a jittered path (smooth = quadratic through midpoints). */
export function path(p: readonly number[], sm?: unknown, cl?: unknown, a?: number): void {
  const n = p.length >> 1;
  const q: number[] = [];
  for (let i = 0; i < n; i++) q.push(j(p[2 * i]!, a), j(p[2 * i + 1]!, a));
  c.beginPath();
  if (!sm) {
    c.moveTo(q[0]!, q[1]!);
    for (let i = 1; i < n; i++) c.lineTo(q[2 * i]!, q[2 * i + 1]!);
    if (cl) c.closePath();
    return;
  }
  if (cl) {
    c.moveTo((q[2 * n - 2]! + q[0]!) / 2, (q[2 * n - 1]! + q[1]!) / 2);
    for (let i = 0; i < n; i++) {
      const A = i * 2;
      const B = ((i + 1) % n) * 2;
      c.quadraticCurveTo(q[A]!, q[A + 1]!, (q[A]! + q[B]!) / 2, (q[A + 1]! + q[B + 1]!) / 2);
    }
    c.closePath();
  } else {
    c.moveTo(q[0]!, q[1]!);
    for (let i = 1; i < n - 1; i++) {
      const A = i * 2;
      c.quadraticCurveTo(q[A]!, q[A + 1]!, (q[A]! + q[A + 2]!) / 2, (q[A + 1]! + q[A + 3]!) / 2);
    }
    c.lineTo(q[2 * n - 2]!, q[2 * n - 1]!);
  }
}
/** Fill then stroke a closed shape; each pass is jittered separately (the wobbly offset). */
export function fs(
  p: readonly number[],
  f: Fill,
  lw?: number,
  sm?: unknown,
  a?: number,
  sc?: string,
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (f) {
    path(p, sm, 1, a);
    c.fillStyle = f;
    c.fill();
  }
  if (lw !== 0) {
    path(p, sm, 1, a);
    c.lineWidth = lw || 1.7;
    c.strokeStyle = sc || INK;
    c.stroke();
  }
}
export function blob(p: readonly number[], f: Fill, lw?: number, a?: number, sc?: string): void {
  fs(p, f, lw, 1, a, sc);
}
export function poly(p: readonly number[], f: Fill, lw?: number, a?: number, sc?: string): void {
  fs(p, f, lw, 0, a, sc);
}
export function line(
  p: readonly number[],
  col?: string | 0,
  lw?: number,
  sm?: number,
  a?: number,
): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  path(p, sm !== 0, 0, a);
  c.strokeStyle = col || INK;
  c.lineWidth = lw || 1.4;
  c.stroke();
}
/** Points of an ellipse, for `blob`. */
export function el(x: number, y: number, rx: number, ry: number, n = 10): number[] {
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    p.push(x + Math.cos((i / n) * TAU) * rx, y + Math.sin((i / n) * TAU) * ry);
  }
  return p;
}
/** A flat unjittered ellipse of colour. */
export function dab(
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string,
  al?: number,
  rot?: number,
): void {
  c.save();
  c.globalAlpha = c.globalAlpha * (al == null ? 1 : al);
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU);
  c.fill();
  c.restore();
}
/** Bounce: |sin|. */
export function hp(t: number, f: number, ph: number, amp: number): number {
  return Math.abs(Math.sin(t * f * TAU + ph)) * amp;
}

/** Options a painter reads; all optional. Flags are truthy numbers, as in the artifact. */
export interface PaintOpts {
  /** Hop height (applied by `put`). */
  hop?: number;
  /** Vertical squash (applied by `put`). */
  sy?: number;
  /** Alpha (applied by `put`). */
  a?: number;
  ph?: number;
  /** Force the blink state (1 closed, 0 open); default follows time like the artifact. */
  blink?: number;
  happy?: number;
  sleep?: number;
  walk?: number;
  carry?: number;
  work?: number;
  full?: number;
  swing?: number;
  noLantern?: number;
  berry?: number;
  /** Pose extensions (see painters). */
  pose?: string;
  /** Pose progress 0..1 for strikes, wind-ups and the like. */
  u?: number;
  /** Leg cycle phase 0..1 for walks. */
  step?: number;
  eat?: number;
  startled?: number;
  hurt?: number;
  broken?: number;
  /** Variant index or kind for parametrised painters. */
  kind?: number;
  /** Body lean in radians about the feet (positive leans toward facing). */
  lean?: number;
  /** Time, when the opts object carries it (pose tables). */
  t?: number;
  /** A Hollow with its ember back: its cold light is painted gold (story plates only). */
  warm?: number;
  /** The traveller's lantern burning frost (the cold ending only). */
  cold?: number;
  /** The traveller's hand held out, empty (the plate draws what it holds). */
  offer?: number;
  /**
   * The traveller's staff, cloak and pack levels for this drawing. Left out, the traveller wears
   * what the game says (`painters/worn.ts`): level 0 of each at first.
   */
  staff?: number;
  cloak?: number;
  pack?: number;
}
export type Painter = (t: number, o: PaintOpts) => void;

/** Place a painter with its feet at (x, y), scaled, flipped by `dir`. */
export function put(
  fn: Painter,
  x: number,
  y: number,
  s: number,
  dir: number,
  t: number,
  o: PaintOpts = {},
): void {
  c.save();
  c.translate(x, y - (o.hop || 0));
  c.scale(s * dir, s * (o.sy || 1));
  if (o.a != null) c.globalAlpha = o.a;
  fn(t, o);
  c.restore();
}

/** A stroked ellipse with an ink under-stroke; draws at the current origin. */
export function ring(
  rx: number,
  ry: number,
  col: string,
  lw: number,
  dash: number[],
  off: number,
): void {
  c.beginPath();
  c.ellipse(0, 0, Math.max(1, rx), Math.max(0.4, ry), 0, 0, TAU);
  c.setLineDash(dash);
  c.lineDashOffset = off;
  c.lineCap = 'round';
  const A = c.globalAlpha;
  c.strokeStyle = INK;
  c.lineWidth = lw + 2.6;
  c.globalAlpha = A * 0.6;
  c.stroke();
  c.globalAlpha = A;
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.stroke();
  c.setLineDash([]);
}
/** The four blessing bands: [rx, ry, colour, width, dash, spin]. */
export const BAND: readonly (readonly [number, number, string, number, number[], number])[] = [
  [27, 9.5, '#b9d67e', 3.6, [24, 9], 8],
  [38, 14, '#ffe09a', 2.2, [2, 7], -9],
  [50, 19, '#f08a4c', 4.5, [15, 10], 12],
  [62, 23.5, '#9fd0dc', 3, [9, 7], -7],
];
export function bands(x: number, y: number, t: number, k: readonly number[]): void {
  c.save();
  c.translate(x, y + 1);
  const m = Math.max(k[0]!, k[1]!, k[2]!, k[3] || 0);
  if (m > 0) dab(0, 0, 50 * m, 19 * m, '#ffd983', 0.16);
  for (let i = 3; i >= 0; i--) {
    if (k[i]! > 0) {
      const b = BAND[i]!;
      ring(b[0] * k[i]!, b[1] * k[i]!, b[2], b[3], b[4], t * b[5]);
    }
  }
  c.restore();
}
export function flame(x: number, y: number, w: number, h: number, col: string, lw: number): void {
  blob(
    [x - w, y, x - w * 0.8, y - h * 0.45, x + w * 0.1, y - h, x + w * 0.75, y - h * 0.4, x + w, y],
    col,
    lw,
    0.7,
    '#8a3a2a',
  );
}
export function heart(x: number, y: number, s: number, a: number): void {
  c.save();
  c.globalAlpha = a;
  blob(
    [
      x,
      y + s * 1.3,
      x - s * 1.2,
      y,
      x - s * 0.9,
      y - s * 0.9,
      x,
      y - s * 0.3,
      x + s * 0.9,
      y - s * 0.9,
      x + s * 1.2,
      y,
    ],
    '#d9623a',
    1.1,
    0.3,
  );
  c.restore();
}
export function spark4(x: number, y: number, s: number, col?: string): void {
  line([x - s, y, x + s, y], col || '#fff0bf', 1.6, 0, 0.3);
  line([x, y - s, x, y + s], col || '#fff0bf', 1.6, 0, 0.3);
}
export function eye(x: number, y: number, r: number, bl?: unknown, hpy?: unknown): void {
  if (hpy) line([x - r, y + 0.6, x, y - r * 0.8, x + r, y + 0.6], INK, 1.2, 1, 0.1);
  else {
    dab(x, y, r * 0.8, bl ? 0.4 : r, INK);
    if (!bl) dab(x + r * 0.3, y - r * 0.35, r * 0.32, r * 0.32, '#f6ead0');
  }
}

/** Mix two `#rrggbb` colours. */
export function mixc(a: string, b: string, u: number): string {
  let r = '#';
  for (let i = 1; i < 7; i += 2) {
    const x = Number.parseInt(a.slice(i, i + 2), 16);
    const y = Number.parseInt(b.slice(i, i + 2), 16);
    r += `0${Math.round(x + (y - x) * u).toString(16)}`.slice(-2);
  }
  return r;
}
/** `#rrggbb` to sRGB 0..1 triple. */
export function rgb01(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16) / 255,
    Number.parseInt(hex.slice(3, 5), 16) / 255,
    Number.parseInt(hex.slice(5, 7), 16) / 255,
  ];
}
export function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
