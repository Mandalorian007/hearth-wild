// Props. The first block is ported line for line from the pitch artifact (same coordinates);
// the wrappers at the bottom move each prop's ground point to the origin for baking. The
// second block is new props for the game in the same hand.
import {
  blob,
  c,
  dab,
  EL,
  type ElementKey,
  el,
  flame,
  INK,
  line,
  type Painter,
  poly,
  ring,
  TAU,
} from '../ink';

/* ---------- ported from the artifact ---------- */

export function tree(x: number, y: number, s: number, c1: string, c2: string): void {
  const p: number[] = [];
  dab(x, y + 2, 24 * s, 6 * s, INK, 0.28);
  poly(
    [x - 5 * s, y, x - 3.5 * s, y - 36 * s, x + 4 * s, y - 36 * s, x + 6 * s, y],
    '#6e5346',
    1.6,
  );
  for (let i = 0; i < 11; i++) {
    const r = 29 * s * (1 + 0.13 * Math.sin(i * 2.4 + x));
    p.push(x + Math.cos((i / 11) * TAU) * r, y - 60 * s + Math.sin((i / 11) * TAU) * r * 0.92);
  }
  blob(p, c1, 1.8, 1.3);
  dab(x - 7 * s, y - 68 * s, 15 * s, 10 * s, c2, 0.75, -0.4);
  const lf = [-17, -48, 4, -42, 13, -62, -4, -76];
  for (let i = 0; i < 8; i += 2) {
    line(
      [
        x + (lf[i]! - 5) * s,
        y + (lf[i + 1]! - 3) * s,
        x + lf[i]! * s,
        y + (lf[i + 1]! + 2) * s,
        x + (lf[i]! + 6) * s,
        y + (lf[i + 1]! - 2) * s,
      ],
      INK,
      1.1,
      1,
      0.5,
    );
  }
}
export function deadTree(x: number, y: number, s: number): void {
  dab(x + 4, y + 2, 18 * s, 5 * s, INK, 0.3);
  poly(
    [x - 5 * s, y, x - 3 * s, y - 44 * s, x + 3 * s, y - 44 * s, x + 5 * s, y],
    '#3d3848',
    1.5,
    0.6,
    '#737a98',
  );
  line([x, y - 30 * s, x - 16 * s, y - 52 * s, x - 22 * s, y - 50 * s], '#3d3848', 3 * s, 0, 0.6);
  line([x, y - 38 * s, x + 15 * s, y - 60 * s, x + 22 * s, y - 58 * s], '#3d3848', 3 * s, 0, 0.6);
  line([x, y - 44 * s, x - 3 * s, y - 70 * s], '#3d3848', 2.6 * s, 0, 0.6);
  line([x - 16 * s, y - 52 * s, x - 18 * s, y - 62 * s], '#3d3848', 1.6 * s, 0, 0.5);
}
export function hut(): void {
  poly([398, 112, 400, 90, 440, 90, 442, 112], '#cdb98f', 1.5);
  blob([390, 93, 400, 74, 420, 64, 440, 74, 450, 93, 420, 96], '#8a5648', 1.6, 0.7);
  poly([405, 112, 405, 99, 413, 99, 413, 112], '#5b4038', 1.2, 0.4);
  poly([424, 96, 424, 103, 433, 103, 433, 96], '#ffd983', 1.2, 0.4);
}
export function hearth(t: number, cold?: boolean): void {
  const p: number[] = [];
  dab(331, 154, 32, 8, INK, 0.3);
  blob(
    [309, 154, 307, 112, 316, 86, 331, 75, 346, 86, 354, 114, 352, 154, 331, 158],
    '#958f9e',
    1.9,
    0.7,
  );
  dab(344, 120, 6, 28, '#6f6a7e', 0.55);
  dab(319, 148, 10, 5, '#6d8a55', 0.9);
  blob(el(300, 157, 6, 4, 6), '#8a8492', 1.3, 0.4);
  blob(el(363, 158, 7, 4.5, 6), '#8a8492', 1.3, 0.4);
  for (let k = 0; k < 15; k++) {
    const a = k * 0.72 + 1;
    const r = 1.2 + k * 0.82;
    p.push(331 + Math.cos(a) * r, 110 + Math.sin(a) * r);
  }
  const rune = cold ? '#6f6a7e' : '#ffe3a0';
  c.save();
  c.globalAlpha = cold ? 0.9 : 0.8 + 0.2 * Math.sin(t * 1.7);
  line(p, rune, 2.4, 1, 0.2);
  line([325, 130, 331, 136, 337, 130], rune, 2, 0, 0.2);
  line([331, 136, 331, 143], rune, 2, 0, 0.2);
  c.restore();
}
export function forge(t: number): void {
  const f = (k: number) => 1 + 0.2 * Math.sin(t * 9 + k) + 0.1 * Math.sin(t * 17 + k * 2);
  dab(558, 226, 54, 10, INK, 0.3);
  poly([547, 153, 549, 126, 571, 126, 573, 153], '#7f7a88', 1.7);
  poly([544, 127, 544, 120, 576, 120, 576, 127], '#6a6574', 1.5, 0.5);
  poly([513, 224, 511, 176, 527, 152, 589, 152, 605, 176, 603, 224], '#8e8894', 1.9);
  line([512, 199, 534, 197], 0, 1.1);
  line([582, 198, 604, 200], 0, 1.1);
  line([522, 176, 548, 174, 568, 175, 594, 176], 0, 1.1, 0);
  line([540, 153, 541, 174], 0, 1.1);
  line([574, 153, 574, 175], 0, 1.1);
  blob(
    [535, 226, 534, 194, 545, 177, 558, 172, 571, 177, 582, 194, 581, 226, 558, 228],
    '#2e2228',
    1.8,
    0.5,
  );
  dab(558, 219, 19, 5, '#e8743a', 1);
  flame(547, 221, 6, 20 * f(1), '#e8743a', 1.1);
  flame(569, 221, 6, 18 * f(2), '#e8743a', 1.1);
  flame(558, 222, 9, 32 * f(3), '#f09a44', 1.1);
  flame(558, 222, 5, 18 * f(4), '#ffe2a0', 0);
  dab(510, 276, 20, 5, INK, 0.3);
  poly(
    [494, 258, 526, 258, 521, 264, 515, 265, 517, 275, 502, 275, 504, 265, 498, 264],
    '#5c5866',
    1.6,
    0.6,
  );
  poly([503, 254, 518, 254, 517, 258, 504, 258], '#f6b04a', 1.2, 0.4);
}
/**
 * The garden bed. `level` 1 is the artifact's bed: three rows of sprouts, a berry on every other
 * one. The hearth's one bed is built up (one-garden), and each level shows what it bears: at 2
 * the plants stand taller and fuller with a berry on each; at 3 there is a fourth row, bean
 * poles and twine at the back, and berries in twos.
 */
