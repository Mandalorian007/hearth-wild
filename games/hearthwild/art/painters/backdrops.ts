// Painted grounds, the parchment map and the story plates. `ground` is the artifact's, line
// for line. The world tile and the sky band split the same painting into a tileable ground
// and a horizon strip so a field larger than the screen can scroll.
import {
  bands as bandsAt0,
  blob,
  boilSeed,
  type Ctx2D,
  c,
  clamp,
  dab,
  EL,
  ELR,
  el,
  getSeed,
  INK,
  line,
  mixc,
  path,
  poly,
  put,
  R,
  ring,
  setCtx,
  setSeed,
} from '../ink';
import { hero, hollow, kiln, moss, pail, twig, wright } from './characters';
import { deadTree, forge, hearth, hut, tree } from './props';

export interface GroundPalette {
  sky: [string, string, string];
  stars?: number;
  moon?: number;
  sun?: number;
  hill: string;
  wood: string;
  g: [string, string];
  dabs: [string, string, string, string];
  pc: [string, string];
  tuft: string;
  flowers?: number;
  n?: number;
}
export const DUSK: GroundPalette = {
  sky: ['#4a4470', '#8d6f92', '#e9ab82'],
  stars: 1,
  moon: 1,
  hill: '#77698c',
  wood: '#5c6a58',
  g: ['#93a070', '#7b8b5c'],
  dabs: ['#a3ad78', '#6c7d54', '#87955f', '#7f9468'],
  pc: ['#96774f', '#b99766'],
  tuft: '#4c5a40',
};
export const GOLD: GroundPalette = {
  sky: ['#6f7fb2', '#e3a588', '#f7d79c'],
  sun: 500,
  hill: '#8a7a9a',
  wood: '#66754f',
  g: ['#a7b377', '#8a9960'],
  dabs: ['#b9c088', '#74875a', '#98a66a', '#8aa070'],
  pc: ['#96774f', '#b99766'],
  tuft: '#55653f',
  flowers: 1,
  n: 110,
};
export const BLIGHT: GroundPalette = {
  sky: ['#1f1d38', '#3a3560', '#6a5a86'],
  stars: 1,
  hill: '#3f3a58',
  wood: '#2f2d42',
  g: ['#6c6e80', '#55576a'],
  dabs: ['#7a7d90', '#4f5164', '#64667c', '#5d5574'],
  pc: ['#55576a', '#62647a'],
  tuft: '#3a3c4c',
};

/** Tint a ground palette toward a colour (per-region variants of GOLD and BLIGHT). */
export function tintPalette(p: GroundPalette, tint: string, amt: number): GroundPalette {
  const m = (h: string, k = 1) => mixc(h, tint, amt * k);
  return {
    ...p,
    sky: [m(p.sky[0], 0.6), m(p.sky[1], 0.8), m(p.sky[2], 0.8)],
    hill: m(p.hill),
    wood: m(p.wood),
    g: [m(p.g[0]), m(p.g[1])],
    dabs: [m(p.dabs[0]), m(p.dabs[1]), m(p.dabs[2]), m(p.dabs[3])],
    pc: [m(p.pc[0], 0.5), m(p.pc[1], 0.5)],
    tuft: m(p.tuft, 0.6),
  };
}

/** Pixels per unit of the canvas being painted (for the artifact's pixel read in `ground`). */
let pxScale = 1;
export function setPaintScale(s: number): void {
  pxScale = s;
}

