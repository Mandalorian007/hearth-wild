// The six Wardens: keepers who took a ring. People, drawn like the traveller but frost-lit,
// each with an element motif and a cold ring held aloft. Origin at the feet, facing right.
import {
  blob,
  c,
  dab,
  type ElementKey,
  el,
  INK,
  line,
  type Painter,
  type PaintOpts,
  poly,
  TAU,
} from '../ink';

const FROST = '#bfeee6';
const SKIN = '#d3d8dc';

interface WardenLook {
  cloak: string;
  shade: string;
  trim: string;
}
const LOOK: Record<ElementKey, WardenLook> = {
  wind: { cloak: '#5d7a78', shade: '#45605f', trim: '#a9c7b8' },
  leaf: { cloak: '#4f6040', shade: '#3a4a30', trim: '#7d9a4e' },
  water: { cloak: '#3e6272', shade: '#2d4a58', trim: '#7fb6c8' },
  stone: { cloak: '#6a6470', shade: '#504b58', trim: '#b0aab8' },
  fire: { cloak: '#6a4040', shade: '#4e2e30', trim: '#d9623a' },
  spark: { cloak: '#5a5278', shade: '#433c5c', trim: '#e8c14a' },
};

function coldRing(x: number, y: number, r: number, broken: boolean): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.lineWidth = 4.6;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 2.4;
  c.strokeStyle = broken ? '#8a93a8' : FROST;
  c.stroke();
  if (broken)
    line([x - r * 0.7, y - r * 0.9, x, y - r * 0.2, x - r * 0.3, y + r * 0.6], INK, 1.5, 0, 0.3);
}

function motifBack(k: ElementKey, b: number, sw: number): void {
  if (k === 'wind') {
    // A long scarf streaming behind.
    blob(
      [
        -6,
        -27 + b,
        -18,
        -30 + b + sw * 0.4,
        -30,
        -25 + b + sw,
        -40,
        -30 + b + sw * 1.4,
        -31,
        -21 + b + sw,
        -19,
        -24 + b + sw * 0.5,
      ],
      '#a9c7b8',
      1.3,
      0.4,
    );
  } else if (k === 'fire') {
    // An ash-grey shawl.
    blob([-13, -27 + b, -19, -16, -17, -6, -10, -10, -8, -22 + b], '#8a8492', 1.3, 0.4);
  } else if (k === 'stone') {
    poly([-19, -22 + b, -17, -31 + b, -8, -32 + b, -7, -23 + b], '#8e8894', 1.4, 0.5);
  }
}
function motifFront(k: ElementKey, b: number, t: number): void {
  if (k === 'wind') {
    line([-10, -12, -3, -15, 2, -10, -3, -7], '#dfeee8', 1.2, 1, 0.3);
  } else if (k === 'leaf') {
    line([-10, -22 + b, -4, -14, -8, -6, 0, -2], '#3f5a3a', 1.4, 0, 0.4);
    blob(el(-3, -14, 3.2, 1.8, 5), '#7d9a4e', 1, 0.3);
    blob(el(-9, -6, 3.2, 1.8, 5), '#6f8e4c', 1, 0.3);
  } else if (k === 'water') {
    line([-11, -6, -6, -8, -1, -5, 4, -8, 9, -5], '#7fb6c8', 1.3, 1, 0.3);
    line([-10, -10.5, -5, -12.5, 0, -9.5, 5, -12.5], '#7fb6c8', 1.1, 1, 0.3);
  } else if (k === 'stone') {
    poly([6, -23 + b, 9, -32 + b, 18, -31 + b, 19, -22 + b], '#8e8894', 1.4, 0.5);
    line([9, -32 + b, 13, -26 + b, 18, -31 + b], INK, 0.9, 0, 0.3);
  } else if (k === 'fire') {
    for (let i = 0; i < 4; i++)
      dab(
        -8 + i * 5,
        -4 - (i % 2) * 2,
        1.3,
        1.3,
        i % 2 ? '#d9623a' : '#f09a44',
        0.6 + 0.3 * Math.sin(t * 3 + i),
      );
  } else {
    line([-7, -22 + b, -2, -15, -6, -13, 0, -5], '#e8c14a', 1.6, 0, 0.3);
  }
}
function headwear(k: ElementKey, b: number): void {
  const y = -43 + b;
  if (k === 'wind') {
    blob([-9, y + 3, -8, y - 6, 0, y - 10, 8, y - 6, 9, y + 3, 0, y + 1], '#45605f', 1.5, 0.5);
    line([4, y - 8, 12, y - 20, 9, y - 9], '#dfeee8', 1.6, 0, 0.3);
  } else if (k === 'leaf') {
    line(
      [-9, y + 2, -6, y - 4, -3, y + 1, 0, y - 6, 3, y + 1, 6, y - 4, 9, y + 2],
      '#3f5a3a',
      1.8,
      0,
      0.3,
    );
    blob(el(-9, y, 3, 1.8, 5), '#7d9a4e', 1, 0.3);
  } else if (k === 'water') {
    blob(el(0, y + 2, 19, 4.6, 11), '#2f4a58', 1.6, 0.5);
    blob([-8, y + 1, -6, y - 8, 0, y - 11, 6, y - 8, 8, y + 1, 0, y + 3], '#3e6272', 1.5, 0.5);
    dab(-15, y + 9, 1, 1.8, '#7fb6c8');
    dab(14, y + 10, 1, 1.8, '#7fb6c8');
  } else if (k === 'stone') {
    poly([-8, y + 2, -9, y - 3, 9, y - 4, 8, y + 2], '#8e8894', 1.4, 0.5);
    poly([-5, y - 4, -4, y - 9, 6, y - 9, 6, y - 4], '#b0aab8', 1.3, 0.5);
  } else if (k === 'fire') {
    blob(el(0, y - 2, 7, 5.5, 8), '#8a8492', 1.4, 0.4);
    blob(el(0, y - 9, 4, 3.6, 7), '#b0aab8', 1.2, 0.3);
    line([-3, y - 9, 5, y - 12], '#6a4040', 1.2, 0, 0.2);
  } else {
    poly(
      [-8, y + 2, -9, y - 8, -4, y - 2, -1, y - 13, 3, y - 2, 8, y - 9, 8, y + 2],
      '#d9d2c2',
      1.3,
      0.4,
    );
    line([-1, y - 11, 0, y - 3], '#e8c14a', 1, 0, 0.2);
  }
}

