/**
 * Gear pictures (craft-r7): the workbench that stands by the store, and each piece of gear drawn
 * large at each level, for the moment a piece is handed over and for the gear panel. All drawn
 * with the ink helpers, in the same units as the traveller (feet at the origin, y up is negative).
 *
 * A piece's level shows in the drawing: cord, iron and gold on the staff; cloth, moss and trim
 * on the cloak; a pouch, a satchel and a tall pack. Gold is the traveller's own light throughout.
 */
import type { GearId } from '../../rules/types';
import {
  blob,
  boilSeed,
  type Ctx2D,
  c,
  dab,
  el,
  getSeed,
  INK,
  line,
  type PaintOpts,
  poly,
  setCtx,
  setSeed,
  spark4,
} from '../ink';
import { hero } from './characters';
import { CLOAK_CLOTH, CLOAK_SHADE, CORD, GOLD, IRON, WOOD, wornStaff } from './worn';

const WOOD_LIGHT = '#a57d58';
const WOOD_DARK = '#7e5c40';

/* ---------- the pieces ---------- */

/**
 * The lantern staff, in the traveller's own coordinates (foot of the staff at (16, 2), crook at
 * the top right): the very drawing the traveller carries (`wornStaff`), so the piece that is
 * handed over is the piece that is seen in the hand.
 */
export function staffPiece(level: number): void {
  wornStaff(level, 0, 0, 0, false);
}

/** A cloak on its own, hung open: centred on x 0, hem at y 0, collar at y -50. */
export function cloakPiece(level: number): void {
  if (level <= 0) {
    // No cloak yet: a bare peg, and where one would hang.
    line([0, -52, 0, -44], INK, 3, 0, 0.2);
    line([0, -52, 0, -44], WOOD, 1.4, 0, 0.2);
    c.save();
    c.setLineDash([4, 4]);
    blob([-9, -46, -20, -22, -24, 0, 0, 3, 24, 0, 20, -22, 9, -46, 0, -48], null, 1.4, 0.3, IRON);
    c.setLineDash([]);
    c.restore();
    return;
  }
  const cloth = CLOAK_CLOTH[level]!;
  const shade = CLOAK_SHADE[level]!;
  blob(
    [-9, -46, -20, -24, -25, -2, -12, 2, 0, 0, 12, 2, 25, -2, 20, -24, 9, -46, 0, -49],
    cloth,
    1.8,
    0.6,
  );
  // The fall of the cloth.
  dab(11, -20, 6, 20, shade, 0.5, -0.12);
  line([-10, -36, -13, -6], shade, 1.2, 1, 0.4);
  line([3, -40, 2, -4], shade, 1.2, 1, 0.4);
  // Hood and collar.
  blob([-10, -45, -6, -55, 0, -58, 6, -55, 10, -45, 0, -42], shade, 1.5, 0.4);
  if (level >= 2) {
    // Moss woven in: tufts along the shoulders and the hem.
    const tufts = [-17, -22, -21, -8, 18, -22, 22, -8, -8, -1, 9, -1, -13, -34, 14, -34];
    const n = level >= 3 ? tufts.length : 8;
    for (let i = 0; i < n; i += 2) {
      blob(el(tufts[i]!, tufts[i + 1]!, 3.6, 2.6, 6), '#8fae5c', 1, 0.3);
    }
  }
  if (level >= 3) {
    // A second weave: a gold hem.
    line([-24, -3, -12, 1, 0, -1, 12, 1, 24, -3], GOLD, 1.6, 1, 0.2);
  }
  // The clasp is the traveller's own gold.
  blob(el(0, -43, 3, 3, 6), GOLD, 1.1, 0.2);
}

