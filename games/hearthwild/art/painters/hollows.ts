// Hollows designed for the game in the artifact's hand: dark bodies ('#262030') with a cold
// edge ('#737a98'), frost slit eyes and a ring eye. Frost is used for harm only.
// Stalker is the artifact's `hollow` (characters.ts). Origin at the feet, facing right.
import {
  blob,
  c,
  dab,
  el,
  flame,
  INK,
  line,
  type Painter,
  type PaintOpts,
  poly,
  TAU,
} from '../ink';

const E = '#737a98';
const D = '#262030';
const VEIN = '#4d5270';
const COLD_FROST = '#bfeee6';
const COLD_SLIT = '#c8f2ea';
// The light a Hollow is painted with: frost, or gold while `companion` paints a waking one.
let FROST = COLD_FROST;
let SLIT = COLD_SLIT;

function pulse(t: number, o: PaintOpts): number {
  if (o.broken) return 0;
  if (o.hurt) return 0.3;
  if (o.pose === 'windup') return 1;
  return 0.75 + 0.25 * Math.sin(t * 2.6);
}
/** A ring that has gone out: darker than the body's edge, so a broken Hollow reads as dark. */
const DEAD = '#565c78';
/**
 * The ring eye every Hollow carries: frost glow, dark core, thin cold ring. Broken, the light is
 * out: an empty socket, the ring snapped open in two places and a crack run through it.
 */
function ringEye(x: number, y: number, r: number, p: number, broken?: number): void {
  if (broken) {
    blob(el(x, y, r, r, 10), '#17131e', 1.1, 0.4, DEAD);
    c.lineWidth = 1.5;
    c.strokeStyle = DEAD;
    c.beginPath();
    c.arc(x, y, r * 1.09, 0.5, 2.5);
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 1.09, 3.3, 5.5);
    c.stroke();
    line(
      [
        x - r * 0.6,
        y - r * 0.95,
        x - r * 0.05,
        y - r * 0.15,
        x - r * 0.4,
        y + r * 0.3,
        x + r * 0.45,
        y + r,
      ],
      E,
      1.5,
      0,
      0.3,
    );
    line([x - r * 0.05, y - r * 0.15, x + r * 0.55, y - r * 0.4], E, 1.1, 0, 0.3);
    return;
  }
  const A = c.globalAlpha;
  c.globalAlpha = A * p;
  blob(el(x, y, r, r, 10), FROST, 0, 0.4);
  c.globalAlpha = A;
  blob(el(x, y, r * 0.52, r * 0.52, 8), '#17131e', 1.1, 0.3, E);
  c.beginPath();
  c.arc(x, y, r * 1.09, 0, TAU);
  c.lineWidth = 1.3;
  c.strokeStyle = E;
  c.stroke();
}
/** A shut eye where a frost slit was: a short dark line (broken Hollows). */
function shut(x: number, y: number, w: number): void {
  line([x, y + 0.5, x + w, y + 1.5], DEAD, 1.2, 0, 0.2);
}
function slit(x: number, y: number, w: number, dir: number): void {
  poly([x, y - 1.5 * dir, x + w, y + 1.5 * dir, x + w * 0.2, y + 2.5], SLIT, 0, 0.2);
}
function leanBy(o: PaintOpts): void {
  if (o.lean) c.rotate(o.lean);
}

/** Flit: a small ragged thing on the wing; comes in threes. */
export function flit(t: number, o: PaintOpts): void {
  const flap = o.broken ? -0.6 : Math.sin((o.step != null ? o.step : t * 3) * TAU);
  const p = pulse(t, o);
  const up = o.broken ? 6 : 24 + Math.sin(t * 3 + (o.ph || 0)) * 1.5;
  dab(0, 2, 10, 2.6, INK, 0.3);
  c.translate(0, -up);
  leanBy(o);
  for (let s = -1; s <= 1; s += 2) {
    poly(
      [
        s * 3,
        -2,
        s * 13,
        -9 - flap * 8,
        s * 23,
        -4 - flap * 11,
        s * 17,
        -1 - flap * 4,
        s * 20,
        5 - flap * 5,
        s * 10,
        3,
      ],
      D,
      1.3,
      0.5,
      E,
    );
  }
  poly([-5, 6, -6, -4, -4, -11, -1, -7, 2, -12, 6, -4, 5, 6, 2, 3, 0, 9, -2, 3], D, 1.4, 0.4, E);
  const bk = o.pose === 'attack' ? 9 : o.pose === 'windup' ? -2 : 0;
  poly([4, -3, 12 + bk, 1, 4, 3], '#3a3448', 1.1, 0.3, E);
  ringEye(0, -1, 4.2, p, o.broken);
}