export function garden(x: number, y: number, level = 1): void {
  blob([x - 40, y - 13, x + 38, y - 15, x + 43, y + 13, x - 42, y + 14], '#7a5a44', 1.7, 0.9);
  if (level <= 1) {
    for (let r = 0; r < 3; r++) {
      line([x - 34, y - 7 + r * 9, x + 36, y - 8 + r * 9], '#5c4334', 1.2, 0, 0.5);
      for (let i = 0; i < 6; i++) {
        const sx = x - 30 + i * 12 + r * 2;
        const sy = y - 10 + r * 9;
        line([sx, sy, sx, sy - 6], '#3f5a3a', 1.5, 0, 0.3);
        dab(sx - 2.5, sy - 6, 3, 1.8, '#8fae5c', 1, -0.5);
        dab(sx + 2.5, sy - 7, 3, 1.8, '#7d9a4e', 1, 0.5);
        if ((i + r) % 2) dab(sx + 1, sy - 3, 1.6, 1.6, '#d9623a');
      }
    }
    return;
  }
  const rich = level >= 3;
  const rows = rich ? 4 : 3;
  const gap = rich ? 6.6 : 9;
  const tall = rich ? 14 : 10;
  if (rich) {
    // Bean poles and twine behind the back row: something has been built here.
    for (let i = 0; i < 4; i++) {
      const px = x - 33 + i * 22.5;
      line([px, y - 12, px + (i % 2 ? 1.5 : -1.5), y - 38], '#8a6a50', 2, 0, 0.3);
    }
    line([x - 34, y - 33, x - 11, y - 31, x + 12, y - 33, x + 35, y - 31], '#c9b28a', 1, 0, 0.5);
    line([x - 34, y - 24, x - 11, y - 23, x + 12, y - 24, x + 35, y - 23], '#c9b28a', 1, 0, 0.5);
  }
  for (let r = 0; r < rows; r++) {
    const ry = y - (rich ? 8 : 7) + r * gap;
    line([x - 34, ry, x + 36, ry - 1], '#5c4334', 1.2, 0, 0.5);
    for (let i = 0; i < 7; i++) {
      const sx = x - 31 + i * 10.4 + (r % 2) * 3;
      const sy = ry - 3;
      // The back row climbs the poles.
      const h = rich && r === 0 ? tall + 8 : tall;
      line([sx, sy, sx + 0.6, sy - h], '#3f5a3a', 1.6, 0, 0.3);
      dab(sx - 3, sy - h * 0.5, 3.4, 2, '#7d9a4e', 1, -0.5);
      dab(sx + 3.2, sy - h * 0.62, 3.4, 2, '#8fae5c', 1, 0.5);
      dab(sx - 2.8, sy - h, 3.4, 2, '#8fae5c', 1, -0.5);
      dab(sx + 3, sy - h - 1, 3.4, 2, '#7d9a4e', 1, 0.5);
      dab(sx + 1.2, sy - h * 0.3, 1.8, 1.8, '#d9623a');
      if (rich) dab(sx - 1.6, sy - h * 0.78, 1.8, 1.8, '#d9623a');
    }
  }
}
export function quarry(x: number, y: number): void {
  dab(x + 4, y + 3, 44, 8, INK, 0.3);
  poly([x - 30, y, x - 24, y - 26, x - 4, y - 36, x + 12, y - 22, x + 18, y], '#8e8894', 1.8, 0.7);
  line([x - 24, y - 26, x - 8, y - 14, x + 12, y - 22], INK, 1.1, 0, 0.4);
  line([x - 8, y - 14, x - 10, y], INK, 1.1, 0, 0.4);
  dab(x - 14, y - 26, 7, 4, '#b0aab8', 0.6, -0.5);
  poly([x + 10, y + 4, x + 17, y - 12, x + 32, y - 10, x + 38, y + 4], '#7f7a88', 1.6, 0.6);
  line([x + 17, y - 12, x + 25, y - 3, x + 32, y - 10], INK, 1, 0, 0.3);
  blob(el(x - 36, y + 3, 6, 4, 6), '#8a8492', 1.3, 0.4);
}
export function dynamo(x: number, y: number, t: number): void {
  dab(x + 3, y + 2, 24, 6, INK, 0.3);
  poly([x - 18, y, x - 16, y - 13, x + 16, y - 13, x + 18, y], '#8a6a50', 1.6, 0.5);
  line([x - 10, y - 13, x - 10, y], INK, 1, 0, 0.3);
  line([x + 8, y - 13, x + 8, y], INK, 1, 0, 0.3);
  poly([x - 3, y - 13, x - 2.5, y - 58, x + 2.5, y - 58, x + 3, y - 13], '#6a6574', 1.5, 0.4);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(x, y - 22 - i * 9);
    ring(8, 3, '#c98a4a', 2, [], 0);
    c.restore();
  }
  blob(el(x, y - 63, 7.5, 7.5, 8), '#d9d2c2', 1.6, 0.4);
  dab(x - 2, y - 65, 2.4, 2.4, '#fff6da', 0.9);
  if (Math.floor(t * 9) % 3) {
    line([x + 7, y - 66, x + 13, y - 72, x + 11, y - 66, x + 18, y - 70], '#ffe9a0', 1.6, 0, 1.2);
    line([x - 7, y - 60, x - 13, y - 55, x - 10, y - 62, x - 17, y - 60], '#ffe9a0', 1.4, 0, 1.2);
  }
}
export function lamp(x: number, y: number, unlit?: boolean): void {
  dab(x + 2, y + 1, 7, 2.4, INK, 0.3);
  line([x, y, x, y - 30], INK, 3.4, 0, 0.3);
  line([x, y, x, y - 30], '#6e5346', 1.6, 0, 0.3);
  poly(
    [x - 5, y - 41, x + 5, y - 41, x + 5.5, y - 30, x - 5.5, y - 30],
    unlit ? '#8a8078' : '#ffd983',
    1.4,
    0.4,
  );
  poly([x - 6.5, y - 44, x + 6.5, y - 44, x + 5, y - 41, x - 5, y - 41], '#4a3836', 1.1, 0.3);
  line([x, y - 41, x, y - 30], INK, 0.9, 0, 0.1);
}
export function mill(x: number, y: number, spin: unknown, t: number): void {
  dab(x + 5, y + 3, 58, 10, INK, 0.3);
  poly([x - 46, y, x - 44, y - 40, x + 44, y - 40, x + 46, y], '#a57d58', 1.9, 0.7);
  for (let i = 0; i < 3; i++)
    line([x - 44, y - 30 + i * 10, x + 44, y - 31 + i * 10], '#7e5c40', 1.1, 0, 0.5);
  poly([x - 36, y, x - 36, y - 24, x - 22, y - 24, x - 22, y], '#5b4038', 1.5, 0.4);
  blob([x - 4, y - 2, x - 4, y - 30, x + 38, y - 30, x + 38, y - 2], '#3b2b2e', 1.6, 0.4);
  c.save();
  c.translate(x + 17, y - 16);
  c.rotate(spin ? t * 5 : 0.3);
  blob(el(0, 0, 12, 12, 10), '#b7b2bf', 1.6, 0.5);
  for (let i = 0; i < 6; i++) {
    c.rotate(TAU / 6);
    line([10, 0, 15, 0], INK, 2.2, 0, 0.2);
  }
  dab(0, 0, 3, 3, '#6a6574');
  c.restore();
  blob(
    [x - 54, y - 37, x - 40, y - 62, x, y - 70, x + 40, y - 62, x + 54, y - 37, x, y - 42],
    '#8a5648',
    1.9,
    0.8,
  );
  dab(x - 14, y - 58, 22, 6, '#a86a58', 0.6, -0.1);
}
export function chestP(x: number, y: number): void {
  dab(x + 3, y + 2, 22, 5, INK, 0.3);
  poly([x - 18, y, x - 18, y - 16, x + 18, y - 16, x + 18, y], '#8a6a50', 1.6, 0.5);
  blob(
    [x - 19, y - 15, x - 17, y - 25, x, y - 28, x + 17, y - 25, x + 19, y - 15],
    '#a57d58',
    1.6,
    0.5,
  );
  line([x - 18, y - 15, x + 18, y - 15], INK, 1.4, 0, 0.3);
  poly([x - 3, y - 18, x + 3, y - 18, x + 3, y - 11, x - 3, y - 11], '#f2b54a', 1.1, 0.3);
}
export function nest(x: number, y: number): void {
  blob(el(x, y, 25, 9, 10), '#a8843e', 1.5, 0.8);
  blob(el(x, y - 1, 18, 5.5, 9), '#c9a85c', 1.1, 0.6);
  line(
    [x - 20, y + 2, x - 10, y + 6, x, y + 5, x + 12, y + 7, x + 21, y + 2],
    '#7a5e2a',
    1,
    1,
    0.5,
  );
}
export function trough(x: number, y: number): void {
  dab(x + 3, y + 2, 27, 5, INK, 0.3);
  poly([x - 24, y, x - 22, y - 11, x + 22, y - 11, x + 24, y], '#8a6a50', 1.6, 0.5);
  for (let i = 0; i < 6; i++)
    dab(x - 16 + i * 6.5, y - 11 - (i % 2) * 1.5, 3.6, 3.2, i % 3 ? '#d9623a' : '#e08a3a');
  line([x - 22, y - 11, x + 22, y - 11], INK, 1.2, 0, 0.3);
}