function sky(W: number, o: GroundPalette): void {
  const g = c.createLinearGradient(0, 0, 0, 100);
  g.addColorStop(0, o.sky[0]);
  g.addColorStop(0.55, o.sky[1]);
  g.addColorStop(1, o.sky[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, 100);
  setSeed(11);
  if (o.stars) {
    for (let i = 0; i < 16; i++) {
      dab(R() * W, R() * 40, 0.9 + R() * 0.6, 0.9 + R() * 0.6, '#f6e9c8', 0.5 + R() * 0.4);
    }
  }
  if (o.moon) {
    dab(566, 30, 11, 11, '#f6e6bd', 1);
    dab(561, 27, 10, 10, o.sky[1], 0.55);
  }
  if (o.sun) {
    dab(o.sun, 92, 46, 46, '#ffd983', 0.25);
    dab(o.sun, 92, 24, 24, '#ffe9b0', 0.95);
  }
  blob(
    [-20, 110, -20, 72, 70, 56, 160, 74, 250, 58, 350, 76, 450, 56, 545, 72, 660, 58, 660, 110],
    o.hill,
    0,
  );
  // A picture wider than the artifact's 640 units gets the hills again, mirrored, and a longer
  // treeline; at 640 this paints exactly what the artifact does.
  if (W > 660) {
    blob(
      [
        1340, 110, 1340, 72, 1250, 56, 1160, 74, 1070, 58, 970, 76, 870, 56, 775, 72, 660, 58, 640,
        62, 640, 110,
      ],
      o.hill,
      0,
    );
  }
  const tl = [-10, 104];
  const tn = Math.max(26, Math.ceil(W / 25));
  for (let i = 0; i <= tn; i++) tl.push(i * 25, i % 2 ? 74 + R() * 6 : 84 + R() * 5);
  tl.push(tn * 25, 104);
  blob(tl, o.wood, 0, 1.5);
}
const GROUND_EDGE = [
  -300, 700, -300, 92, -60, 90, 80, 86, 200, 91, 330, 87, 460, 92, 560, 88, 700, 91, 940, 92, 940,
  700,
];

/**
 * The artifact's painted ground: sky, hills, treeline, grass with dabs, optional dirt paths
 * (`pp`: point lists) and clearings (`cl`: [x, y, rx, ry]), then tufts, flowers and pebbles.
 */
export function ground(
  W: number,
  H: number,
  o: GroundPalette,
  pp: readonly (readonly number[])[] = [],
  cl: readonly (readonly number[])[] = [],
): void {
  sky(W, o);
  const g = c.createLinearGradient(0, 86, 0, H);
  g.addColorStop(0, o.g[0]);
  g.addColorStop(1, o.g[1]);
  blob(GROUND_EDGE, g, 0, 1);
  for (let i = 0; i < 170; i++) {
    dab(
      R() * W,
      92 + R() * 268,
      6 + R() * 20,
      2 + R() * 5,
      o.dabs[i % 4]!,
      0.22,
      (R() - 0.5) * 0.5,
    );
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let k = 0; k < pp.length; k++) {
    setSeed(20 + k);
    path(pp[k]!, 1, 0, 0);
    c.strokeStyle = o.pc[0];
    c.lineWidth = 40;
    c.stroke();
  }
  for (let k = 0; k < cl.length; k++) {
    setSeed(30 + k);
    path(el(cl[k]![0]!, cl[k]![1]!, cl[k]![2]! + 5, cl[k]![3]! + 4, 12), 1, 1, 3);
    c.fillStyle = o.pc[0];
    c.fill();
  }
  for (let k = 0; k < pp.length; k++) {
    setSeed(20 + k);
    path(pp[k]!, 1, 0, 0);
    c.strokeStyle = o.pc[1];
    c.lineWidth = 33;
    c.stroke();
  }
  for (let k = 0; k < cl.length; k++) {
    setSeed(30 + k);
    path(el(cl[k]![0]!, cl[k]![1]!, cl[k]![2]!, cl[k]![3]!, 12), 1, 1, 3);
    c.fillStyle = o.pc[1];
    c.fill();
  }
  setSeed(41);
  const hasP = pp.length || cl.length;
  for (let i = 0; i < (o.n || 70); i++) {
    const px = R() * W;
    const py = 100 + R() * 260;
    const onP = hasP && c.getImageData((px * pxScale) | 0, (py * pxScale) | 0, 1, 1).data[0]! > 170;
    if (onP) dab(px, py, 2 + R() * 5, 1 + R() * 2, i % 2 ? '#cdb083' : '#9c7f58', 0.6);
    else if (o.flowers && i % 3 === 0) {
      dab(px, py, 2.6, 2.2, i % 2 ? '#f6ead0' : '#f0b7a8', 0.95);
      dab(px, py, 0.9, 0.9, '#f2b54a');
    } else line([px - 3, py - 5, px, py, px + 3, py - 6], o.tuft, 1.1, 0, 0.6);
  }
}

/** Size of the tileable ground and the sky band, in units. */
export const TILE_W = 640;
export const TILE_H = 360;
export const BAND_H = 132;
/** The y inside the band where the ground begins (the artifact's horizon). */
export const BAND_HORIZON = 100;

/** The flat ground colour of a palette's tile. */
export function tileBase(o: GroundPalette): string {
  return mixc(o.g[0], o.g[1], 0.5);
}
/** A tileable ground: the same dabs, tufts and flowers, wrapped at the edges. */
export function groundTile(o: GroundPalette): void {
  const W = TILE_W;
  const H = TILE_H;
  c.fillStyle = tileBase(o);
  c.fillRect(0, 0, W, H);
  setSeed(11);
  const wrap = (x: number, y: number, m: number, fn: (x: number, y: number) => void) => {
    const s0 = getSeed();
    let s1 = s0;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const X = x + ox * W;
        const Y = y + oy * H;
        if (X < -m || X > W + m || Y < -m || Y > H + m) continue;
        setSeed(s0);
        fn(X, Y);
        s1 = getSeed();
      }
    }
    setSeed(s1);
  };
  for (let i = 0; i < 228; i++) {
    const x = R() * W;
    const y = R() * H;
    const rx = 6 + R() * 20;
    const ry = 2 + R() * 5;
    const rot = (R() - 0.5) * 0.5;
    wrap(x, y, 30, (X, Y) => dab(X, Y, rx, ry, o.dabs[i % 4]!, 0.22, rot));
  }
  setSeed(41);
  const n = Math.round(((o.n || 70) * H) / 260);
  for (let i = 0; i < n; i++) {
    const px = R() * W;
    const py = R() * H;
    if (o.flowers && i % 3 === 0) {
      wrap(px, py, 6, (X, Y) => {
        dab(X, Y, 2.6, 2.2, i % 2 ? '#f6ead0' : '#f0b7a8', 0.95);
        dab(X, Y, 0.9, 0.9, '#f2b54a');
      });
    } else {
      wrap(px, py, 8, (X, Y) => line([X - 3, Y - 5, X, Y, X + 3, Y - 6], o.tuft, 1.1, 0, 0.6));
    }
  }
}
/** The horizon strip: sky, hills, treeline and the top edge of the ground, fading out below. */
export function skyBand(o: GroundPalette): void {
  sky(TILE_W, o);
  const g = c.createLinearGradient(0, 86, 0, BAND_H);
  g.addColorStop(0, o.g[0]);
  g.addColorStop(1, tileBase(o));
  blob(GROUND_EDGE, g, 0, 1);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const f = c.createLinearGradient(0, BAND_H - 26, 0, BAND_H);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = f;
  c.fillRect(0, BAND_H - 26, TILE_W, 27);
  c.restore();
}