/** A pack on its own: centred on x 0, sat on y 0. */
export function packPiece(level: number): void {
  if (level <= 0) {
    // Small pack: a belt pouch.
    line([-12, -24, 0, -30, 12, -24], INK, 2.4, 1, 0.2);
    line([-12, -24, 0, -30, 12, -24], '#c9a25a', 1.2, 1, 0.2);
    blob([-12, -2, -14, -16, -9, -25, 9, -25, 14, -16, 12, -2, 0, 1], '#8a5a3c', 1.7, 0.5);
    blob([-11, -24, 0, -27, 11, -24, 9, -15, 0, -11, -9, -15], '#a8704a', 1.3, 0.3);
    blob(el(0, -13, 2, 2, 6), GOLD, 1, 0.1);
    return;
  }
  if (level === 1) {
    // Roomy pack: a satchel with a strap and two pockets.
    line([-17, -30, -4, -44, 12, -44, 18, -30], INK, 2.6, 1, 0.2);
    line([-17, -30, -4, -44, 12, -44, 18, -30], '#c9a25a', 1.3, 1, 0.2);
    blob([-19, -2, -21, -24, -16, -33, 16, -33, 21, -24, 19, -2, 0, 1], '#8a5a3c', 1.8, 0.5);
    blob([-18, -32, 0, -35, 18, -32, 16, -18, 0, -13, -16, -18], '#a8704a', 1.4, 0.3);
    poly([-14, -4, -14, -12, -3, -12, -3, -4], '#7a4c32', 1.1, 0.3);
    poly([3, -4, 3, -12, 14, -12, 14, -4], '#7a4c32', 1.1, 0.3);
    blob(el(0, -16, 2.2, 2.2, 6), GOLD, 1, 0.1);
    return;
  }
  // Deep pack: tall, buckled twice, a bedroll on top.
  blob(el(0, -50, 17, 5.5, 9), '#cdb98f', 1.5, 0.4);
  line([-9, -54, -9, -46], '#7a4c32', 1.6, 0, 0.2);
  line([9, -54, 9, -46], '#7a4c32', 1.6, 0, 0.2);
  blob([-20, -2, -22, -30, -17, -45, 17, -45, 22, -30, 20, -2, 0, 1], '#8a5a3c', 1.9, 0.5);
  blob([-19, -44, 0, -47, 19, -44, 17, -28, 0, -23, -17, -28], '#a8704a', 1.4, 0.3);
  dab(13, -16, 4, 12, '#6e4630', 0.5, -0.1);
  poly([-15, -4, -15, -16, -3, -16, -3, -4], '#7a4c32', 1.1, 0.3);
  poly([3, -4, 3, -16, 15, -16, 15, -4], '#7a4c32', 1.1, 0.3);
  line([-9, -44, -9, -26], '#c9a25a', 1.8, 0, 0.2);
  line([9, -44, 9, -26], '#c9a25a', 1.8, 0, 0.2);
  blob(el(-9, -27, 2.2, 2.2, 6), GOLD, 1, 0.1);
  blob(el(9, -27, 2.2, 2.2, 6), GOLD, 1, 0.1);
}

/** One piece of gear at a level, with the origin where it stands. */
export function gearPiece(gear: GearId, level: number): void {
  if (gear === 'staff') {
    // The staff's own coordinates lean right of the traveller: bring it to the middle.
    c.save();
    c.translate(-20, 0);
    staffPiece(level);
    c.restore();
  } else if (gear === 'cloak') cloakPiece(level);
  else packPiece(level);
}

/* ---------- the workbench ---------- */

const GEAR_OF_KIND: readonly (GearId | null)[] = [null, 'staff', 'cloak', 'pack'];

/**
 * The store's workbench: a plain table with a mallet and a coil of cord. `o.kind` 1..3 lays the
 * piece being made on it (staff, cloak, pack), drawn small, with a warm light on the work.
 */
export function workbench(_t: number, o: PaintOpts): void {
  dab(2, 2, 30, 6, INK, 0.3);
  poly([-22, 0, -21, -20, -17, -20, -16, 0], WOOD_DARK, 1.4, 0.4);
  poly([16, 0, 17, -20, 21, -20, 22, 0], WOOD_DARK, 1.4, 0.4);
  line([-19, -8, 19, -8], WOOD_DARK, 2.2, 0, 0.4);
  poly([-27, -20, -25, -27, 25, -27, 27, -20], WOOD_LIGHT, 1.8, 0.6);
  line([-22, -23.5, 0, -24, 22, -23.5], WOOD_DARK, 1, 0, 0.4);
  const making = GEAR_OF_KIND[o.kind ?? 0] ?? null;
  if (!making) {
    // Idle: a mallet and a coil of cord.
    line([-16, -29, -6, -34], INK, 3, 0, 0.3);
    line([-16, -29, -6, -34], WOOD, 1.4, 0, 0.3);
    poly([-9, -39, -2, -35, -4, -31, -11, -35], IRON, 1.3, 0.3);
    blob(el(11, -30, 6, 3, 8), CORD, 1.2, 0.3);
    blob(el(11, -30, 2.4, 1.1, 6), WOOD_LIGHT, 0.9, 0.2);
    return;
  }
  dab(0, -30, 22, 9, GOLD, 0.22);
  if (making === 'staff') {
    line([-22, -29, 0, -30.5, 20, -30], INK, 3.2, 0, 0.2);
    line([-22, -29, 0, -30.5, 20, -30], WOOD, 1.4, 0, 0.2);
    for (let i = 0; i < 3; i++)
      line([-4 + i * 2.6, -32.4, -3.4 + i * 2.6, -28.4], CORD, 1.5, 0, 0.1);
    blob(el(15, -34, 3.4, 2.2, 6), CORD, 1.1, 0.2);
  } else if (making === 'cloak') {
    blob([-20, -28, -14, -36, 4, -38, 18, -33, 21, -27, 0, -26], '#a8583e', 1.5, 0.5);
    line([-10, -34, 8, -30], '#84422e', 1.1, 1, 0.3);
    blob(el(12, -30, 2, 2, 6), GOLD, 0.9, 0.1);
  } else {
    blob([-13, -27, -15, -37, -8, -43, 8, -43, 15, -37, 13, -27], '#8a5a3c', 1.6, 0.5);
    blob([-12, -42, 0, -44, 12, -42, 10, -35, 0, -32, -10, -35], '#a8704a', 1.2, 0.3);
    blob(el(0, -34, 1.8, 1.8, 6), GOLD, 0.9, 0.1);
  }
  spark4(-18, -40, 2.2);
  spark4(21, -42, 1.6);
}