/** Spitter: squat, long-throated; lobs a frost shard. */
export function spitter(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.9 + (o.ph || 0)) * 1.2;
  const p = pulse(t, o);
  const wind = o.pose === 'windup';
  const atk = o.pose === 'attack';
  const n = wind ? -4 : atk ? 3 : 0;
  const ext = atk ? 9 : wind ? -5 : 0;
  const sac = o.broken ? 0.5 : wind ? 1.5 : atk ? 0.7 : 1;
  dab(0, 2, 23, 5, INK, 0.4);
  leanBy(o);
  poly(
    [
      -18,
      0,
      -21,
      -14,
      -13,
      -25 + s,
      0,
      -28 + s,
      12,
      -24 + s,
      19,
      -12,
      18,
      0,
      12,
      -4,
      6,
      2,
      0,
      -4,
      -6,
      2,
      -12,
      -4,
    ],
    D,
    1.5,
    0.6,
    E,
  );
  line([-12, -18, -8, -12, -11, -6], VEIN, 1, 0, 0.4);
  poly([-12, -24 + s, -17, -36 + s, -9, -29 + s], D, 1.3, 0.4, E);
  const A = c.globalAlpha;
  c.globalAlpha = A * p;
  blob(el(5, -14, 7 * sac, 7.5 * sac, 9), FROST, 0, 0.4);
  c.globalAlpha = A;
  c.beginPath();
  c.arc(5, -14, 7.6 * sac, 0, TAU);
  c.lineWidth = 1.2;
  c.strokeStyle = E;
  c.stroke();
  poly(
    [
      1,
      -24 + s,
      3 + ext * 0.4,
      -40 + n,
      8 + ext * 0.7,
      -49 + n,
      16 + ext,
      -46 + n,
      14 + ext * 0.6,
      -38 + n,
      12,
      -24 + s,
    ],
    D,
    1.5,
    0.5,
    E,
  );
  poly(
    [7 + ext, -50 + n, 22 + ext, -58 + n, 27 + ext, -49 + n, 22 + ext, -41 + n, 11 + ext, -42 + n],
    D,
    1.5,
    0.5,
    E,
  );
  if (!o.broken) {
    slit(10 + ext, -49 + n, 6, 1);
    dab(24.5 + ext, -49.5 + n, 2.6, 4.2, FROST, p);
  }
  if (atk) poly([34 + ext, -50, 41 + ext, -55, 48 + ext, -50, 41 + ext, -45], SLIT, 1.2, 0.4, E);
}

/** Brute: slow and heavy; a big slam. */
export function brute(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.7 + (o.ph || 0)) * 1.4;
  const p = pulse(t, o);
  const wind = o.pose === 'windup';
  const atk = o.pose === 'attack';
  const ay = wind ? -58 : atk ? 4 : 0;
  const ax = wind ? -8 : atk ? 6 : 0;
  dab(0, 3, 44, 8.5, INK, 0.42);
  leanBy(o);
  poly([-24, 2, -26, -14, -10, -14, -8, 2], D, 1.5, 0.5, E);
  poly([8, 2, 10, -14, 26, -14, 24, 2], D, 1.5, 0.5, E);
  // Far arm.
  poly(
    [
      -26,
      -50 + s,
      -40 - ax,
      -36 + s + ay * 0.5,
      -44 - ax,
      -12 + ay,
      -34 - ax,
      -10 + ay,
      -30,
      -30 + s,
    ],
    D,
    1.5,
    0.6,
    E,
  );
  blob(el(-40 - ax, -6 + ay, 10, 8.5, 8), D, 1.5, 0.6, E);
  poly(
    [
      -30,
      -4,
      -34,
      -30,
      -29,
      -52 + s,
      -15,
      -65 + s,
      -5,
      -58 + s,
      2,
      -71 + s,
      10,
      -60 + s,
      24,
      -57 + s,
      34,
      -36,
      31,
      -4,
      22,
      -9,
      12,
      -2,
      0,
      -9,
      -12,
      -2,
      -22,
      -9,
    ],
    D,
    1.7,
    0.6,
    E,
  );
  line([-22, -44, -16, -34, -21, -24], VEIN, 1.1, 0, 0.4);
  line([22, -40, 17, -30, 21, -20], VEIN, 1.1, 0, 0.4);
  if (!o.broken) {
    slit(-9, -55 + s, 7, 1);
    slit(5, -55 + s, 7, -1);
  }
  ringEye(1, -32, 12, p, o.broken);
  // Near arm.
  poly(
    [26, -52 + s, 42 + ax, -38 + s + ay * 0.5, 47 + ax, -12 + ay, 37 + ax, -10 + ay, 31, -30 + s],
    D,
    1.5,
    0.6,
    E,
  );
  blob(el(43 + ax, -5 + ay, 11, 9, 8), D, 1.6, 0.6, E);
  if (atk) {
    c.save();
    c.globalAlpha *= 0.8;
    line([56, 2, 68, -4], FROST, 1.6, 0, 0.5);
    line([58, 6, 74, 6], FROST, 1.6, 0, 0.5);
    line([-54, 2, -66, -4], FROST, 1.6, 0, 0.5);
    line([-56, 6, -72, 6], FROST, 1.6, 0, 0.5);
    c.restore();
  }
}