/**
 * The horizon strip made to wrap: the strip, then its mirror image (without the moon or sun), so
 * a canvas two tiles wide repeats without a seam and the far hills can slide with the camera.
 */
export function skyBandWrap(o: GroundPalette): void {
  c.save();
  c.beginPath();
  c.rect(0, 0, TILE_W, BAND_H);
  c.clip();
  skyBand(o);
  c.restore();
  c.save();
  c.beginPath();
  c.rect(TILE_W, 0, TILE_W, BAND_H);
  c.clip();
  c.translate(2 * TILE_W, 0);
  c.scale(-1, 1);
  skyBand({ ...o, moon: undefined, sun: undefined });
  c.restore();
}

/* ---------- the parchment map (pitch ch. 10) ---------- */

/** Map stops in units: the hearth, six regions in order, the Ringworks. */
export const MAP_POINTS: readonly (readonly [number, number])[] = [
  [64, 304],
  [150, 236],
  [246, 292],
  [336, 214],
  [430, 276],
  [508, 182],
  [566, 112],
  [606, 62],
];
/** The parchment map. `numerals` false leaves out the handwritten 1–6 beside the stops. */
export function parchmentMap(W: number, H: number, numerals = true): void {
  const MP = MAP_POINTS;
  const p: number[] = [];
  let x: number;
  let y: number;
  c.fillStyle = '#e6d5ae';
  c.fillRect(0, 0, W, H);
  setSeed(5);
  for (let i = 0; i < 70; i++) {
    dab(R() * W, R() * H, 10 + R() * 34, 6 + R() * 16, i % 2 ? '#d8c394' : '#efe2c0', 0.35, R());
  }
  for (let i = 0; i < 8; i++) {
    x = R() * W;
    y = 40 + R() * 280;
    line([x - 60, y + R() * 14, x - 20, y - 8, x + 24, y + 6, x + 64, y - 4], '#b7a070', 1, 1, 2);
  }
  blob(
    [-20, 380, -20, 330, 90, 344, 210, 330, 330, 350, 470, 336, 660, 350, 660, 380],
    '#b9d0cc',
    1.3,
    2,
  );
  line([40, 350, 70, 346, 100, 352], '#7fa5a0', 1, 1, 1);
  line([300, 356, 330, 351, 362, 357], '#7fa5a0', 1, 1, 1);
  for (const q of MP) p.push(q[0], q[1]);
  c.setLineDash([6, 7]);
  line(p, INK, 2, 1, 0.5);
  c.setLineDash([]);
  x = MP[0]![0];
  y = MP[0]![1];
  blob(
    [x - 9, y + 8, x - 10, y - 10, x - 4, y - 22, x + 4, y - 22, x + 10, y - 10, x + 9, y + 8],
    '#958f9e',
    1.6,
    0.5,
  );
  poly([x + 14, y + 8, x + 15, y - 4, x + 31, y - 4, x + 32, y + 8], '#cdb98f', 1.3, 0.4);
  blob([x + 11, y - 3, x + 23, y - 14, x + 35, y - 3], '#8a5648', 1.3, 0.4);
  x = MP[1]![0];
  y = MP[1]![1];
  for (let i = 0; i < 3; i++) {
    line(
      [x - 26, y - 6 + i * 8, x - 6, y - 12 + i * 8, x + 10, y - 4 + i * 8, x + 26, y - 10 + i * 8],
      '#7fa89a',
      2,
      1,
      0.6,
    );
  }
  poly([x + 18, y + 14, x + 19, y - 2, x + 23, y - 2, x + 24, y + 14], '#6e5346', 1.1, 0.3);
  blob([x + 12, y - 2, x + 24, y - 16, x + 34, y - 6, x + 24, y + 1], '#a9c7b8', 1.3, 0.6);
  x = MP[2]![0];
  y = MP[2]![1];
  for (let i = 0; i < 3; i++) {
    const tx2 = x - 20 + i * 20;
    const ty2 = y + 8 - (i % 2) * 8;
    poly([tx2 - 2, ty2 + 10, tx2 - 1.5, ty2, tx2 + 1.5, ty2, tx2 + 2, ty2 + 10], '#6e5346', 1, 0.3);
    blob(el(tx2, ty2 - 8, 10, 10, 8), i % 2 ? '#8fae5c' : '#7d9a4e', 1.4, 0.8);
  }
  x = MP[3]![0];
  y = MP[3]![1];
  blob(el(x, y + 4, 30, 12, 10), '#8fc0cf', 1.5, 1);
  line([x - 16, y + 2, x - 8, y - 1, x, y + 2], '#4f8fa3', 1.2, 1, 0.4);
  line([x + 2, y + 8, x + 10, y + 5, x + 18, y + 8], '#4f8fa3', 1.2, 1, 0.4);
  line([x - 24, y - 6, x - 24, y - 18], '#55653f', 1.4, 0, 0.4);
  line([x + 26, y - 4, x + 27, y - 17], '#55653f', 1.4, 0, 0.4);
  x = MP[4]![0];
  y = MP[4]![1];
  poly([x - 34, y + 12, x - 16, y - 18, x - 4, y + 12], '#9a8f80', 1.6, 0.6);
  poly([x - 12, y + 12, x + 8, y - 28, x + 30, y + 12], '#aaa092', 1.6, 0.6);
  line([x + 8, y - 28, x + 4, y - 12, x + 12, y - 4], INK, 1, 0, 0.4);
  x = MP[5]![0];
  y = MP[5]![1];
  poly([x - 30, y + 12, x - 10, y - 18, x + 10, y - 18, x + 30, y + 12], '#8f5a48', 1.6, 0.6);
  dab(x, y - 18, 10, 3.5, '#f09a44');
  line([x - 2, y - 24, x - 6, y - 32, x - 1, y - 40], '#8a8492', 1.4, 1, 0.6);
  line([x + 5, y - 24, x + 9, y - 32, x + 5, y - 38], '#8a8492', 1.2, 1, 0.6);
  x = MP[6]![0];
  y = MP[6]![1];
  blob(
    [
      x - 28,
      y - 2,
      x - 22,
      y - 16,
      x - 6,
      y - 22,
      x + 10,
      y - 18,
      x + 26,
      y - 12,
      x + 24,
      y,
      x - 10,
      y + 2,
    ],
    '#9c98ac',
    1.5,
    0.8,
  );
  line([x - 2, y + 2, x - 8, y + 14, x, y + 12, x - 6, y + 26], '#e8c14a', 2.4, 0, 0.4);
  x = MP[7]![0];
  y = MP[7]![1];
  poly(
    [
      x - 14,
      y + 18,
      x - 9,
      y - 12,
      x - 4,
      y - 4,
      x,
      y - 30,
      x + 4,
      y - 4,
      x + 9,
      y - 12,
      x + 14,
      y + 18,
    ],
    '#262030',
    1.6,
    0.5,
    '#737a98',
  );
  if (!numerals) return;
  c.fillStyle = INK;
  c.font = 'italic 17px "IM Fell English","Iowan Old Style","Palatino Linotype",Georgia,serif';
  for (let i = 1; i < 7; i++) c.fillText(String(i), MP[i]![0] - 44, MP[i]![1] + (i % 2 ? -18 : 30));
}