/** Pose kind for the workbench sprite: 0 idle, 1 staff, 2 cloak, 3 pack. */
export const WORKBENCH_POSE: Record<GearId, string> = {
  staff: 'staff',
  cloak: 'cloak',
  pack: 'pack',
};

/* ---------- pictures for the page (the moment, the gear panel) ---------- */

/** Draw with the ink helpers into a page canvas, and put the ink state back afterwards. */
function onPage(g: Ctx2D, size: number, units: number, footY: number, paint: () => void): void {
  const before = c as Ctx2D | null;
  const seed = getSeed();
  setCtx(g);
  setSeed(boilSeed(0));
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.translate(size / 2, size * footY);
  g.scale(size / units, size / units);
  try {
    paint();
  } finally {
    g.restore();
    if (before) setCtx(before);
    setSeed(seed);
  }
}

/** One piece, large, in a square of `size` px (the moment's picture; a panel row's picture). */
export function paintGear(g: Ctx2D, size: number, gear: GearId, level: number): void {
  // The staff is tall and thin; the others sit lower and wider.
  const units = gear === 'staff' ? 76 : 70;
  onPage(g, size, units, gear === 'staff' ? 0.88 : 0.86, () => gearPiece(gear, level));
}

/** What the traveller is wearing: every piece on them at once. */
export function paintWearing(
  g: Ctx2D,
  size: number,
  staff: number,
  cloak: number,
  pack: number,
): void {
  onPage(g, size, 84, 0.9, () => hero(1, { blink: 0, staff, cloak, pack }));
}

/* ---------- the reveal: a made piece is handed over and put on ---------- */

/** The beats of the reveal, in order. `worn` is where it rests. */
export type RevealPhase = 'arrive' | 'burst' | 'wear' | 'worn';
/** When each beat ends, seconds. */
const ARRIVE_END = 0.5;
const BURST_END = 0.85;
const WEAR_END = 1.35;
/** The whole reveal, seconds: after this the picture is still. */
export const REVEAL_SECONDS = 1.8;

/** Where a piece sits on the traveller, and how small, as it is put on: x, y, scale. */
const WORN_AT: Record<GearId, readonly [number, number, number]> = {
  staff: [20, 0, 1],
  cloak: [0, -3, 0.52],
  pack: [-16, -6, 0.42],
};
/** Sparks thrown by the burst: angle (radians) and reach (0..1), fixed so nothing is random. */
const BURST_SPARKS: readonly (readonly [number, number])[] = [
  [-2.9, 1],
  [-2.3, 0.7],
  [-1.7, 0.95],
  [-1.1, 0.75],
  [-0.4, 1],
  [0.3, 0.7],
  [2.6, 0.8],
  [3.4, 0.65],
];
/** Scratch look for the reveal's traveller: reused, never allocated per frame. */
const REVEAL_OPTS: PaintOpts = { blink: 0, staff: 0, cloak: 0, pack: 0 };
const easeOut = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - u);
const span = (t: number, a: number, b: number): number =>
  Math.max(0, Math.min(1, (t - a) / (b - a)));

/** A round of warm gold light, soft at the edge (flat rings, no gradient object). */
function glow(x: number, y: number, r: number, alpha: number): void {
  if (alpha <= 0.004 || r <= 0) return;
  dab(x, y, r, r, GOLD, alpha * 0.45);
  dab(x, y, r * 0.7, r * 0.7, GOLD, alpha * 0.5);
  dab(x, y, r * 0.4, r * 0.4, '#fff0bf', alpha * 0.6);
}