/* ---------- new props, same hand (ground point at the origin) ---------- */

export function still(t: number): void {
  const f = 1 + 0.2 * Math.sin(t * 9) + 0.1 * Math.sin(t * 17);
  dab(4, 3, 40, 7, INK, 0.3);
  poly([-26, 0, -24, -12, 10, -12, 12, 0], '#8e8894', 1.7, 0.6);
  line([-24, -6, -8, -7, 10, -6], INK, 1, 0, 0.3);
  blob([-14, -1, -14, -8, -7, -11, 0, -8, 0, -1], '#2e2228', 1.4, 0.3);
  flame(-7, -1, 4, 9 * f, '#f09a44', 1);
  blob([-22, -12, -25, -28, -16, -42, -6, -45, 4, -42, 12, -28, 9, -12], '#c98a4a', 1.9, 0.6);
  dab(-13, -32, 5, 9, '#e0a868', 0.7, 0.3);
  dab(4, -22, 4, 9, '#a06a38', 0.5, -0.2);
  poly([-11, -44, -10, -54, -3, -54, -2, -44], '#b47a40', 1.5, 0.4);
  line([-6, -54, -5, -62, 8, -64, 20, -56, 24, -40, 20, -32, 28, -26, 24, -20], INK, 3.4, 1, 0.3);
  line(
    [-6, -54, -5, -62, 8, -64, 20, -56, 24, -40, 20, -32, 28, -26, 24, -20],
    '#c98a4a',
    1.6,
    1,
    0.3,
  );
  blob([20, 0, 19, -12, 22, -16, 22, -20, 28, -20, 28, -16, 31, -12, 30, 0], '#9fd0dc', 1.4, 0.4);
  dab(25, -5, 4, 4, '#4f8fa3', 0.8);
  dab(22.5, -10, 1, 3, '#f6ead0', 0.8);
}
export function mendingBench(): void {
  dab(3, 3, 40, 7, INK, 0.3);
  poly([-30, 0, -29, -18, -25, -18, -24, 0], '#7e5c40', 1.4, 0.4);
  poly([24, 0, 25, -18, 29, -18, 30, 0], '#7e5c40', 1.4, 0.4);
  line([-27, -8, 27, -8], '#7e5c40', 2.2, 0, 0.4);
  poly([-35, -18, -33, -25, 33, -25, 35, -18], '#a57d58', 1.8, 0.6);
  line([-30, -21.5, -4, -22, 30, -21.5], '#7e5c40', 1, 0, 0.4);
  // A cracked ring waiting to be mended, a mallet, a little lamp.
  c.save();
  c.translate(-14, -27);
  ring(7, 2.6, '#9aa3b4', 2.2, [], 0);
  c.restore();
  line([-17, -29.4, -14, -27, -15, -24.6], INK, 1.2, 0, 0.2);
  line([6, -27, 16, -33], INK, 3, 0, 0.3);
  line([6, -27, 16, -33], '#8a6a50', 1.4, 0, 0.3);
  poly([13, -38, 20, -34, 18, -30, 11, -34], '#8e8894', 1.3, 0.3);
  poly([24, -25, 24.5, -34, 30.5, -34, 31, -25], '#ffd983', 1.2, 0.3);
  poly([23, -36, 32, -36, 30.5, -34, 24.5, -34], '#4a3836', 1, 0.2);
}
export function storeShelf(): void {
  dab(3, 3, 36, 7, INK, 0.3);
  poly([-28, 0, -27, -52, 27, -52, 28, 0], '#8a6a50', 1.8, 0.6);
  poly([-23, -4, -23, -48, 23, -48, 23, -4], '#3b2b2e', 1.2, 0.4);
  for (let i = 0; i < 3; i++) line([-23, -18 - i * 15, 23, -18.5 - i * 15], '#a57d58', 2.4, 0, 0.3);
  // Bottom: sacks. Middle: jars. Top: berries and a tonic.
  blob(el(-13, -9, 7, 5.5, 7), '#d9bf92', 1.2, 0.4);
  blob(el(3, -9, 7.5, 5.5, 7), '#cdb98f', 1.2, 0.4);
  poly([13, -5, 13, -15, 20, -15, 20, -5], '#8e8894', 1.2, 0.3);
  for (let i = 0; i < 4; i++) {
    const x = -17 + i * 11;
    poly(
      [x - 3.5, -20, x - 3.5, -29, x + 3.5, -29, x + 3.5, -20],
      i % 2 ? '#e0a83e' : '#8fae5c',
      1.1,
      0.3,
    );
    line([x - 3.5, -29, x + 3.5, -29], '#4a3836', 1.6, 0, 0.1);
  }
  for (let i = 0; i < 5; i++)
    dab(-17 + i * 4.6, -37 - (i % 2) * 1.6, 2.6, 2.4, i % 3 ? '#d9623a' : '#e08a3a');
  blob(
    [10, -34, 9, -41, 12, -43, 12, -46, 16, -46, 16, -43, 19, -41, 18, -34],
    '#9fd0dc',
    1.2,
    0.3,
  );
  blob([-34, -50, -24, -62, 0, -66, 24, -62, 34, -50, 0, -54], '#8a5648', 1.8, 0.7);
  dab(-9, -59, 14, 3.4, '#a86a58', 0.6, -0.1);
}
export function berryBush(picked?: boolean): void {
  dab(2, 2, 24, 5.5, INK, 0.3);
  line([-3, 0, -4, -8], '#6e5346', 2.4, 0, 0.3);
  line([5, 0, 6, -8], '#6e5346', 2.4, 0, 0.3);
  blob([-22, -6, -25, -18, -15, -30, 0, -34, 15, -30, 24, -18, 21, -6, 0, -3], '#5f7a4e', 1.8, 0.9);
  dab(-7, -24, 11, 6, '#7f9a60', 0.75, -0.4);
  line([-14, -14, -9, -11, -4, -15], INK, 1, 1, 0.4);
  line([6, -20, 11, -17, 16, -21], INK, 1, 1, 0.4);
  if (!picked) {
    const B = [-14, -20, -4, -27, 7, -24, 15, -15, -8, -11, 3, -14, 12, -26, -17, -10];
    for (let i = 0; i < B.length; i += 2) {
      dab(B[i]!, B[i + 1]!, 2.9, 2.9, INK);
      dab(B[i]!, B[i + 1]!, 2.2, 2.2, i % 4 ? '#d9623a' : '#e0703f');
      dab(B[i]! - 0.7, B[i + 1]! - 0.8, 0.7, 0.7, '#f6c9b0');
    }
  }
}
export function deadwood(): void {
  dab(2, 3, 30, 5.5, INK, 0.3);
  blob([-27, 0, -28, -9, -20, -13, 16, -12, 24, -8, 24, 1, 14, 3, -18, 3], '#6e5346', 1.8, 0.6);
  line([-18, -8, -2, -9, 12, -7], '#4f3a30', 1.1, 0, 0.4);
  line([-14, -3, 2, -4, 14, -2], '#4f3a30', 1.1, 0, 0.4);
  blob(el(23, -4, 4.5, 6.5, 8), '#d9bf92', 1.4, 0.3);
  blob(el(23, -4, 2, 3, 6), 0, 1, 0.2, '#8a6a50');
  line([-8, -12, -12, -22, -18, -25], '#6e5346', 3, 0, 0.4);
  line([-12, -22, -9, -28], '#6e5346', 2, 0, 0.4);
  line([6, -12, 10, -19], '#6e5346', 2.6, 0, 0.4);
}
export function looseStone(): void {
  dab(2, 2, 22, 5, INK, 0.3);
  poly([-18, 0, -16, -10, -6, -14, 2, -9, 4, 0], '#8e8894', 1.7, 0.7);
  line([-16, -10, -8, -6, 2, -9], INK, 1, 0, 0.3);
  dab(-9, -10, 4, 2, '#b0aab8', 0.6, -0.4);
  poly([2, 2, 5, -7, 14, -8, 19, 1], '#7f7a88', 1.5, 0.6);
  blob(el(-14, 3, 4.5, 3, 6), '#8a8492', 1.2, 0.3);
}
/**
 * A boulder in the way: one big dark rock, moss on its shoulder, sunk in the ground. Nothing like
 * the pale loose stones that are gathered: it is terrain, and it stays where it is.
 */