/** The meadow behind a keeper portrait (the artifact's keeper cards). */
export function cardGround(W: number, H: number, seed: number): void {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4a4470');
  g.addColorStop(0.5, '#8d6f92');
  g.addColorStop(0.62, '#b98d86');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  setSeed(seed);
  blob(
    [
      -20,
      H + 20,
      -20,
      H * 0.6,
      W * 0.3,
      H * 0.56,
      W * 0.7,
      H * 0.6,
      W + 20,
      H * 0.57,
      W + 20,
      H + 20,
    ],
    '#869764',
    0,
    1,
  );
  for (let i = 0; i < 40; i++) {
    dab(
      R() * W,
      H * 0.62 + R() * H * 0.4,
      6 + R() * 18,
      2 + R() * 5,
      ['#a3ad78', '#6c7d54', '#87955f', '#7f9468'][i % 4]!,
      0.25,
      (R() - 0.5) * 0.5,
    );
  }
  for (let i = 0; i < 14; i++) {
    const px = R() * W;
    const py = H * 0.66 + R() * H * 0.32;
    line([px - 3, py - 5, px, py, px + 3, py - 6], '#4c5a40', 1.1, 0, 0.6);
  }
}

/* ---------- story plates: whole pictures, composed and lit in Canvas2D ---------- */

