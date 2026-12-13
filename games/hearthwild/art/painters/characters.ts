// The nine characters of the pitch artifact, ported line for line (origin at the feet, facing
// right), with small pose extensions that leave the idle drawing untouched.
import {
  blob,
  c,
  dab,
  el,
  eye,
  getSeed,
  INK,
  line,
  type PaintOpts,
  path,
  poly,
  setSeed,
  TAU,
} from '../ink';

function blinkOf(o: PaintOpts, auto: boolean): boolean {
  return o.blink != null ? o.blink > 0 : auto;
}
function lean(o: PaintOpts): void {
  if (o.lean) c.rotate(o.lean);
}
/** Short "startled" ticks above a head. */
export function ticks(x: number, y: number, col = INK): void {
  line([x - 6, y - 2, x - 9, y - 8], col, 1.4, 0, 0.3);
  line([x, y - 4, x, y - 11], col, 1.4, 0, 0.3);
  line([x + 6, y - 2, x + 9, y - 8], col, 1.4, 0, 0.3);
}
/** A berry held or eaten. */
function berryAt(x: number, y: number): void {
  blob(el(x, y, 3.2, 3.2, 6), '#d9623a', 1.1, 0.2);
  line([x, y - 3, x + 2, y - 6], '#3f5a3a', 1.3, 0, 0.1);
}
/** A tied bundle carried on a back. */
function bundle(x: number, y: number): void {
  blob([x - 9, y + 4, x - 8, y - 4, x + 8, y - 5, x + 9, y + 4], '#8a6a50', 1.4, 0.4);
  line([x - 3, y - 4, x - 3, y + 4], INK, 1.2, 0, 0.2);
  line([x + 3, y - 5, x + 3, y + 4], INK, 1.2, 0, 0.2);
}

/** Staff swing angle for the hero's poses (radians, clockwise = forward). */
function staffAngle(o: PaintOpts): number {
  const u = o.u || 0;
  switch (o.pose) {
    case 'strike1':
      return -0.9 + 2.4 * u;
    case 'strike2':
      return 1.5 - 2.3 * u;
    case 'strike3':
      return -1.4 + 3.3 * u;
    case 'kneel':
      return 0.5;
    case 'hurt':
      return -0.35;
    default:
      return 0;
  }
}