export function boulder(): void {
  dab(1, 2, 27, 6.5, INK, 0.32);
  blob(
    [-22, 1, -24, -11, -18, -25, -7, -33, 7, -32, 17, -24, 23, -10, 22, 1, 0, 3],
    '#655d6b',
    2,
    0.8,
  );
  // The side away from the light, and the cracks that make it one old stone.
  blob([8, -30, 17, -23, 22, -10, 21, 0, 10, 1, 13, -13], '#514a58', 0, 0.5);
  dab(-9, -22, 7, 3.5, '#7b7382', 0.55, -0.5);
  line([-3, -32, 1, -22, -4, -13, 0, -4], INK, 1.2, 0, 0.5);
  line([1, -22, 9, -18], INK, 1, 0, 0.4);
  line([-16, -9, -10, -6, -4, -13], INK, 1, 0, 0.4);
  // Moss on the shoulder and grass round the foot.
  blob([-19, -22, -14, -29, -6, -33, 2, -32, -4, -27, -13, -22], '#56684a', 1.2, 0.5);
  dab(-11, -28, 4, 1.8, '#6a7d58', 0.7, -0.4);
  line([-21, 2, -24, -5], '#4d5b42', 1.3, 0, 0.4);
  line([-18, 3, -18, -4], '#4d5b42', 1.3, 0, 0.4);
  line([17, 3, 20, -4], '#4d5b42', 1.3, 0, 0.4);
  line([21, 2, 25, -3], '#4d5b42', 1.3, 0, 0.4);
}
export function ore(): void {
  dab(2, 3, 26, 6, INK, 0.3);
  poly([-22, 0, -18, -16, -6, -24, 8, -20, 18, -10, 21, 0], '#7f7a88', 1.8, 0.7);
  line([-18, -16, -8, -10, 8, -20], INK, 1.1, 0, 0.4);
  line([-8, -10, -6, 0], INK, 1.1, 0, 0.4);
  poly([-14, -8, -10, -13, -5, -9, -9, -4], '#c98a4a', 1.1, 0.3);
  poly([2, -14, 7, -17, 11, -12, 6, -9], '#e0a868', 1.1, 0.3);
  poly([8, -5, 12, -8, 16, -4, 12, -1], '#c98a4a', 1.1, 0.3);
  dab(6, -14, 1, 1, '#fff0bf');
  dab(-10, -9, 0.9, 0.9, '#fff0bf');
}
export function reeds(): void {
  dab(1, 2, 16, 4, INK, 0.28);
  const X = [-10, -5, 0, 5, 10];
  for (let i = 0; i < 5; i++) {
    const x = X[i]!;
    const h = 24 + (i % 2) * 9 + (i === 2 ? 6 : 0);
    line([x, 0, x + (i - 2) * 0.8, -h * 0.6, x + (i - 2) * 2.2, -h], '#55653f', 1.8, 1, 0.5);
    if (i % 2 === 0) blob(el(x + (i - 2) * 2.2, -h - 3, 1.8, 4.5, 6), '#8a6a50', 1, 0.2);
  }
  line([-13, 0, -17, -12], '#b9c088', 1.6, 0, 0.5);
  line([13, 0, 18, -13], '#b9c088', 1.6, 0, 0.5);
  line([-2, 0, -4, -11], '#b9c088', 1.4, 0, 0.5);
}
export function roadSign(): void {
  dab(2, 1, 9, 2.6, INK, 0.3);
  line([0, 0, 0, -40], INK, 3.6, 0, 0.3);
  line([0, 0, 0, -40], '#6e5346', 1.8, 0, 0.3);
  poly([-14, -38, 14, -39, 22, -33, 14, -27, -14, -27], '#a57d58', 1.5, 0.5);
  line([-9, -34.5, 9, -35], INK, 1, 0, 0.3);
  line([-9, -31, 4, -31], INK, 1, 0, 0.3);
  poly([-17, -23, -9, -18, -9, -24, 10, -24, 10, -16, -9, -16], '#8a6a50', 1.3, 0.4);
}
/** An element ring, as the Ringwright wears and the Wardens hold. */
export function elementRing(k: ElementKey): void {
  c.save();
  c.translate(0, -18);
  c.globalAlpha *= 0.9;
  ring(15, 15, EL[k], 3.6, [], 0);
  c.restore();
}
/** The traveller's lantern on its own (for the HUD and the map marker). */
export function lanternProp(): void {
  poly([-3, -14, 3, -14, 4, -12, -4, -12], '#4a3836', 1, 0.2);
  poly([-4, -12, 4, -12, 4.5, -3, -4.5, -3], '#ffd983', 1.3, 0.3);
  line([0, -12, 0, -3], INK, 0.9, 0, 0.1);
  poly([-5, -3, 5, -3, 4, -1, -4, -1], '#4a3836', 1, 0.2);
  line([-2.5, -14, 0, -19, 2.5, -14], INK, 1.1, 1, 0.2);
}