/** A light of a plate: [x, y, radius, 'r,g,b', alpha, squash]. */
export type PlateLight = [number, number, number, string, number, number];
export type Amb3 = readonly [string, string, string];
export const AMB_DAY: Amb3 = ['#fff6e6', '#f4e6cf', '#dccab0'];
export const AMB_DUSK: Amb3 = ['#d6cde6', '#958bb6', '#70678f'];
export const AMB_GOLD: Amb3 = ['#f6ead6', '#e6cdb0', '#c4a98e'];
export const AMB_NIGHT: Amb3 = ['#a3a4cc', '#6c6da0', '#4b4c78'];
export const AMB_BLIGHT: Amb3 = ['#9c9dc8', '#6a6b9e', '#484974'];
export const AMB_MAP: Amb3 = ['#fff8ea', '#f4e8d0', '#dccdb0'];
/** The hearth's dirt paths and forge clearing, as in plates II, IV and V. */
export const HEARTH_PATHS: readonly (readonly number[])[] = [
  [296, 372, 304, 312, 326, 262, 334, 206, 331, 160],
  [322, 268, 372, 290, 452, 296, 528, 276],
];
export const HEARTH_CLEARING: readonly (readonly number[])[] = [[520, 262, 91, 30]];

export interface PlateSpec {
  amb: Amb3;
  vig: number;
  /** Paints the ground (once). */
  paint(W: number, H: number): void;
  /** Draws the figures and pushes the lights. */
  draw(t: number, LS: PlateLight[]): void;
  /** Unlit marks drawn over the light map. */
  fx?(t: number, W: number, H: number): void;
  /**
   * Width of the picture in units (default 640). A wider picture paints its ground over the
   * whole width and centres the 640-unit composition (`draw`, `fx` and the lights) in it.
   */
  W?: number;
}
const rgbs = (k: readonly [number, number, number]) => `${k[0]},${k[1]},${k[2]}`;