export function hero(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 2) * 0.8;
  const sw = Math.sin(t * 1.5) * 2;
  const bl = blinkOf(o, t % 4.2 < 0.13);
  const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
  const ang = staffAngle(o);
  const u = o.u || 0;
  dab(0, 1, 13, 4, INK, 0.32);
  lean(o);
  if (o.pose === 'sidestep') {
    c.save();
    c.globalAlpha *= 0.7;
    line([-20, -30, -34, -29], '#f6ead0', 1.6, 0, 0.6);
    line([-22, -18, -40, -17], '#f6ead0', 1.6, 0, 0.6);
    line([-20, -6, -32, -5], '#f6ead0', 1.6, 0, 0.6);
    c.restore();
  }
  blob(el(-5 + st * 2.5, -Math.max(0, st) * 1.6, 4.5, 3, 6), '#4a3836', 1.3, 0.3);
  blob(el(5 - st * 2.5, -Math.max(0, -st) * 1.6, 4.5, 3, 6), '#4a3836', 1.3, 0.3);
  if (!o.noLantern) {
    c.save();
    if (ang) {
      c.translate(15, -14 + b);
      c.rotate(ang);
      c.translate(-15, 14 - b);
    }
    line(
      [16, 2, 16, -22, 16.5, -47 + b, 20, -52 + b, 26, -51 + b, 27.5, -46 + b],
      INK,
      3.2,
      1,
      0.2,
    );
    line(
      [16, 2, 16, -22, 16.5, -47 + b, 20, -52 + b, 26, -51 + b, 27.5, -46 + b],
      '#8a6a50',
      1.4,
      1,
      0.2,
    );
    c.save();
    c.translate(27.5, -46 + b);
    c.rotate(sw * 0.04 - ang * 0.6);
    poly([-3, 1, 3, 1, 4, 3, -4, 3], '#4a3836', 1, 0.2);
    poly([-4, 3, 4, 3, 4.5, 12, -4.5, 12], o.cold ? '#bfeee6' : '#ffd983', 1.3, 0.3);
    line([0, 3, 0, 12], INK, 0.9, 0, 0.1);
    poly([-5, 12, 5, 12, 4, 14, -4, 14], '#4a3836', 1, 0.2);
    c.restore();
    c.restore();
    if (o.pose?.startsWith('strike') && u > 0.3 && u < 0.95) {
      // The swing's smear: a crescent of lantern light along the staff tip's arc.
      const dir = o.pose === 'strike2' ? -1 : 1;
      const a1 = ang - Math.PI / 2 + 0.25 * dir;
      const a0 = a1 - dir * (o.pose === 'strike3' ? 1.5 : 1.1);
      c.save();
      c.lineCap = 'round';
      c.beginPath();
      c.arc(15, -14 + b, 46, Math.min(a0, a1), Math.max(a0, a1));
      c.globalAlpha *= 0.4;
      c.strokeStyle = '#ffd983';
      c.lineWidth = 7;
      c.stroke();
      c.globalAlpha *= 2;
      c.strokeStyle = '#fff0bf';
      c.lineWidth = 2.2;
      c.stroke();
      c.restore();
    }
  }
  blob(
    [-11, -1, -14, -13, -9, -25 + b, 0, -28 + b, 9, -25 + b, 14, -13, 11, -1, 0, 1.5],
    '#3f6777',
    1.7,
    0.5,
  );
  dab(7, -12, 4, 10, '#2d4d5c', 0.55, 0.15);
  line([-8, -24 + b, 2, -12, 7, -6], '#c9a25a', 1.8, 0, 0.3);
  blob(el(8, -5, 4.5, 4, 6), '#8a5a3c', 1.3, 0.3);
  blob(el(o.berry || o.offer ? 17 : 14.5, -16 + b, 3.4, 3, 6), '#ecd0a8', 1.2, 0.3);
  if (o.berry) {
    blob(el(22, -17 + b, 3.2, 3.2, 6), '#d9623a', 1.1, 0.2);
    line([22, -20 + b, 24, -23 + b], '#3f5a3a', 1.3, 0, 0.1);
  }
  blob(
    [-7, -25 + b, -14, -22 + b + sw * 0.4, -21, -17 + b + sw, -18, -24 + b + sw * 0.5],
    '#e0a83e',
    1.3,
    0.4,
  );
  blob([-8, -24 + b, 0, -20.5 + b, 8, -24 + b, 6, -27.5 + b, -6, -27.5 + b], '#e0a83e', 1.3, 0.4);
  blob(el(0, -32 + b, 8, 7.5, 9), '#ecd0a8', 1.5, 0.35);
  dab(-5.3, -29.3 + b, 2, 1.3, '#d9805e', 0.55);
  dab(5.3, -29.3 + b, 2, 1.3, '#d9805e', 0.55);
  dab(-3, -31.3 + b, 1.15, bl ? 0.3 : 1.6, INK);
  dab(3.2, -31.3 + b, 1.15, bl ? 0.3 : 1.6, INK);
  if (o.pose === 'hurt') blob(el(0, -27.6 + b, 1.5, 1.3, 5), '#7a3d30', 0.8, 0.1);
  else line([-1.8, -28 + b, 0, -27.2 + b, 1.8, -28 + b], INK, 0.9, 1, 0.1);
  blob(el(0, -40 + b, 20, 5.6, 11), '#d2ac62', 1.6, 0.5);
  blob(
    [
      -9,
      -41 + b,
      -7,
      -52 + b,
      -1,
      -59 + b,
      6,
      -62 + b,
      9.5,
      -58 + b,
      6,
      -54 + b,
      9,
      -42 + b,
      0,
      -38.5 + b,
    ],
    '#c79d54',
    1.6,
    0.5,
  );
  line([-8.6, -43.5 + b, 0, -41 + b, 8.6, -43.5 + b], '#a8483c', 2.4, 1, 0.2);
  if (o.pose === 'hurt') {
    line([-16, -50, -22, -56], '#bfeee6', 1.5, 0, 0.3);
    line([-19, -42, -27, -44], '#bfeee6', 1.5, 0, 0.3);
  }
}