/** Rough silhouettes of each building, for the plan ghost (gold dashed outline). */
export const PLAN: Record<string, number[]> = {
  nest: [-26, 2, -27, -6, -14, -11, 14, -11, 27, -6, 26, 2, 0, 9],
  storeShelf: [-28, 0, -27, -50, -34, -50, -24, -62, 0, -66, 24, -62, 34, -50, 27, -50, 28, 0],
  gardenBed: [-40, -13, 38, -15, 43, 13, -42, 14],
  sawmill: [-46, 0, -44, -40, -54, -37, -40, -62, 0, -70, 40, -62, 54, -37, 44, -40, 46, 0],
  still: [
    -26, 0, -25, -28, -16, -42, -10, -54, -5, -62, 8, -64, 20, -56, 24, -40, 28, -20, 31, -12, 30,
    0,
  ],
  quarry: [-30, 0, -24, -26, -4, -36, 12, -22, 17, -12, 32, -10, 38, 4, -34, 5],
  forge: [
    -45, -2, -47, -50, -31, -74, -11, -74, -14, -99, 18, -99, 15, -74, 31, -74, 47, -50, 45, -2,
  ],
  dynamo: [
    -18, 0, -16, -13, -3, -13, -3, -56, -8, -63, 0, -71, 8, -63, 3, -56, 3, -13, 16, -13, 18, 0,
  ],
  mendingBench: [-30, 0, -29, -18, -35, -18, -33, -25, 33, -25, 35, -18, 29, -18, 30, 0],
  trough: [-24, 0, -22, -13, 22, -13, 24, 0],
};
/** The plan ghost of a building: `phase` 0..1 marches the dashes. */
export function planGhost(id: string, phase: number): void {
  const pts = PLAN[id];
  if (!pts) throw new Error(`planGhost(): unknown building ${id}`);
  c.save();
  c.setLineDash([7, 6]);
  c.lineDashOffset = -phase * 13;
  poly(pts, 'rgba(255,217,131,.18)', 2.4, 0.3, '#ffd983');
  c.setLineDash([]);
  c.restore();
}