/** Plate I: the Ringwright among Hollows. */
const plateRingwright: PlateSpec = {
  amb: AMB_BLIGHT,
  vig: 0.7,
  paint: (W, H) => ground(W, H, BLIGHT),
  draw(t, LS) {
    const cols = ['leaf', 'water', 'stone', 'fire', 'spark', 'wind'] as const;
    deadTree(70, 150, 1);
    deadTree(590, 160, 1.1);
    deadTree(250, 118, 0.7);
    put(hollow, 222, 206, 0.6, 1, t, { ph: 1 });
    put(hollow, 452, 210, 0.66, -1, t, { ph: 2 });
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.08 + i * 0.168);
      const x = 320 + Math.cos(a) * 170;
      const y = 196 + Math.sin(a) * 110 + Math.sin(t * 1.3 + i) * 3;
      c.save();
      c.setLineDash([3, 5]);
      line([360, 88, x, y], '#4d5270', 1.2, 0, 0.2);
      c.setLineDash([]);
      c.translate(x, y);
      c.globalAlpha = 0.8;
      ring(15, 15, EL[cols[i]!], 3.6, [], 0);
      c.restore();
      LS.push([x, y, 34, rgbs(ELR[cols[i]!]), 0.4, 1]);
    }
    put(wright, 320, 262, 1.5, 1, t);
    put(hollow, 140, 292, 1.15, 1, t, {});
    put(hollow, 520, 296, 1.05, -1, t, { ph: 3 });
    LS.push(
      [360, 98, 70, '150,235,225', 0.8, 1],
      [320, 116, 40, '150,235,225', 0.4, 1],
      [140, 235, 44, '150,235,225', 0.6, 1],
      [520, 243, 40, '150,235,225', 0.6, 1],
      [222, 176, 24, '150,235,225', 0.5, 1],
      [452, 177, 26, '150,235,225', 0.5, 1],
    );
  },
  fx(t, W, H) {
    for (let i = 0; i < 16; i++) {
      const ph = (t * 0.08 + i * 0.37) % 1;
      dab(
        ((i * 97) % W) + Math.sin(t * 0.3 + i) * 10,
        H - ph * H * 0.9,
        1.4,
        1.4,
        '#cfd6ee',
        (1 - ph) * 0.6,
      );
    }
    for (let i = 0; i < 5; i++)
      dab(((t * 8 + i * 150) % (W + 200)) - 100, 300 + i * 8, 90, 10, '#b9b6d6', 0.07);
  },
};