export function kiln(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 1.3) * 0.7;
  const nod = Math.sin(t * 0.9) * 1.2 + (o.eat ? 5 : 0) + (o.sleep ? 4 : 0);
  const bl = blinkOf(o, (t + 1.7) % 5 < 0.14) || !!o.sleep;
  const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
  const hot = o.work ? 1 + 0.25 * Math.sin((o.step || 0) * TAU) : 1;
  dab(4, 3, 50, 9, INK, 0.32);
  blob([40, -14, 50, -12, 54, -6, 44, -6], '#98996a', 1.4, 0.4);
  blob(el(-28 + st * 3, -3, 9, 7, 7), '#8a8c60', 1.5, 0.4);
  blob(el(28 - st * 3, -2, 9.5, 7, 7), '#8a8c60', 1.5, 0.4);
  poly([17, -56 + b, 18, -80 + b, 32, -80 + b, 33, -52 + b], '#a2553f', 1.6, 0.6);
  poly([14, -80 + b, 36, -80 + b, 35, -86 + b, 15, -86 + b], '#6d4a40', 1.5, 0.5);
  line([18, -68 + b, 32, -68 + b], '#7a3d30', 1, 0, 0.4);
  c.save();
  c.translate(0, nod);
  blob(
    [-22, -8, -40, -13, -58, -21, -63, -33, -54, -44, -39, -43, -30, -33, -20, -28],
    '#a3a271',
    1.7,
    0.6,
  );
  dab(-44, -20, 12, 4, '#c4bf8a', 0.6, 0.3);
  if (o.happy) line([-52.5, -33.4, -49, -36.6, -45.5, -33.4], INK, 1.3, 1, 0.1);
  else {
    dab(-49, -34, 3.6, bl ? 0.5 : 3.6, '#f6ead0');
    dab(-50, -33.6, 1.7, bl ? 0.4 : 2, INK);
  }
  c.beginPath();
  c.arc(-49, -34, 5.8, 0, TAU);
  c.lineWidth = 1.2;
  c.strokeStyle = INK;
  c.stroke();
  line([-43.3, -35, -34, -37], INK, 1.1, 0, 0.2);
  line([-55, -41.5, -49, -43, -43.5, -41], INK, 1.6, 1, 0.2);
  line([-62.5, -28, -56, -24.5, -47, -25.5], INK, 1.3, 1, 0.2);
  dab(-60, -33, 0.9, 0.9, INK);
  dab(-42, -27, 3, 1.8, '#d9805e', 0.55);
  if (o.eat) berryAt(-64, -24);
  if (o.startled) ticks(-50, -48);
  c.restore();
  const sh = [-35, -8, -37, -30, -23, -52 + b, 2, -62 + b, 26, -56 + b, 43, -36, 45, -9, 5, -2];
  blob(sh, '#b5654a', 2, 0.6);
  c.save();
  const s0 = getSeed();
  path(sh, 1, 1, 0);
  c.clip();
  setSeed(s0);
  dab(-14, -44, 22, 12, '#c97a58', 0.7, -0.5);
  dab(30, -20, 14, 22, '#8f4a3a', 0.4, 0.2);
  for (let i = 0; i < 6; i++) {
    const y = -56 + i * 9 + b * (1 - i / 6);
    line([-40, y + 2, 0, y - 1, 46, y + 2], '#7e4034', 1, 1, 0.3);
    for (let x = -36 + (i % 2) * 7; x < 46; x += 14) line([x, y, x, y + 9], '#7e4034', 1, 0, 0.3);
  }
  c.restore();
  blob([-36, -9, 5, -3, 45, -10, 45, -4, 5, 3, -36, -3], '#6d4a40', 1.6, 0.5);
  blob([-10, -6, -10, -29, -3, -39, 5, -42, 13, -39, 20, -29, 20, -6, 5, -4], '#3b2b2e', 1.7, 0.4);
  if (o.sleep) {
    blob([-4, -8, -4, -14, 5, -18, 14, -14, 14, -8, 5, -7], '#c9623a', 0, 0.3);
  } else {
    blob([-6, -8, -6, -28, 5, -37, 16, -28, 16, -8, 5, -7], '#f09a44', 0, 0.3);
    blob(
      [-2, -9, -1, -9 - 15 * hot, 5, -9 - 22 * hot, 11, -9 - 15 * hot, 12, -9],
      '#ffe2a0',
      0,
      0.3,
    );
  }
  line([-6, -19, 16, -19], '#3b2b2e', 1.6, 0, 0.2);
  line([5, -37, 5, -7], '#3b2b2e', 1.6, 0, 0.2);
  dab(22, -18, 1.6, 1.6, '#c9a25a');
  blob(el(-12 - st * 3, 2, 9.5, 6.5, 7), '#98996a', 1.5, 0.4);
  blob(el(14 + st * 3, 3, 9.5, 6.5, 7), '#98996a', 1.5, 0.4);
  line([-17 - st * 3, 5, -16 - st * 3, 7], INK, 1, 0, 0.1);
  line([-12 - st * 3, 6, -12 - st * 3, 8], INK, 1, 0, 0.1);
  if (o.carry) bundle(8, -70 + b);
}

