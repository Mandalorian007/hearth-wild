// Effects for the Stage's unlit layer. Every function is stateless: it draws what the effect
// looks like at time `t` (or progress `u`), so scenes keep only a start time. Positions are
// world px; shapes follow the artifact's own (fireflies, smoke, zz, hearts, sparks).
import type { ElementId } from '../rules/types';
import { EL } from './ink';
import type { SpriteOpts, Stage } from './stage';
import { UNIT } from './stage';

const U = UNIT;
// One options object reused for every effect sprite (no garbage per frame).
const so: SpriteOpts = { alpha: 1, scale: 1 };
function mark(stage: Stage, id: string, x: number, y: number, alpha: number, scale: number): void {
  so.alpha = alpha;
  so.scale = scale;
  so.pose = undefined;
  so.flip = false;
  stage.fx.sprite(id, x, y, so);
}

/** Fireflies drifting over a w×h area whose top-left is (x, y). */
export function fireflies(
  stage: Stage,
  t: number,
  n: number,
  x = 0,
  y = 0,
  w = 1920,
  h = 1080,
): void {
  for (let i = 0; i < n; i++) {
    const fx = x + ((60 + i * 67) % 640) * (w / 640) + Math.sin(t * 0.5 + i * 1.7) * 14 * U;
    const fy = y + ((120 + ((i * 53) % 170)) / 360) * h + Math.cos(t * 0.4 + i * 2) * 8 * U;
    const fa = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + i));
    stage.fx.dab(fx, fy, 4.5 * U, 4.5 * U, '#ffd983', fa * 0.1);
    stage.fx.dab(fx, fy, 1.4 * U, 1.4 * U, '#fff0bf', fa * 0.7, 0, 1);
  }
}
/** Chimney smoke rising from (x, y). */
export function smoke(stage: Stage, x: number, y: number, t: number, hex = '#e2d6d2'): void {
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.22 + i / 4) % 1;
    stage.fx.dab(
      x + (Math.sin(ph * 5 + i) * 5 - ph * 16) * U,
      y - ph * 58 * U,
      (5 + ph * 10) * U,
      (4 + ph * 8) * U,
      hex,
      (1 - ph) * 0.3,
    );
  }
}
/** Embers lifting off a fire at (x, y). */
export function embers(stage: Stage, x: number, y: number, t: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.6 + i * 0.23) % 1;
    stage.fx.dab(
      x + Math.sin(i * 3 + ph * 4) * 8 * U,
      y - ph * 46 * U,
      1.3 * U,
      1.3 * U,
      '#ffcf8a',
      (1 - ph) * 0.9,
      0,
      1,
    );
  }
}
/** The lantern's motes circling the traveller's feet at (x, y). */
export function lanternMotes(stage: Stage, x: number, y: number, t: number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.45 + i * 0.37) % 1;
    stage.fx.dab(
      x + Math.cos(i * 2.1) * (26 + i * 3) * U,
      y + (Math.sin(i * 2.1) * 9 - 2 - ph * 30) * U,
      1.5 * U,
      1.5 * U,
      i % 2 ? '#ffe09a' : '#f6a25e',
      (1 - ph) * 0.9,
      0,
      1,
    );
  }
}
/** Hearts rising over a happy keeper whose head is near (x, y). */
export function hearts(stage: Stage, x: number, y: number, t: number, n = 3): void {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.5 + i / n) % 1;
    mark(
      stage,
      'fx.heart',
      x + Math.sin(ph * 6 + i * 2) * 6 * U + (i - (n - 1) / 2) * 9 * U,
      y - ph * 26 * U,
      1 - ph,
      0.8 + ph * 0.5,
    );
  }
}
/** Sleeping z's drifting up from (x, y). */
export function zz(stage: Stage, x: number, y: number, t: number, ph = 0): void {
  for (let i = 0; i < 2; i++) {
    const s = (t * 0.5 + i / 2 + ph) % 1;
    mark(stage, 'fx.zee', x + s * 10 * U, y - s * 22 * U, 1 - s, 0.8 + s * 0.47);
  }
}
/** Dust motes hanging in a golden meadow (pitch plate III). */
export function pollen(stage: Stage, t: number, n = 18, x = 0, y = 0, w = 1920, h = 1080): void {
  for (let i = 0; i < n; i++) {
    stage.fx.dab(
      x + (((i * 71 + t * 14) % 640) / 640) * w,
      y + ((110 + ((i * 47) % 230) + Math.sin(t + i) * 6) / 360) * h,
      1.3 * U,
      1.3 * U,
      '#fff3cf',
      0.7,
    );
  }
}
/** Pale flecks rising through blighted air, and low drifting fog (pitch plate I). */
export function blightAir(stage: Stage, t: number, x = 0, y = 0, w = 1920, h = 1080): void {
  for (let i = 0; i < 16; i++) {
    const ph = (t * 0.08 + i * 0.37) % 1;
    stage.fx.dab(
      x + ((((i * 97) % 640) + Math.sin(t * 0.3 + i) * 10) / 640) * w,
      y + h - ph * h * 0.9,
      1.4 * U,
      1.4 * U,
      '#cfd6ee',
      (1 - ph) * 0.6,
    );
  }
  for (let i = 0; i < 5; i++) {
    stage.fx.dab(
      x + ((((t * 8 + i * 150) % 840) - 100) / 640) * w,
      y + ((300 + i * 8) / 360) * h,
      90 * U,
      10 * U,
      '#b9b6d6',
      0.07,
      0.6,
    );
  }
}
/** A strike landing at (x, y): a burst of sparks and a quick ring. `u` 0..1. */
export function strikeSparks(stage: Stage, x: number, y: number, u: number, cold = false): void {
  if (u < 0 || u >= 1) return;
  const a = 1 - u;
  const id = cold ? 'fx.spark.cold' : 'fx.spark';
  for (let i = 0; i < 6; i++) {
    const ang = i * 1.05 + 0.4;
    const r = (8 + u * 26 + (i % 2) * 6) * U;
    mark(stage, id, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.7, a, 1.2 - u * 0.5);
  }
  stage.fx.ring(
    x,
    y,
    (6 + u * 22) * U,
    (6 + u * 22) * U * 0.8,
    cold ? '#bfeee6' : '#ffd983',
    2 * U,
    a * 0.8,
  );
  stage.fx.dab(
    x,
    y,
    (10 + u * 8) * U,
    (10 + u * 8) * U,
    cold ? '#bfeee6' : '#fff0bf',
    a * 0.5,
    1,
    1,
  );
}
/** Light returning to a broken Hollow: motes fly from (x0, y0) to the lantern at (x1, y1). */
export function motesTo(
  stage: Stage,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  u: number,
  n = 6,
): void {
  for (let i = 0; i < n; i++) {
    const v = Math.min(1, Math.max(0, u * 1.5 - i * 0.08));
    if (v <= 0 || v >= 1) continue;
    const e = v * v * (3 - 2 * v);
    const arc = Math.sin(v * Math.PI) * (18 + (i % 3) * 10) * U;
    const px = x0 + (x1 - x0) * e + Math.cos(i * 2.4) * (1 - v) * 10 * U;
    const py = y0 + (y1 - y0) * e - arc;
    stage.fx.dab(px, py, 4 * U, 4 * U, '#ffd983', 0.25, 1);
    stage.fx.dab(px, py, 1.6 * U, 1.6 * U, '#fff0bf', 1, 0, 1);
  }
}
/** A blessing going off at (x, y): an element ring racing outward. `u` 0..1. */
export function blessingFlare(
  stage: Stage,
  x: number,
  y: number,
  element: ElementId,
  u: number,
): void {
  if (u < 0 || u >= 1) return;
  const r = (40 + u * 220) * U * 0.5;
  stage.fx.ring(x, y, r, r * 0.3, EL[element], 3 * U, 1 - u);
  stage.fx.dab(x, y, r * 0.8, r * 0.26, EL[element], (1 - u) * 0.2, 1);
}
/** The keeper who gave a blessing, appearing for a moment beside the traveller. `u` 0..1. */
export function keeperEcho(
  stage: Stage,
  keeper: string,
  x: number,
  y: number,
  u: number,
  flip = false,
): void {
  if (u < 0 || u >= 1) return;
  const a = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
  so.alpha = a * 0.7;
  so.scale = 1 + u * 0.15;
  so.pose = 'happy';
  so.flip = flip;
  stage.fx.sprite(keeper, x, y - Math.sin(u * Math.PI) * 8 * U, so);
}
/** The warm ring and wash when a Warden's light is set free. `u` 0..1. */
export function lightReturned(stage: Stage, x: number, y: number, u: number): void {
  if (u < 0 || u >= 1) return;
  stage.fx.wash('#ffd983', Math.sin(u * Math.PI) * 0.28);
  const r = (40 + u * 420) * U;
  stage.fx.ring(x, y, r, r * 0.3, '#ffd983', 3 * U, 1 - u);
}