/** The lights of plate II (the hearth at dusk), shared with the gallery's Stage version. */
export function hearthLights(t: number, LS: PlateLight[]): void {
  const fl = 0.9 + 0.07 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23.7);
  const hpl = 0.5 + 0.5 * Math.sin(t * 1.7);
  const bp = 0.5 + 0.5 * Math.sin(t * 2.2);
  LS.push(
    [557, 202, 150, '255,200,130', 0.95 * fl, 1],
    [540, 262, 150, '255,186,110', 0.6 * fl, 0.42],
    [425, 234, 50, '255,176,96', 0.75 * fl, 1],
    [510, 256, 24, '255,190,110', 0.6, 1],
    [257, 218, 74, '255,220,160', 0.9, 1],
    [230, 264, 104, '255,210,145', 0.7 + 0.12 * bp, 0.44],
    [331, 112, 62, '255,224,165', 0.55 + 0.25 * hpl, 1],
    [331, 156, 74, '255,214,150', 0.4, 0.4],
    [428, 99, 24, '255,214,150', 0.8, 1],
    [27, 212, 40, '150,235,225', 0.6, 1],
  );
}
/** Plate II: the hearth at dusk. This is the cover. */
const plateHearth: PlateSpec = {
  amb: AMB_DUSK,
  vig: 0.55,
  paint: (W, H) => ground(W, H, DUSK, HEARTH_PATHS, HEARTH_CLEARING),
  draw(t, LS) {
    hut();
    tree(150, 104, 0.95, '#5f7a4e', '#7f9a60');
    tree(252, 94, 0.75, '#b0763f', '#cf9a55');
    tree(505, 100, 0.85, '#5f7a4e', '#7f9a60');
    tree(606, 132, 1.05, '#6a8052', '#8aa063');
    hearth(t);
    tree(76, 176, 1.12, '#56704a', '#738f58');
    forge(t);
    put(hollow, 27, 262, 1, 1, t, {});
    bandsAt(226, 262, t);
    put(hero, 226, 262, 1.12, 1, t, {});
    put(kiln, 430, 262, 1.15, -1, t, {});
    tree(628, 352, 1.35, '#4f6945', '#6c8752');
    hearthLights(t, LS);
  },
  fx(t) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.22 + i / 4) % 1;
      dab(
        402 + Math.sin(ph * 5 + i) * 5 - ph * 16,
        158 - ph * 58,
        5 + ph * 10,
        4 + ph * 8,
        '#e2d6d2',
        (1 - ph) * 0.42,
      );
    }
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.45 + i * 0.37) % 1;
      dab(
        226 + Math.cos(i * 2.1) * (26 + i * 3),
        260 + Math.sin(i * 2.1) * 9 - ph * 30,
        1.5,
        1.5,
        i % 2 ? '#ffe09a' : '#f6a25e',
        (1 - ph) * 0.9,
      );
    }
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i * 0.23) % 1;
      dab(558 + Math.sin(i * 3 + ph * 4) * 8, 186 - ph * 46, 1.3, 1.3, '#ffcf8a', (1 - ph) * 0.9);
    }
    for (let i = 0; i < 9; i++) {
      const fx = 60 + i * 67 + Math.sin(t * 0.5 + i * 1.7) * 14;
      const fy = 120 + ((i * 53) % 170) + Math.cos(t * 0.4 + i * 2) * 8;
      const fa = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + i));
      dab(fx, fy, 4.5, 4.5, '#ffd983', fa * 0.18);
      dab(fx, fy, 1.4, 1.4, '#fff0bf', fa);
    }
  },
};
function bandsAt(x: number, y: number, t: number): void {
  bandsAt0(x, y, t, [1, 1, 1, 0]);
}

/** Plate III: making a friend (the still moment the Twigjack takes the berry). */
const plateMeadow: PlateSpec = {
  amb: AMB_GOLD,
  vig: 0.55,
  paint: (W, H) => ground(W, H, GOLD),
  draw(t, LS) {
    const x = 326;
    const y = 268;
    tree(90, 112, 0.9, '#6a8052', '#8aa063');
    tree(206, 96, 0.7, '#b0763f', '#cf9a55');
    tree(430, 98, 0.8, '#6a8052', '#8aa063');
    tree(606, 150, 1.1, '#5f7a4e', '#7f9a60');
    put(moss, 150, 196, 0.8, 1, t, { ph: 1, hop: 2 });
    put(pail, 560, 188, 0.7, -1, t, {});
    c.save();
    c.translate(x, y + 1);
    c.globalAlpha = 0.5;
    ring(40, 14, '#f6ead0', 2.4, [3, 6], 0);
    c.globalAlpha = 1;
    c.beginPath();
    c.ellipse(0, 0, 40, 14, 0, 0, 6.2832);
    c.lineCap = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 6.5;
    c.stroke();
    c.strokeStyle = '#ffd983';
    c.lineWidth = 4;
    c.stroke();
    c.restore();
    put(hero, 250, 268, 1.12, 1, t, { noLantern: 1, berry: 1, sy: 0.88 });
    put(twig, x, y, 1.25, -1, t, { happy: 1, hop: 8 });
    tree(34, 346, 1.3, '#56704a', '#738f58');
    tree(628, 352, 1.35, '#4f6945', '#6c8752');
    LS.push(
      [500, 96, 220, '255,214,150', 0.5, 1],
      [262, 250, 90, '255,226,170', 0.5, 0.6],
      [x, y - 30, 90, '255,214,150', 0.5, 1],
    );
  },
  fx(t) {
    for (let i = 0; i < 18; i++)
      dab(
        (i * 71 + t * 14) % 640,
        110 + ((i * 47) % 230) + Math.sin(t + i) * 6,
        1.3,
        1.3,
        '#fff3cf',
        0.7,
      );
  },
};
const plateMap: PlateSpec = {
  amb: AMB_MAP,
  vig: 0.38,
  paint: (W, H) => parchmentMap(W, H),
  draw() {},
};
/** The map without its numerals, for a scene that draws its own numbered stops over it. */
const plateMapBare: PlateSpec = { ...plateMap, paint: (W, H) => parchmentMap(W, H, false) };
export const PLATES = {
  cover: plateHearth,
  ringwright: plateRingwright,
  meadow: plateMeadow,
  map: plateMap,
  mapBare: plateMapBare,
} as const;
export type PlateId = keyof typeof PLATES;