/* ---------- painters with the ground point at the origin ---------- */

function at(x: number, y: number, fn: (t: number, work: boolean) => void): Painter {
  return (t, o) => {
    c.translate(-x, -y);
    fn(t, !!o.work);
  };
}
/** Tree colour variants used across the artifact's plates: [seed x, canopy, highlight]. */
export const TREES: Record<string, readonly [number, string, string]> = {
  sage: [150, '#5f7a4e', '#7f9a60'],
  amber: [252, '#b0763f', '#cf9a55'],
  olive: [606, '#6a8052', '#8aa063'],
  deep: [76, '#56704a', '#738f58'],
  dark: [628, '#4f6945', '#6c8752'],
};
export function treePainter(kind: string): Painter {
  const v = TREES[kind]!;
  return at(v[0], 0, () => tree(v[0], 0, 1, v[1], v[2]));
}
export const PROP_PAINTERS: Record<string, Painter> = {
  deadTree: () => deadTree(0, 0, 1),
  hut: at(420, 112, () => hut()),
  hearth: at(331, 154, (t) => hearth(t)),
  hearthCold: at(331, 154, (t) => hearth(t, true)),
  forge: at(558, 226, (t) => forge(t)),
  gardenBed: (_t, o) => garden(0, 0, o.kind ?? 1),
  quarry: () => quarry(0, 0),
  dynamo: (t, o) => dynamo(0, 0, o.work ? t : 0),
  lamp: (_t, o) => lamp(0, 0, o.kind === 1),
  sawmill: (t, o) => mill(0, 0, o.work, t),
  chest: () => chestP(0, 0),
  nest: () => nest(0, 0),
  trough: () => trough(0, 0),
  still: (t) => still(t),
  mendingBench: () => mendingBench(),
  storeShelf: () => storeShelf(),
  berryBush: (_t, o) => berryBush(o.kind === 1),
  deadwood: () => deadwood(),
  looseStone: () => looseStone(),
  boulder: () => boulder(),
  ore: () => ore(),
  reeds: () => reeds(),
  roadSign: () => roadSign(),
  lantern: () => lanternProp(),
};