export function moss(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 2.2 + (o.ph || 0)) * 0.8;
  const bl = blinkOf(o, (t + 0.6) % 4.4 < 0.13) || !!o.sleep;
  const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
  dab(0, 2, 24, 5, INK, 0.3);
  lean(o);
  line([-17, -11, -26, -17, -28, -30 + b], '#3f5a3a', 2, 1, 0.3);
  blob(el(-23, -15, 4.2, 2.2, 5), '#7d9a4e', 1, 0.3);
  blob(el(-28, -22, 4.2, 2.2, 5), '#8fae5c', 1, 0.3);
  blob(el(-27, -31 + b, 3.6, 2.2, 5), '#7d9a4e', 1, 0.3);
  blob(el(-10 + st * 3, -1 - Math.max(0, st) * 1.5, 5.2, 3.6, 6), '#6e5f52', 1.3, 0.3);
  blob(el(10 - st * 3, -1 - Math.max(0, -st) * 1.5, 5.2, 3.6, 6), '#6e5f52', 1.3, 0.3);
  blob(
    [-20, -4, -23, -18 + b, -16, -32 + b, -2, -38 + b, 13, -34 + b, 22, -20 + b, 20, -5, 0, 0],
    '#6f8e4c',
    1.9,
    0.7,
  );
  dab(-8, -28 + b, 10, 6, '#8fae5c', 0.7, -0.4);
  dab(8, -9, 10, 5, '#8aa860', 0.5);
  line(
    [-15, -31 + b, -10, -36 + b, -5, -33 + b, 0, -39 + b, 5, -35 + b, 10, -38 + b, 15, -32 + b],
    '#3f5a3a',
    1.2,
    1,
    0.4,
  );
  dab(-12, -16 + b, 2.3, 2.3, '#f0b7a8');
  dab(-12, -16 + b, 0.8, 0.8, '#f2b54a');
  dab(-5, -9, 2, 2, '#f6ead0');
  dab(-5, -9, 0.7, 0.7, '#f2b54a');
  line([2, -38 + b, 3, -47 + b], '#3f5a3a', 1.6, 0, 0.2);
  blob([3, -47 + b, 9, -53 + b, 12, -47 + b, 7, -45 + b], '#8fae5c', 1.2, 0.3);
  blob([3, -47 + b, -3, -52 + b, -5, -46 + b, 0, -45 + b], '#7d9a4e', 1.2, 0.3);
  if (o.happy || o.work) {
    dab(3, -51 + b, 3.4, 3.4, '#f0b7a8');
    dab(3, -51 + b, 1.3, 1.3, '#f2b54a');
  }
  eye(6, -20 + b, 2.5, bl, o.happy);
  eye(15, -19 + b, 2.2, bl, o.happy);
  dab(1, -14 + b, 2.6, 1.6, '#d9805e', 0.55);
  dab(18, -14 + b, 2, 1.4, '#d9805e', 0.55);
  if (o.startled) blob(el(11, -13.5 + b, 1.6, 1.8, 5), '#3f2a2a', 0.8, 0.1);
  else line([9, -14.5 + b, 11, -13.2 + b, 13, -14.5 + b], INK, 1, 1, 0.1);
  if (o.eat) berryAt(22, -10 + b);
  if (o.carry) bundle(-4, -44 + b);
  if (o.startled) ticks(4, -58 + b);
}