let grainCanvas: HTMLCanvasElement | null = null;
/** The artifact's paper grain: 320×180 of seeded noise. */
export function grainPixels(): Uint8ClampedArray {
  const d = new Uint8ClampedArray(320 * 180 * 4);
  let s = 99;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = 128 + (s / 2147483647 - 0.5) * 110;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v * 0.96;
    d[i + 3] = 255;
  }
  return d;
}
function grain(): HTMLCanvasElement {
  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas');
    grainCanvas.width = 320;
    grainCanvas.height = 180;
    const g = grainCanvas.getContext('2d')!;
    const img = g.createImageData(320, 180);
    img.data.set(grainPixels());
    g.putImageData(img, 0, 0);
  }
  return grainCanvas;
}
function light2d(
  g: Ctx2D,
  x: number,
  y: number,
  r: number,
  rgb: string,
  a: number,
  sy: number,
): void {
  g.save();
  g.translate(x, y);
  g.scale(1, sy || 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(-r, -r, 2 * r, 2 * r);
  g.restore();
}

/**
 * Render a whole plate into a canvas with the artifact's own Canvas2D compositing: ground,
 * figures, light map (multiply), glow (lighter), grain (overlay) and vignette. For DOM pages
 * (title, story) and as the reference the WebGPU light pass is checked against.
 * `width` is in pixels; the plate is 640×360 units.
 */
export function renderPlate(id: PlateId, width = 1280, t = 1): HTMLCanvasElement {
  return renderSpec(PLATES[id], width, t);
}
/** `renderPlate` for any spec (the story plates in `plates.ts` use it). */
export function renderSpec(P: PlateSpec, width = 1280, t = 1): HTMLCanvasElement {
  const W = P.W ?? 640;
  const S = width / W;
  const H = 360;
  const dx = (W - 640) / 2;
  const mk = () => {
    const k = document.createElement('canvas');
    k.width = Math.round(W * S);
    k.height = Math.round(H * S);
    return k;
  };
  const out = mk();
  const x = out.getContext('2d', { willReadFrequently: true })!;
  const lm = mk();
  const L = lm.getContext('2d')!;
  setCtx(x);
  setPaintScale(S);
  x.setTransform(S, 0, 0, S, 0, 0);
  P.paint(W, H);
  setSeed(boilSeed(Math.floor(t / 0.32)));
  const LS: PlateLight[] = [];
  x.translate(dx, 0);
  P.draw(t, LS);
  x.setTransform(S, 0, 0, S, 0, 0);
  for (const l of LS) l[0] += dx;
  L.setTransform(S, 0, 0, S, 0, 0);
  const g = L.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, P.amb[0]);
  g.addColorStop(0.28, P.amb[1]);
  g.addColorStop(1, P.amb[2]);
  L.fillStyle = g;
  L.fillRect(0, 0, W, H);
  L.globalCompositeOperation = 'lighter';
  for (const l of LS) light2d(L, l[0], l[1], l[2], l[3], l[4], l[5]);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'multiply';
  x.drawImage(lm, 0, 0);
  x.setTransform(S, 0, 0, S, 0, 0);
  x.globalCompositeOperation = 'lighter';
  for (const l of LS) if (l[5] === 1) light2d(x, l[0], l[1], l[2] * 0.5, l[3], l[4] * 0.3, 1);
  x.globalCompositeOperation = 'source-over';
  if (P.fx) {
    x.translate(dx, 0);
    P.fx(t, W, H);
    x.setTransform(S, 0, 0, S, 0, 0);
  }
  x.globalCompositeOperation = 'overlay';
  x.globalAlpha = 0.3;
  x.drawImage(grain(), 0, 0, W, H);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  const v = x.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(34,24,44,0)');
  v.addColorStop(1, `rgba(34,24,44,${clamp(P.vig, 0, 1)})`);
  x.fillStyle = v;
  x.fillRect(0, 0, W, H);
  setPaintScale(1);
  return out;
}
