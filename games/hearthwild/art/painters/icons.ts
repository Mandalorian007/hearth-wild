// Small marks for DOM panels: resources, blessings, the lantern mote. Each paints inside a
// 40×40 unit box centred on the origin.
import type { BlessingId, ResourceId } from '../../rules/types';
import { blob, c, dab, EL, el, flame, INK, line, PALETTE, poly, ring } from '../ink';

export const RESOURCE_ICON: Record<ResourceId, () => void> = {
  berries() {
    line([0, -4, 2, -13, 8, -15], '#55653f', 1.6, 1, 0.3);
    dab(7, -14, 4, 2.2, '#7d9a4e', 1, -0.5);
    for (const [x, y] of [
      [-7, 2],
      [6, 3],
      [0, 9],
    ] as const) {
      dab(x, y, 7.4, 7.4, INK);
      dab(x, y, 6.2, 6.2, '#d9623a');
      dab(x - 2, y - 2.2, 1.8, 1.8, '#f6c9b0');
    }
  },
  wood() {
    blob([-15, 2, -15, -8, 9, -9, 9, 1], '#8a6a50', 1.6, 0.5);
    blob(el(9, -4, 3.6, 5.2, 8), '#d9bf92', 1.3, 0.3);
    blob([-11, 12, -11, 2, 13, 1, 13, 11], '#a57d58', 1.6, 0.5);
    blob(el(13, 6, 3.6, 5.2, 8), '#d9bf92', 1.3, 0.3);
    line([-8, -4, 3, -4.5], '#5c4334', 1, 0, 0.3);
    line([-6, 7, 6, 6.5], '#7e5c40', 1, 0, 0.3);
  },
  stone() {
    poly([-15, 10, -12, -5, -1, -12, 9, -5, 13, 10], '#8e8894', 1.8, 0.7);
    line([-12, -5, -3, 0, 9, -5], INK, 1.1, 0, 0.3);
    line([-3, 0, -4, 10], INK, 1.1, 0, 0.3);
    dab(-5, -6, 4, 2.2, '#b0aab8', 0.7, -0.4);
  },
  fibre() {
    for (let i = 0; i < 5; i++) {
      line(
        [-8 + i * 4, 13, -10 + i * 5, 0, -12 + i * 6, -13],
        i % 2 ? '#b9c088' : '#d8cf9a',
        2.2,
        1,
        0.5,
      );
    }
    line([-11, 2, 0, 4, 11, 2], INK, 3.6, 1, 0.3);
    line([-11, 2, 0, 4, 11, 2], '#96774f', 1.8, 1, 0.3);
  },
  ore() {
    poly([-15, 10, -11, -6, 0, -12, 11, -5, 15, 10], '#7f7a88', 1.8, 0.7);
    poly([-9, 2, -5, -4, 0, 1, -4, 6], '#c98a4a', 1.1, 0.3);
    poly([2, -4, 7, -7, 10, -1, 5, 2], '#e0a868', 1.1, 0.3);
    poly([4, 6, 8, 3, 11, 7, 7, 9], '#c98a4a', 1.1, 0.3);
    dab(6, -4, 1, 1, '#fff0bf');
  },
  ingots() {
    poly([-15, 12, -11, 3, 3, 3, 7, 12], '#c98a4a', 1.6, 0.4);
    poly([-5, 12, -1, 3, 13, 3, 16, 12], '#b47a40', 1.6, 0.4);
    poly([-9, 3, -5, -7, 9, -7, 12, 3], '#e0a868', 1.6, 0.4);
    line([-3, -4, 5, -4], '#fff0bf', 1.4, 0, 0.3);
  },
  tonics() {
    // Warm glass: a tonic is the traveller's, so nothing about it is pale blue.
    blob([-9, 13, -11, 1, -4, -5, -4, -11, 4, -11, 4, -5, 11, 1, 9, 13], '#ecd9a8', 1.7, 0.4);
    blob([-8, 12, -9, 4, 9, 4, 8, 12], '#d9623a', 0, 0.4);
    poly([-5, -11, -5, -15, 5, -15, 5, -11], '#8a6a50', 1.3, 0.3);
    dab(-5, 0, 1.4, 3.4, '#f6ead0', 0.85);
  },
};

// A blessing is the traveller's: warm, always. The band it sits on is lantern gold for all six,
// and the element is told by the shape and a warm-leaning hue of its colour. Nothing here is
// pale blue-green: that family is frost, and frost means harm (non-negotiable 1).
const WIND = '#d9c27c';
const WIND_HI = '#fff0bf';
const WATER = '#5c9a8f';
const WATER_HI = '#f6ead0';

function bandRing(): void {
  c.save();
  c.translate(0, 9);
  ring(15, 5.5, PALETTE.lantern, 3, [], 0);
  c.restore();
}
export const BLESSING_ICON: Record<BlessingId, () => void> = {
  galeStep() {
    bandRing();
    line([-13, -3, -2, -7, 6, -3, 3, 1, -1, -2], INK, 4, 1, 0.3);
    line([-13, -3, -2, -7, 6, -3, 3, 1, -1, -2], WIND, 2.2, 1, 0.3);
    line([-9, -11, 3, -14, 11, -10], INK, 3.6, 1, 0.3);
    line([-9, -11, 3, -14, 11, -10], WIND_HI, 1.8, 1, 0.3);
  },
  rootSnare() {
    bandRing();
    line([-10, 4, -6, -6, 1, -2, 6, -13], INK, 4, 1, 0.3);
    line([-10, 4, -6, -6, 1, -2, 6, -13], '#6e5346', 2.2, 1, 0.3);
    blob([6, -13, 12, -16, 14, -9, 8, -8], EL.leaf, 1.3, 0.3);
    blob([-6, -6, -13, -9, -12, -2], EL.leaf, 1.3, 0.3);
  },
  tideWall() {
    bandRing();
    blob([-13, 3, -13, -6, -7, -12, -1, -6, 5, -12, 12, -6, 13, 3], WATER, 1.7, 0.4);
    line([-9, -3, -4, -6, 1, -3, 6, -6, 10, -3], WATER_HI, 1.5, 1, 0.3);
  },
  stoneSkin() {
    bandRing();
    poly([-10, -12, 10, -12, 11, -2, 0, 5, -11, -2], EL.stone, 1.8, 0.5);
    line([-10, -12, -2, -5, 10, -12], INK, 1.1, 0, 0.3);
    line([-2, -5, 0, 5], INK, 1.1, 0, 0.3);
  },
  kilnBreath() {
    bandRing();
    flame(0, 4, 8, 20, '#e8743a', 1.6);
    flame(0, 4, 4.5, 11, '#ffe2a0', 0);
  },
  chainSpark() {
    bandRing();
    poly([2, -16, -8, -3, -1, -3, -4, 6, 8, -7, 1, -7], EL.spark, 1.6, 0.3);
  },
};

/** A mote of lantern light. */
export function moteIcon(): void {
  dab(0, 0, 14, 14, '#ffd983', 0.25);
  dab(0, 0, 8, 8, '#ffe9b0', 0.95);
  dab(-2, -2, 2.4, 2.4, '#fff6da', 0.9);
  line([-17, 0, -12, 0], '#ffd983', 1.6, 0, 0.2);
  line([12, 0, 17, 0], '#ffd983', 1.6, 0, 0.2);
  line([0, -17, 0, -12], '#ffd983', 1.6, 0, 0.2);
  line([0, 12, 0, 17], '#ffd983', 1.6, 0, 0.2);
}