/** Wick: a cold lamp planted in the ground. `broken` = snapped and dark. */
export function wick(t: number, o: PaintOpts): void {
  const f = 1 + 0.2 * Math.sin(t * 9) + 0.1 * Math.sin(t * 17);
  const p = o.hurt ? 0.4 : 1;
  dab(0, 2, 13, 3.6, INK, 0.36);
  line([-2, 0, -8, 1, -13, 4], D, 2.6, 0, 0.4);
  line([2, 0, 8, 2, 12, 5], D, 2.6, 0, 0.4);
  if (o.broken) {
    poly([-3, 0, -3, -18, 0, -14, 3, -19, 3, 0], D, 1.4, 0.4, E);
    c.save();
    c.translate(15, -3);
    c.rotate(1.35);
    poly([-8, -20, 8, -20, 9, 0, -9, 0], '#17131e', 1.4, 0.4, E);
    poly([-10, -24, 10, -24, 7, -20, -7, -20], D, 1.2, 0.3, E);
    line([0, -20, 0, 0], E, 1, 0, 0.2);
    line([-5, -15, 2, -9, -3, -4], '#3a3448', 1.2, 0, 0.3);
    c.restore();
    return;
  }
  leanBy(o);
  poly([-3, 0, -2, -20, -4, -37, 4, -38, 2, -20, 3, 0], D, 1.4, 0.4, E);
  line([-1, -30, 1, -18, -1, -8], VEIN, 1, 0, 0.3);
  poly([-8, -60, 8, -60, 9, -38, -9, -38], '#17131e', 1.4, 0.4, E);
  c.save();
  c.globalAlpha *= p;
  flame(0, -40, 5.5, 15 * f, FROST, 0);
  flame(0, -40, 3, 9 * f, '#e9fbf7', 0);
  c.restore();
  line([0, -60, 0, -38], E, 1, 0, 0.1);
  line([-4.5, -60, -5, -38], E, 0.8, 0, 0.1);
  line([4.5, -60, 5, -38], E, 0.8, 0, 0.1);
  poly([-10, -64, 10, -64, 7, -60, -7, -60], D, 1.2, 0.3, E);
  line([0, -64, 0, -72, 3, -75], D, 2, 0, 0.3);
}

/* ---------- companion Hollows: the hollowed kin of each keeper species ---------- */