export function grub(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 2 + 1) * 0.6;
  const bl = blinkOf(o, (t + 2.1) % 4.8 < 0.13) || !!o.sleep;
  const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
  dab(0, 2, 26, 5, INK, 0.3);
  lean(o);
  blob(el(-23 + st * 2, -9, 5, 3, 6), '#6b4a36', 1.2, 0.3);
  blob(el(-12 - st * 3, -2, 6.5, 4, 6), '#6b4a36', 1.3, 0.3);
  blob(
    [-22, -6, -24, -18 + b, -14, -27 + b, 2, -27 + b, 12, -20, 12, -4, -4, 0],
    '#8f6446',
    1.9,
    0.6,
  );
  dab(-4, -7, 12, 5, '#b98a66', 0.6);
  line([-18, -21 + b, -8, -27 + b, 3, -24 + b], '#f1e2c2', 2.2, 1, 0.3);
  blob([6, -24, 16, -27, 25, -21, 33, -13, 24, -6, 10, -5], '#9a6c4c', 1.8, 0.5);
  for (let i = 0; i < 5; i++) {
    dab(33 + Math.cos(i * 1.26) * 4, -13 + Math.sin(i * 1.26) * 4, 1.3, 1.3, '#f4c0b6');
  }
  dab(33, -13, 3.2, 3.2, '#eba39a');
  line([24, -9, 29, -4], INK, 0.8, 0, 0.2);
  line([22, -8, 25, -2], INK, 0.8, 0, 0.2);
  eye(19, -17, 2.1, bl, o.happy);
  dab(15, -11, 2.2, 1.4, '#d9805e', 0.5);
  poly([5, -23, 9, -33, 18, -35, 25, -28, 22, -23], '#8e8894', 1.6, 0.5);
  line([9, -33, 15, -27, 25, -28], INK, 1, 0, 0.3);
  poly([12, -34, 15, -42, 18, -35], '#9fd6cc', 1.2, 0.3);
  c.save();
  c.translate(8, -8);
  c.rotate(o.swing || 0);
  blob(el(6, 2, 8, 4.5, 7), '#7a5238', 1.4, 0.3);
  poly([11, -1, 21, 1, 11, 3], '#f1e2c2', 1, 0.2);
  poly([12, 3, 22, 6, 11, 6.5], '#f1e2c2', 1, 0.2);
  c.restore();
  if (o.eat) berryAt(38, -8);
  if (o.carry) bundle(-8, -32 + b);
  if (o.startled) ticks(18, -46);
}

export function twig(t: number, o: PaintOpts): void {
  const lg = o.walk ? Math.sin(o.step != null ? o.step * TAU : t * 12) * 4 : 0;
  const bl = blinkOf(o, (t + 3) % 4.1 < 0.13) || !!o.sleep;
  const L = [
    [-10, -11 - lg],
    [-5, -5 + lg],
    [6, 6 - lg],
    [10, 11 + lg],
  ];
  dab(0, 2, 17, 4, INK, 0.3);
  for (let i = 0; i < 4; i++) {
    line([L[i]![0]!, -15, L[i]![1]!, -2], INK, 4.6, 0, 0.2);
    line([L[i]![0]!, -15, L[i]![1]!, -2], '#b98238', 2.6, 0, 0.2);
    dab(L[i]![1]!, -1.5, 2.6, 2, INK);
  }
  blob(el(-18, -26, 5, 5, 7), '#f1e2c2', 1.3, 0.4);
  blob([-17, -18, -17, -28, -6, -33, 8, -31, 14, -22, 10, -13, -8, -12], '#d9a55a', 1.8, 0.6);
  dab(-4, -28, 8, 3, '#e8bd76', 0.7);
  dab(-9, -27, 1.6, 1.6, '#f1e2c2');
  dab(-3, -29, 1.6, 1.6, '#f1e2c2');
  dab(3, -27, 1.6, 1.6, '#f1e2c2');
  dab(9, -18, 5, 6, '#f1e2c2', 0.9);
  c.save();
  if (o.eat || o.sleep) {
    // Neck lowered: to graze, or to rest.
    c.translate(8, -24);
    c.rotate(o.sleep ? 1.25 : 0.95);
    c.translate(-8, 24);
  }
  blob([4, -27, 10, -42, 16, -48, 25, -44, 29, -38, 22, -35, 14, -20], '#d9a55a', 1.8, 0.5);
  blob([10, -45, 5, -57, 9, -60, 14, -48], '#b98238', 1.3, 0.4);
  blob([14, -47, 12, -60, 17, -62, 19, -49], '#d9a55a', 1.3, 0.4);
  line([18, -47, 21, -57, 27, -61], '#6e5346', 2.4, 0, 0.3);
  line([21, -57, 18, -64], '#6e5346', 2, 0, 0.3);
  line([24, -59, 26, -66], '#6e5346', 2, 0, 0.3);
  blob(el(29, -62, 3.6, 1.9, 5), '#8fae5c', 1, 0.3);
  dab(26, -67.5, 1.9, 1.9, '#d9623a');
  dab(25, -38, 4.6, 3.4, '#f1e2c2', 0.95);
  dab(29, -39, 1.4, 1.4, INK);
  eye(19, -42, 2.3, bl, o.happy);
  dab(16, -37, 2.2, 1.4, '#d9805e', 0.55);
  if (o.eat) berryAt(33, -36);
  if (o.startled) ticks(18, -70);
  c.restore();
  blob([4, -28, 10, -24, 13, -28, 8, -31], '#6f8e4c', 1.1, 0.3);
  blob([8, -25, 14, -21, 16, -25, 12, -28], '#8fae5c', 1.1, 0.3);
  if (o.carry) {
    blob([-20, -36, -19, -43, 12, -42, 13, -35], '#8a6a50', 1.5, 0.4);
    dab(12, -38.5, 3.2, 3.2, '#d9bf92');
    line([-7, -42, -7, -27], INK, 1.4, 0, 0.2);
    line([2, -42, 2, -27], INK, 1.4, 0, 0.2);
  }
}