function revealTraveller(
  gear: GearId,
  level: number,
  look: Readonly<Record<GearId, number>>,
  alpha: number,
  hop: number,
): void {
  const o = REVEAL_OPTS;
  o.staff = gear === 'staff' ? level : look.staff;
  o.cloak = gear === 'cloak' ? level : look.cloak;
  o.pack = gear === 'pack' ? level : look.pack;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(0, -hop);
  hero(1, o);
  c.restore();
}

/**
 * One frame of the reveal at `t` seconds, into a square of `size` px: the made piece rises and
 * turns upright, a burst of warm gold, the traveller steps in wearing what they had and the
 * piece goes onto them, then they stand (a small hop) wearing it. `look` is what else they
 * wear. Past `REVEAL_SECONDS` (or with `t` infinite, for less motion) it is the resting picture.
 * Returns the beat drawn.
 */
export function paintReveal(
  g: Ctx2D,
  size: number,
  gear: GearId,
  from: number,
  to: number,
  look: Readonly<Record<GearId, number>>,
  t: number,
): RevealPhase {
  const phase: RevealPhase =
    t < ARRIVE_END ? 'arrive' : t < BURST_END ? 'burst' : t < WEAR_END ? 'wear' : 'worn';
  onPage(g, size, 88, 0.9, () => {
    // The ink boils on three seeds, as everywhere in the book.
    if (Number.isFinite(t)) setSeed(boilSeed(Math.floor(t / 0.16)));
    const pieceY = gear === 'staff' ? 0 : -8;
    if (phase === 'arrive') {
      const u = easeOut(span(t, 0, ARRIVE_END));
      glow(0, -30, 26 * u, 0.5 * u);
      c.save();
      c.globalAlpha *= Math.min(1, u * 2.5);
      c.translate(0, pieceY + (1 - u) * 30 - 26);
      c.rotate((1 - u) * -1.1);
      c.scale(0.45 + 0.55 * u, 0.45 + 0.55 * u);
      c.translate(0, 26);
      gearPiece(gear, to);
      c.restore();
      return;
    }
    if (phase === 'burst') {
      const u = span(t, ARRIVE_END, BURST_END);
      const e = easeOut(u);
      glow(0, -30, 26 + 26 * e, 0.9 * (1 - u * 0.6));
      for (let i = 0; i < BURST_SPARKS.length; i++) {
        const sp = BURST_SPARKS[i]!;
        const d = (14 + 30 * e) * sp[1];
        c.save();
        c.globalAlpha *= 1 - u * u;
        spark4(Math.cos(sp[0]) * d, -30 + Math.sin(sp[0]) * d, 3.4 - u * 1.4);
        c.restore();
      }
      const k = 1 + 0.1 * Math.sin(u * Math.PI);
      c.save();
      c.translate(0, pieceY - 26);
      c.scale(k, k);
      c.translate(0, 26);
      gearPiece(gear, to);
      c.restore();
      return;
    }
    if (phase === 'wear') {
      const u = span(t, BURST_END, WEAR_END);
      const e = u * u * (3 - 2 * u);
      glow(0, -28, 44, 0.35 * (1 - u));
      // The traveller as they were, stepping in from the side as the piece comes to them.
      c.save();
      c.translate((1 - easeOut(u)) * -14, 0);
      revealTraveller(gear, from, look, Math.min(1, u * 2.2), 0);
      c.restore();
      const at = WORN_AT[gear];
      const k = 1 + (at[2] - 1) * e;
      c.save();
      c.globalAlpha *= 1 - span(u, 0.8, 1);
      c.translate(at[0] * e, pieceY * (1 - e) + at[1] * e);
      c.translate(0, -26 * (1 - e));
      c.scale(k, k);
      c.translate(0, 26 * (1 - e));
      gearPiece(gear, to);
      c.restore();
      return;
    }
    // Worn: a flash where it went on, a small hop, then still in a soft warm light.
    const u = Number.isFinite(t) ? span(t, WEAR_END, REVEAL_SECONDS) : 1;
    glow(0, -28, 30 + 16 * u, 0.3 + 0.55 * (1 - u));
    revealTraveller(gear, to, look, 1, Math.sin(Math.min(1, u * 1.6) * Math.PI) * 7);
    if (u < 1) {
      c.save();
      c.globalAlpha *= 1 - u;
      spark4(-24 - 8 * u, -44 - 10 * u, 3);
      spark4(27 + 8 * u, -20 - 12 * u, 2.6);
      spark4(-18 - 6 * u, -10 + 2 * u, 2.2);
      c.restore();
    }
  });
  return phase;
}