function hTwig(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.8 + (o.ph || 0)) * 1.2;
  const p = pulse(t, o);
  const lg = o.walk ? Math.sin((o.step || 0) * TAU) * 4 : 0;
  const L = [
    [-12, -13 - lg],
    [-6, -6 + lg],
    [7, 7 - lg],
    [12, 13 + lg],
  ];
  dab(0, 2, 20, 4.5, INK, 0.4);
  leanBy(o);
  for (let i = 0; i < 4; i++) {
    line([L[i]![0]!, -22, L[i]![1]!, -2], E, 4.4, 0, 0.3);
    line([L[i]![0]!, -22, L[i]![1]!, -2], D, 2.6, 0, 0.3);
  }
  poly(
    [-20, -20, -22, -32, -8, -40 + s, 9, -37 + s, 17, -27, 12, -17, -2, -20, -10, -15],
    D,
    1.6,
    0.6,
    E,
  );
  poly([-20, -26, -27, -34, -24, -24], D, 1.2, 0.4, E);
  const dn = o.pose === 'attack' ? 0.7 : o.pose === 'windup' ? -0.3 : 0;
  c.save();
  c.translate(8, -30);
  c.rotate(dn);
  c.translate(-8, 30);
  poly(
    [4, -33, 10, -52 + s, 17, -60 + s, 28, -55 + s, 33, -47 + s, 24, -43 + s, 15, -26],
    D,
    1.6,
    0.5,
    E,
  );
  line([18, -58 + s, 16, -72 + s, 10, -80 + s], D, 2.4, 0, 0.4);
  line([16, -72 + s, 22, -82 + s], D, 2, 0, 0.4);
  line([22, -58 + s, 27, -72 + s, 34, -78 + s], D, 2.4, 0, 0.4);
  line([27, -72 + s, 25, -84 + s], D, 2, 0, 0.4);
  line([18, -58 + s, 16, -72 + s, 10, -80 + s], E, 0.8, 0, 0.4);
  line([22, -58 + s, 27, -72 + s, 34, -78 + s], E, 0.8, 0, 0.4);
  if (o.broken) shut(20, -52 + s, 7);
  else slit(20, -52 + s, 7, 1);
  c.restore();
  ringEye(-3, -28, 6.5, p, o.broken);
}
function hMoss(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.9 + (o.ph || 0)) * 1.4;
  const p = pulse(t, o);
  dab(0, 2, 27, 5.5, INK, 0.4);
  leanBy(o);
  line([-18, -12, -29, -20, -31, -36 + s], D, 2.4, 0, 0.5);
  line([-29, -20, -36, -22], D, 1.6, 0, 0.4);
  poly(
    [
      -22,
      0,
      -26,
      -18 + s,
      -19,
      -34 + s,
      -8,
      -38 + s,
      -3,
      -46 + s,
      3,
      -39 + s,
      14,
      -37 + s,
      24,
      -22 + s,
      23,
      0,
      15,
      -5,
      8,
      2,
      0,
      -5,
      -8,
      2,
      -15,
      -5,
    ],
    D,
    1.7,
    0.6,
    E,
  );
  line([-14, -30 + s, -9, -34 + s, -4, -30 + s, 2, -36 + s, 8, -31 + s], VEIN, 1.1, 0, 0.4);
  line([2, -40 + s, 3, -52 + s, 9, -57 + s], D, 2, 0, 0.3);
  line([3, -52 + s, -3, -56 + s], D, 1.6, 0, 0.3);
  if (o.broken) {
    shut(4, -27 + s, 7);
    shut(14, -26 + s, 6);
  } else {
    slit(4, -27 + s, 7, 1);
    slit(14, -26 + s, 6, -1);
  }
  ringEye(-2, -14, 8, p, o.broken);
}
function hPail(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.9 + (o.ph || 0)) * 1.2;
  const p = pulse(t, o);
  const gape = o.pose === 'attack' ? 9 : o.pose === 'windup' ? -3 : 0;
  dab(0, 2, 21, 5, INK, 0.4);
  leanBy(o);
  poly([-10, 0, -3, -6, 2, 0], D, 1.2, 0.3, E);
  poly([2, 0, 9, -6, 14, 0], D, 1.2, 0.3, E);
  poly([-13, -12, -27, -22, -23, -11, -29, -5, -13, -6], D, 1.3, 0.5, E);
  poly(
    [-16, -8, -17, -22 + s, -9, -32 + s, 3, -34 + s, 14, -27 + s, 17, -14, 12, -3, -8, -2],
    D,
    1.7,
    0.6,
    E,
  );
  line([-3, -41 + s, -8, -50 + s], D, 2.6, 0, 0.4);
  line([1, -42 + s, 0, -52 + s], D, 2.6, 0, 0.4);
  line([5, -42 + s, 9, -50 + s], D, 2.6, 0, 0.4);
  poly(
    [-2, -30 + s, -3, -40 + s, 6, -45 + s, 16, -40 + s, 17, -31 + s, 8, -27 + s],
    D,
    1.6,
    0.5,
    E,
  );
  poly(
    [13, -40 + s, 42, -36 + s - gape * 0.4, 40, -32 + s - gape * 0.3, 14, -33 + s],
    '#2e2740',
    1.4,
    0.4,
    E,
  );
  poly(
    [
      13,
      -33 + s,
      26,
      -17 + s + gape,
      40,
      -31 + s + gape * 0.3,
      30,
      -27 + s + gape * 0.5,
      22,
      -30 + s,
    ],
    D,
    1.5,
    0.5,
    E,
  );
  if (o.broken) shut(7, -39 + s, 6);
  else slit(7, -39 + s, 6, 1);
  ringEye(0, -17 + s, 7.5, p, o.broken);
}
function hGrub(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.9 + (o.ph || 0)) * 1;
  const p = pulse(t, o);
  const sw = o.pose === 'windup' ? -1.1 : o.pose === 'attack' ? 0.5 : 0;
  dab(0, 2, 30, 5.5, INK, 0.4);
  leanBy(o);
  poly([-28, -4, -30, -10, -22, -12, -20, -3], D, 1.2, 0.4, E);
  poly([-18, 2, -19, -6, -6, -6, -6, 2], D, 1.3, 0.4, E);
  poly([-26, -6, -29, -21 + s, -17, -32 + s, 2, -32 + s, 14, -24, 14, -4, -4, 1], D, 1.8, 0.6, E);
  line([-20, -24 + s, -9, -31 + s, 3, -28 + s], VEIN, 1.4, 0, 0.3);
  poly([7, -28, 19, -32, 29, -25, 40, -15, 28, -6, 12, -5], D, 1.7, 0.5, E);
  poly([5, -27, 9, -40, 14, -34, 19, -50, 23, -36, 28, -33, 25, -27], '#3a3448', 1.4, 0.5, E);
  // The horn's seam and the tusks carry its frost: lit while it is up, dull once it is down.
  line([19, -50, 19, -36], o.broken ? DEAD : FROST, 1, 0, 0.2);
  if (o.broken) shut(21, -21, 7);
  else slit(21, -21, 7, 1);
  c.save();
  c.translate(9, -9);
  c.rotate(sw);
  poly([0, -2, 12, -4, 14, 5, 2, 6], D, 1.4, 0.4, E);
  poly([12, -3, 26, 0, 13, 2], o.broken ? DEAD : SLIT, 1, 0.2, E);
  poly([13, 3, 27, 7, 12, 7], o.broken ? DEAD : SLIT, 1, 0.2, E);
  c.restore();
  ringEye(-8, -17 + s, 7, p, o.broken);
}
function hKiln(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.7 + (o.ph || 0)) * 1;
  const p = pulse(t, o);
  const nod = o.pose === 'attack' ? 6 : o.pose === 'windup' ? -5 : 0;
  dab(4, 3, 54, 9.5, INK, 0.42);
  leanBy(o);
  poly([40, -14, 52, -12, 57, -5, 44, -6], D, 1.4, 0.4, E);
  blob(el(-28, -3, 9, 7, 7), D, 1.5, 0.4, E);
  blob(el(28, -2, 9.5, 7, 7), D, 1.5, 0.4, E);
  poly(
    [17, -56 + s, 15, -78 + s, 21, -72 + s, 24, -88 + s, 28, -74 + s, 34, -82 + s, 33, -52 + s],
    D,
    1.6,
    0.6,
    E,
  );
  c.save();
  c.translate(0, nod);
  poly(
    [-22, -8, -40, -13, -60, -20, -66, -33, -56, -45, -39, -44, -30, -33, -20, -28],
    D,
    1.7,
    0.6,
    E,
  );
  if (o.broken) shut(-55, -36, 9);
  else slit(-55, -36, 9, -1);
  line([-64, -27, -56, -23, -47, -25], VEIN, 1.3, 0, 0.2);
  c.restore();
  poly(
    [-36, -8, -39, -30, -25, -53 + s, 2, -64 + s, 27, -57 + s, 44, -36, 46, -8, 5, -2],
    D,
    2,
    0.6,
    E,
  );
  for (let i = 0; i < 4; i++) {
    const y = -50 + i * 11;
    line([-36, y + 2, 0, y - 1, 44, y + 2], VEIN, 1, 0, 0.4);
  }
  // A cold fire where the warm one burned.
  poly(
    [-10, -6, -10, -29, -3, -39, 5, -42, 13, -39, 20, -29, 20, -6, 5, -4],
    '#17131e',
    1.7,
    0.4,
    E,
  );
  if (o.broken) {
    // The cold fire is out: a dead hearth, its ring snapped and cracked through.
    c.lineWidth = 1.5;
    c.strokeStyle = DEAD;
    c.beginPath();
    c.arc(5, -22, 13.5, 0.5, 2.5);
    c.stroke();
    c.beginPath();
    c.arc(5, -22, 13.5, 3.3, 5.5);
    c.stroke();
    line([-3, -34, 5, -23, 1, -16, 11, -8], E, 1.6, 0, 0.3);
    line([5, -23, 13, -27], E, 1.1, 0, 0.3);
    dab(5, -8, 7, 2, DEAD, 0.7);
  } else {
    c.save();
    c.globalAlpha *= p;
    flame(5, -7, 8, 26, FROST, 0);
    flame(5, -7, 4.5, 15, '#e9fbf7', 0);
    c.restore();
    c.beginPath();
    c.arc(5, -22, 13.5, 0, TAU);
    c.lineWidth = 1.3;
    c.strokeStyle = E;
    c.stroke();
  }
  blob(el(-12, 2, 9.5, 6.5, 7), D, 1.5, 0.4, E);
  blob(el(14, 3, 9.5, 6.5, 7), D, 1.5, 0.4, E);
}
function hMoth(t: number, o: PaintOpts): void {
  const f = o.broken ? 0 : Math.abs(Math.sin(o.step != null ? o.step * Math.PI : t * 9));
  const wy = 0.4 + f * 0.6;
  const p = pulse(t, o);
  const up = o.broken ? 0 : 34 + Math.sin(t * 2.4) * 3;
  dab(0, 2, 16, 4, INK, 0.34);
  c.translate(0, -up);
  leanBy(o);
  for (let s = -1; s <= 1; s += 2) {
    c.save();
    c.scale(s, 1);
    c.translate(4, -22);
    c.scale(1, wy);
    poly([0, 0, 8, -20, 19, -14, 27, -19, 25, -4, 29, 0, 10, 4], D, 1.5, 0.5, E);
    poly([0, 4, 14, 5, 21, 12, 17, 20, 12, 15, 8, 19], D, 1.3, 0.4, E);
    line([6, -3, 13, -9, 20, -11], VEIN, 1.1, 0, 0.3);
    c.restore();
  }
  blob(el(0, -9, 5.5, 7.5, 8), '#17131e', 1.4, 0.3, E);
  if (o.broken) line([-2, -14, 1, -9, -1, -5], E, 1.2, 0, 0.3);
  else dab(0, -9, 3.6, 5.6, FROST, p);
  blob(el(0, -19, 6.5, 7.5, 8), D, 1.4, 0.3, E);
  blob(el(0, -30, 6.5, 6, 8), D, 1.5, 0.3, E);
  if (o.broken) {
    shut(-6, -31, 5);
    shut(1, -31, 5);
  } else {
    slit(-6, -31, 5, -1);
    slit(1, -31, 5, 1);
  }
  line([-2, -36, -6, -40, -4, -43, -9, -48], E, 1.3, 0, 0.3);
  line([2, -36, 6, -40, 4, -43, 9, -48], E, 1.3, 0, 0.3);
}

const COMPANION: Record<string, Painter> = {
  twigjack: hTwig,
  tumblemoss: hMoss,
  pailican: hPail,
  grubble: hGrub,
  kilnback: hKiln,
  glimmoth: hMoth,
};
/** Painted size of a companion Hollow relative to its keeper. */
export const COMPANION_SCALE = 1.6;
/** The large companion Hollow of a keeper species. */
export function companion(species: string): Painter {
  const fn = COMPANION[species];
  if (!fn) throw new Error(`companion(): unknown species ${species}`);
  return (t, o) => {
    c.scale(COMPANION_SCALE, COMPANION_SCALE);
    if (!o.warm) {
      fn(t, o);
      return;
    }
    // The ember is back (story plates): the same drawing with gold where the frost was.
    FROST = '#ffd983';
    SLIT = '#ffe9b0';
    try {
      fn(t, o);
    } finally {
      FROST = COLD_FROST;
      SLIT = COLD_SLIT;
    }
  };
}