export function pail(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 2.4) * 0.6;
  const fp = o.work ? Math.sin(o.step != null ? o.step * TAU : t * 10) * 0.3 : 0;
  const bl = blinkOf(o, (t + 1.2) % 4.6 < 0.13) || !!o.sleep;
  const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
  dab(0, 2, 18, 4.5, INK, 0.3);
  lean(o);
  poly([-9 + st * 3, 0, -3 + st * 3, -5, 2 + st * 3, 0], '#e08a3a', 1.2, 0.3);
  poly([2 - st * 3, 0, 8 - st * 3, -5, 13 - st * 3, 0], '#e08a3a', 1.2, 0.3);
  blob([-12, -10, -23, -16, -21, -8, -25, -5, -12, -5], '#8fb3cf', 1.3, 0.4);
  blob(el(0, -15 + b, 14.5, 13.5, 9), '#e6ebe6', 1.9, 0.6);
  dab(-5, -20 + b, 6, 4, '#fbfaf2', 0.7);
  c.save();
  c.translate(-3, -15 + b);
  c.rotate(0.3 + fp);
  blob(el(-2, 0, 9, 5.5, 7), '#8fb3cf', 1.4, 0.3);
  c.restore();
  blob([7, -15 + b, 10, -9 + b, 7, -7 + b, 4, -9 + b], '#4f8fa3', 1, 0.2);
  c.save();
  if (o.sleep) {
    // Head tucked down onto the chest.
    c.translate(4, -22 + b);
    c.rotate(0.55);
    c.translate(-4, 22 - b);
  }
  line([2, -36 + b, -3, -42 + b], '#4f8fa3', 2.6, 0, 0.3);
  line([4, -37 + b, 2, -44 + b], '#7fb6c8', 2.6, 0, 0.3);
  line([6, -37 + b, 8, -43 + b], '#4f8fa3', 2.6, 0, 0.3);
  blob(el(7, -29 + b, 8.4, 8, 8), '#e6ebe6', 1.7, 0.4);
  eye(9.5, -31 + b, 2.3, bl, o.happy);
  dab(5.5, -26.5 + b, 2.2, 1.4, '#d9805e', 0.55);
  blob([12, -28 + b, 22, o.full ? -8 : -15, 34, -28 + b], '#f0b95a', 1.5, 0.4);
  if (o.full) dab(22, -21 + b, 6.5, 3.6, '#4f8fa3', 0.85);
  poly([12, -32 + b, 35, -29 + b, 34, -26 + b, 12, -26 + b], '#e08a3a', 1.4, 0.3);
  if (o.eat) berryAt(37, -24 + b);
  if (o.carry) dab(22, -21 + b, 6.5, 3.6, '#8a6a50', 0.95);
  if (o.startled) ticks(7, -46 + b);
  c.restore();
}