export function warden(k: ElementKey): Painter {
  const L = LOOK[k];
  return (t: number, o: PaintOpts) => {
    const b = Math.sin(t * 1.7) * 0.8;
    const sw = Math.sin(t * 1.3) * 2;
    const st = o.walk ? Math.sin((o.step || 0) * TAU) : 0;
    const broken = !!o.broken;
    const wind = o.pose === 'windup';
    const atk = o.pose === 'attack';
    // Where the ring hand is.
    const hx = broken ? 20 : atk ? 27 : wind ? 12 : 19;
    const hy = broken ? -4 : atk ? -24 : wind ? -52 : -36;
    dab(0, 1, 14, 4.2, INK, 0.36);
    if (o.lean) c.rotate(o.lean);
    if (broken) c.scale(1, 0.82);
    blob(el(-5 + st * 2.5, -Math.max(0, st) * 1.6, 4.6, 3, 6), '#2a2433', 1.3, 0.3);
    blob(el(5 - st * 2.5, -Math.max(0, -st) * 1.6, 4.6, 3, 6), '#2a2433', 1.3, 0.3);
    motifBack(k, b, sw);
    blob(
      [-12, -1, -15, -14, -10, -29 + b, 0, -32 + b, 10, -29 + b, 15, -14, 12, -1, 0, 1.5],
      L.cloak,
      1.7,
      0.5,
    );
    dab(7, -13, 4.2, 11, L.shade, 0.6, 0.15);
    line([-12, -3, 0, -0.5, 12, -3], L.trim, 1.6, 1, 0.3);
    motifFront(k, b, t);
    // Arm and the cold ring.
    if (!broken) {
      line([9, -25 + b, (9 + hx) / 2 + 2, (-25 + hy) / 2 + 3, hx - 3, hy + 6], INK, 4.4, 1, 0.2);
      line(
        [9, -25 + b, (9 + hx) / 2 + 2, (-25 + hy) / 2 + 3, hx - 3, hy + 6],
        L.cloak,
        2.4,
        1,
        0.2,
      );
      blob(el(hx - 3, hy + 7, 3, 2.8, 6), SKIN, 1.1, 0.3);
    }
    coldRing(hx, hy + b * (broken ? 0 : 1), wind ? 9.5 : 8, broken);
    if (wind || atk) {
      c.save();
      c.globalAlpha *= 0.55;
      c.beginPath();
      c.arc(hx, hy + b, wind ? 14 : 12, 0, TAU);
      c.lineWidth = 1.4;
      c.strokeStyle = FROST;
      c.setLineDash([3, 4]);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }
    blob([-8, -27 + b, 0, -23.5 + b, 8, -27 + b, 6, -30.5 + b, -6, -30.5 + b], L.trim, 1.3, 0.4);
    const hd = broken ? 3 : 0;
    blob(el(0, -36 + b + hd, 8, 7.5, 9), SKIN, 1.5, 0.35);
    if (broken || o.hurt) {
      line([-4.4, -35 + b + hd, -1.6, -35 + b + hd], INK, 1, 0, 0.1);
      line([1.8, -35 + b + hd, 4.6, -35 + b + hd], INK, 1, 0, 0.1);
    } else {
      dab(-3, -35.3 + b, 1.25, 1.7, '#17131e');
      dab(3.2, -35.3 + b, 1.25, 1.7, '#17131e');
      dab(-2.7, -35.8 + b, 0.5, 0.6, FROST);
      dab(3.5, -35.8 + b, 0.5, 0.6, FROST);
    }
    line([-1.8, -31.4 + b + hd, 1.8, -31.4 + b + hd], INK, 0.9, 0, 0.1);
    c.save();
    c.translate(0, hd);
    headwear(k, b);
    c.restore();
  };
}