export function moth(t: number, o: PaintOpts): void {
  const f = Math.abs(Math.sin(o.step != null ? o.step * Math.PI : t * 14));
  const wy = o.sleep ? 0.35 : 0.4 + f * 0.6;
  const bl = blinkOf(o, (t + 2.5) % 4.3 < 0.13) || !!o.sleep;
  for (let s = -1; s <= 1; s += 2) {
    c.save();
    c.scale(s, 1);
    c.translate(4, -22);
    c.scale(1, wy);
    blob([0, 0, 8, -18, 24, -16, 24, -4, 10, 4], '#e1d5ae', 1.5, 0.5);
    blob([0, 4, 14, 5, 18, 16, 8, 17], '#bfb289', 1.3, 0.4);
    line([7, -4, 13, -9, 13, -4, 19, -10], '#f2b54a', 1.8, 0, 0.2);
    dab(12, 10, 2.4, 2.4, '#6b5a8a');
    c.restore();
  }
  blob(el(0, -9, 5.5, 7.5, 8), '#3b2b2e', 1.4, 0.3);
  dab(0, -9, 3.6, 5.6, o.sleep ? '#c99a52' : '#ffd983');
  line([-5, -9.5, 5, -9.5], INK, 1.2, 0, 0.1);
  blob(el(0, -19, 6.5, 7.5, 8), '#5a4b7c', 1.4, 0.3);
  dab(-5, -22, 4.2, 4.2, '#f1e2c2');
  dab(5, -22, 4.2, 4.2, '#f1e2c2');
  dab(0, -24, 4.2, 4.2, '#f1e2c2');
  line([-8, -21, 0, -27, 8, -21], INK, 1, 1, 0.3);
  blob(el(0, -30, 6.5, 6, 8), '#4a3f66', 1.5, 0.3);
  if (o.happy) {
    line([-5, -30, -3, -32, -1, -30], '#ffd983', 1.4, 1, 0.1);
    line([1, -30, 3, -32, 5, -30], '#ffd983', 1.4, 1, 0.1);
  } else {
    dab(-3, -30.5, 2.4, bl ? 0.5 : 2.4, '#ffd983');
    dab(3, -30.5, 2.4, bl ? 0.5 : 2.4, '#ffd983');
    if (!bl) {
      dab(-3, -30.5, 1, 1.1, INK);
      dab(3, -30.5, 1, 1.1, INK);
    }
  }
  line([-2, -36, -6, -40, -4, -43, -9, -48], '#f2b54a', 1.5, 0, 0.2);
  line([2, -36, 6, -40, 4, -43, 9, -48], '#f2b54a', 1.5, 0, 0.2);
  if (o.work) {
    line([7, -44, 13, -50, 11, -44, 18, -48], '#ffe9a0', 1.6, 0, 1.2);
    line([-7, -44, -13, -50, -11, -44, -18, -48], '#ffe9a0', 1.6, 0, 1.2);
  }
  if (o.eat) berryAt(0, -2);
  if (o.carry) bundle(0, 2);
  if (o.startled) ticks(0, -52);
}

/** The Stalker: the artifact's Hollow. Feet at the origin after the internal offset. */
export function hollow(t: number, o: PaintOpts): void {
  const s = Math.sin(t * 0.8 + (o.ph || 0)) * 1.6;
  const p = o.broken ? 0 : o.hurt ? 0.3 : 0.75 + 0.25 * Math.sin(t * 2.6);
  const E = '#737a98';
  const D = '#262030';
  const A = c.globalAlpha;
  const arm = o.pose === 'windup' ? -26 : o.pose === 'attack' ? 10 : 0;
  const reach = o.pose === 'attack' ? 16 : o.pose === 'windup' ? -6 : 0;
  c.translate(-27, -262);
  dab(24, 262, 28, 6, INK, 0.4);
  if (o.lean) {
    c.translate(27, 262);
    c.rotate(o.lean);
    c.translate(-27, -262);
  }
  poly(
    [
      -6,
      262,
      -8,
      196,
      1 + s,
      174,
      13 + s,
      161,
      18 + s,
      146,
      24 + s,
      162,
      34 + s,
      160,
      40 + s,
      144,
      43 + s,
      166,
      51 + s,
      182,
      51,
      212,
      45,
      238,
      51,
      262,
      41,
      255,
      33,
      264,
      23,
      255,
      13,
      264,
      4,
      256,
    ],
    D,
    1.5,
    0.6,
    E,
  );
  poly(
    [
      45,
      192,
      58 + reach,
      207 + s + arm,
      65 + reach * 1.5,
      226 + s + arm,
      70 + reach * 1.8,
      236 + s + arm,
      64 + reach * 1.5,
      233 + s + arm,
      66 + reach * 1.5,
      243 + s + arm,
      60 + reach * 1.3,
      235 + s + arm,
      57 + reach,
      244 + s + arm,
      54 + reach,
      230 + s + arm,
      49,
      214,
      43,
      208,
    ],
    D,
    1.4,
    0.5,
    E,
  );
  line([8, 196, 14, 205, 10, 214, 15, 224], '#4d5270', 1, 0, 0.4);
  line([44, 222, 38, 230, 41, 240], '#4d5270', 1, 0, 0.4);
  // `warm`: the ember is back (the story's waking Hollow). Gold, never frost.
  if (!o.broken) {
    poly([15 + s, 177, 23 + s, 181, 16 + s, 182], o.warm ? '#ffe9b0' : '#c8f2ea', 0, 0.2);
    poly([30 + s, 181, 38 + s, 177, 36 + s, 182], o.warm ? '#ffe9b0' : '#c8f2ea', 0, 0.2);
  }
  c.globalAlpha = A * p;
  blob(el(27, 212, 11.5, 11.5, 10), o.warm ? '#ffd983' : '#bfeee6', 0, 0.4);
  c.globalAlpha = A;
  blob(el(27, 212, 6, 6, 8), '#17131e', 1.1, 0.3, E);
  c.beginPath();
  c.arc(27, 212, 12.5, 0, TAU);
  c.lineWidth = 1.3;
  c.strokeStyle = E;
  c.stroke();
  if (o.broken) line([20, 203, 27, 212, 24, 218, 33, 222], '#17131e', 1.6, 0, 0.3);
}

export function wright(t: number, o: PaintOpts): void {
  const b = Math.sin(t * 1.1);
  const E = '#737a98';
  const D = '#221c2c';
  const p = o.broken ? 0.15 : 0.7 + 0.3 * Math.sin(t * 2.2);
  const raise = o.pose === 'windup' ? -14 : o.pose === 'attack' ? 6 : 0;
  const tilt = o.pose === 'attack' ? 0.5 : o.pose === 'windup' ? -0.25 : o.broken ? 0.9 : 0;
  dab(0, 3, 34, 7, INK, 0.4);
  lean(o);
  c.save();
  if (tilt || raise) {
    c.translate(28, -52 + b + raise);
    c.rotate(tilt);
    c.translate(-28, 52 - b);
  }
  line([30, 2, 27, -96 + b], INK, 4.4, 0, 0.3);
  line([30, 2, 27, -96 + b], '#5d5870', 2, 0, 0.3);
  c.beginPath();
  c.arc(27, -109 + b, 12, 0, TAU);
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 2.6;
  c.strokeStyle = o.broken ? '#8a93a8' : '#bfeee6';
  c.stroke();
  if (o.broken) line([20, -119 + b, 27, -109 + b, 24, -103 + b], INK, 1.6, 0, 0.3);
  c.restore();
  poly(
    [
      -26,
      2,
      -18,
      -58 + b,
      -12,
      -84 + b,
      12,
      -84 + b,
      18,
      -58 + b,
      28,
      2,
      18,
      -3,
      9,
      3,
      0,
      -3,
      -9,
      3,
      -18,
      -3,
    ],
    D,
    1.6,
    0.6,
    E,
  );
  line([-6, -78 + b, -3, -30, -5, 0], '#3d3650', 1.2, 0, 0.4);
  line([6, -78 + b, 4, -30, 6, 0], '#3d3650', 1.2, 0, 0.4);
  blob(
    [-24, -70 + b, -12, -88 + b, 12, -88 + b, 24, -70 + b, 14, -64 + b, 0, -68 + b, -14, -64 + b],
    '#2e2740',
    1.5,
    0.5,
    E,
  );
  poly(
    [
      -13,
      -104 + b,
      -10,
      -122 + b,
      -5,
      -110 + b,
      0,
      -128 + b,
      5,
      -110 + b,
      10,
      -122 + b,
      13,
      -104 + b,
    ],
    D,
    1.4,
    0.4,
    E,
  );
  blob(el(0, -98 + b, 13, 13, 9), D, 1.5, 0.4, E);
  blob(el(0, -96 + b, 7.5, 10, 8), '#d9d2c2', 1.3, 0.3);
  c.beginPath();
  c.arc(0, -98 + b, 3.8, 0, TAU);
  c.lineWidth = 1.8;
  c.strokeStyle = '#17131e';
  c.stroke();
  dab(0, -98 + b, 1.7, 1.7, '#bfeee6', p);
  line([-3, -89.5 + b, 3, -89.5 + b], '#17131e', 1, 0, 0.1);
  if (!tilt && !raise) blob(el(27, -52 + b, 4.2, 3.6, 6), D, 1.2, 0.3, E);
  else blob(el(27, -52 + b + raise, 4.2, 3.6, 6), D, 1.2, 0.3, E);
}
