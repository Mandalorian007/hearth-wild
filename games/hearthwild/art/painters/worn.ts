/**
 * What the traveller wears (craft-r7): the staff, cloak and pack drawn on the traveller at each
 * level, in the traveller's own units (feet at the origin, facing right, y up is negative). The
 * traveller's painter (`hero` in characters.ts) calls these, so a made piece shows everywhere the
 * traveller is drawn: the hearth, the road, the meadow, the story pages and the gear page.
 *
 * Each level reads at a glance on a small screen, by shape and colour and not by detail:
 *   staff  0 plain crook · 1 pale cord at the grip and a tassel · 2 taller, dark, iron-shod, a
 *          bigger lantern with a glow · 3 taller again, a gold shaft, a white-gold lantern, sparks
 *   cloak  0 the coat alone · 1 a rust capelet · 2 a moss-green half cloak with pale tufts ·
 *          3 a long deep-green cloak hemmed in gold
 *   pack   0 the belt pouch · 1 a satchel on the back · 2 a tall pack with a bedroll over the
 *          shoulder
 * Gold is the traveller's own light throughout; nothing here is frost but the lantern of the
 * cold ending.
 *
 * The look the game shows is one small piece of state here (`setTravellerLook`), so every scene
 * draws the same traveller without being told; a painter may still ask for a look of its own
 * (`o.staff`, `o.cloak`, `o.pack`). Level 0 of all three is the drawing as it always was.
 */
import { blob, c, dab, el, INK, line, type PaintOpts, poly, spark4 } from '../ink';

export const GOLD = '#ffd983';
export const WOOD = '#8a6a50';
export const IRON = '#8e8894';
export const CORD = '#d9bf92';
/** Cloak cloth and its shade, by level (0 is the bare peg's grey, never worn). */
export const CLOAK_CLOTH = ['#8a8494', '#a8583e', '#5f7a4e', '#3f6a4c'] as const;
export const CLOAK_SHADE = ['#6e6878', '#84422e', '#48623c', '#2c4f3a'] as const;

/** The highest level of each piece that has a drawing. */
export const MAX_LOOK = { staff: 3, cloak: 3, pack: 2 } as const;

export interface TravellerLook {
  staff: number;
  cloak: number;
  pack: number;
}

const look: TravellerLook = { staff: 0, cloak: 0, pack: 0 };
const clampTo = (v: number, max: number): number => Math.max(0, Math.min(max, Math.floor(v) || 0));

/** What the traveller wears wherever a painter does not say. */
export function travellerLook(): Readonly<TravellerLook> {
  return look;
}

/** Set what the traveller wears. True when it changed (baked pictures are then out of date). */
export function setTravellerLook(staff: number, cloak: number, pack: number): boolean {
  const s = clampTo(staff, MAX_LOOK.staff);
  const k = clampTo(cloak, MAX_LOOK.cloak);
  const p = clampTo(pack, MAX_LOOK.pack);
  if (s === look.staff && k === look.cloak && p === look.pack) return false;
  look.staff = s;
  look.cloak = k;
  look.pack = p;
  return true;
}

/** The level a painter draws: its own (`o`), else the game's look. */
export function wornLevel(o: PaintOpts, piece: keyof TravellerLook): number {
  const own = o[piece];
  return own == null ? look[piece] : clampTo(own, MAX_LOOK[piece]);
}

/* ---------- staff ---------- */

/** How much taller the staff stands at each level. */
const STAFF_RISE = [0, 0, 4, 8] as const;
const STAFF_CORE = [WOOD, WOOD, '#5a4438', '#e0a83e'] as const;
const LANTERN_SIZE = [1, 1, 1.3, 1.6] as const;

/**
 * The lantern staff, from foot to lantern. `b` is the body's bob, `sw` the lantern's sway, `ang`
 * the swing the caller has already turned the page by (the lantern hangs back against it).
 */
export function wornStaff(level: number, b: number, sw: number, ang: number, cold: boolean): void {
  const r = STAFF_RISE[level] ?? 0;
  const out = level >= 3 ? 2 : 0;
  const top = -46 - r + b;
  const shaft = [16, 2, 16, -22, 16.5, top - 1, 20, top - 6, 26 + out, top - 5, 27.5 + out, top];
  line(shaft, INK, level >= 2 ? 3.8 : 3.2, 1, 0.2);
  line(shaft, STAFF_CORE[level] ?? WOOD, level >= 2 ? 1.8 : 1.4, 1, 0.2);
  if (level >= 1) {
    // Bound: pale cord wound thick at the grip, and a tassel under the crook.
    poly([13.6, -15, 18.4, -15.6, 18.4, -24, 13.6, -23.4], CORD, 1.1, 0.2);
    line([14, -18, 18, -18.6], INK, 0.8, 0, 0.1);
    line([14, -21, 18, -21.6], INK, 0.8, 0, 0.1);
    line([16, top + 6, 12.5, top + 10, 11.5, top + 16 + sw * 0.5], INK, 3, 1, 0.2);
    line([16, top + 6, 12.5, top + 10, 11.5, top + 16 + sw * 0.5], CORD, 1.5, 1, 0.2);
  }
  if (level >= 2) {
    // Forge-lit: an iron collar under the crook and an iron foot.
    poly([13.6, top + 12, 19.4, top + 11.5, 19.4, top + 16, 13.6, top + 16.5], IRON, 1.1, 0.2);
    poly([14, 2, 18, 2, 17.6, -4, 14.4, -4], IRON, 1, 0.2);
  }
  if (level >= 3) {
    // Twice tempered: a gold band on the collar, and the light throws sparks.
    poly([13.6, top + 12, 19.4, top + 11.5, 19.4, top + 13, 13.6, top + 13.5], GOLD, 0.6, 0.1);
    spark4(38, top - 6, 3);
    spark4(21, top - 14, 2.2);
  }
  c.save();
  c.translate(27.5 + out, top);
  c.rotate(sw * 0.04 - ang * 0.6);
  if (level >= 2) {
    if (!cold) dab(0, 9, 7 + level * 3, 7 + level * 3, GOLD, 0.1 + level * 0.06);
    const k = LANTERN_SIZE[level] ?? 1;
    c.scale(k, k);
  }
  poly([-3, 1, 3, 1, 4, 3, -4, 3], '#4a3836', 1, 0.2);
  poly(
    [-4, 3, 4, 3, 4.5, 12, -4.5, 12],
    cold ? '#bfeee6' : level >= 3 ? '#fff0bf' : GOLD,
    1.3,
    0.3,
  );
  line([0, 3, 0, 12], INK, 0.9, 0, 0.1);
  poly([-5, 12, 5, 12, 4, 14, -4, 14], level >= 2 ? IRON : '#4a3836', 1, 0.2);
  c.restore();
}

/* ---------- cloak ---------- */

/** The cloak's fall behind the traveller, drawn before the body. Nothing at level 0. */
export function wornCape(level: number, b: number, sw: number): void {
  if (level <= 0) return;
  const cloth = CLOAK_CLOTH[level]!;
  const reach = level === 1 ? 20 : level === 2 ? 24 : 28;
  const hem = level === 1 ? -4 : level === 2 ? -1 : 1.5;
  blob(
    [
      -7,
      -25 + b,
      -14,
      -21 + b,
      -reach + 2,
      hem - 12 + sw * 0.4,
      -reach + sw * 0.6,
      hem - 1 + sw * 0.3,
      -reach + 9,
      hem + 0.5,
      -8,
      hem - 2,
      -5,
      -14 + b,
    ],
    cloth,
    1.6,
    0.4,
  );
  line([-13, -18 + b, -reach + 5, hem - 3], CLOAK_SHADE[level]!, 1.2, 1, 0.3);
  if (level >= 3) {
    // A second weave: the hem in gold.
    line([-reach + sw * 0.6, hem - 1.5, -reach + 9, hem, -8, hem - 2.5], GOLD, 1.7, 1, 0.2);
  }
}

/** The cloak over the shoulders and chest, drawn over the coat. Nothing at level 0. */
export function wornMantle(level: number, b: number): void {
  if (level <= 0) return;
  const cloth = CLOAK_CLOTH[level]!;
  const shade = CLOAK_SHADE[level]!;
  // How far down the coat it falls: a capelet, a half cloak, a long cloak.
  const fall = level === 1 ? -15 : level === 2 ? -10 : -4;
  const wide = level === 1 ? 13 : level === 2 ? 14 : 14.5;
  blob(
    [
      -9.5,
      -26 + b,
      -wide,
      fall - 3 + b * 0.5,
      -7,
      fall + 1 + b * 0.5,
      0,
      fall - 0.5 + b * 0.5,
      7,
      fall + 1 + b * 0.5,
      wide,
      fall - 3 + b * 0.5,
      9.5,
      -26 + b,
      0,
      -28.5 + b,
    ],
    cloth,
    1.7,
    0.4,
  );
  dab(7, (fall - 26) / 2 + b, 3.6, (26 + fall) / 2 - 1, shade, 0.5, 0.12);
  if (level >= 2) {
    // Moss woven in: pale tufts at the shoulders (and down the front on the long cloak).
    blob(el(-10, -21 + b, 3.4, 2.5, 6), '#a9c46e', 1, 0.3);
    blob(el(10.5, -20 + b, 3.4, 2.5, 6), '#a9c46e', 1, 0.3);
    if (level >= 3) blob(el(-6, -12 + b * 0.5, 3, 2.2, 6), '#a9c46e', 1, 0.3);
  }
  if (level >= 3) {
    line(
      [
        -wide,
        fall - 3.5 + b * 0.5,
        -7,
        fall + 0.5 + b * 0.5,
        0,
        fall - 1 + b * 0.5,
        7,
        fall + 0.5 + b * 0.5,
        wide,
        fall - 3.5 + b * 0.5,
      ],
      GOLD,
      1.8,
      1,
      0.2,
    );
  }
  // The clasp is the traveller's own gold.
  blob(el(0, -24 + b, 2.2, 2.2, 6), GOLD, 1, 0.1);
}

/* ---------- pack ---------- */

/** The pack on the traveller's back, drawn before the body. Level 0 is the belt pouch alone. */
export function wornPack(level: number, b: number): void {
  if (level <= 0) return;
  if (level === 1) {
    // Roomy pack: a satchel behind the shoulder.
    blob([-10, -25 + b, -20, -24 + b, -24, -15 + b, -21, -7 + b, -10, -8 + b], '#8a5a3c', 1.6, 0.4);
    blob([-11, -25 + b, -20, -24 + b, -22.5, -18 + b, -11, -17 + b], '#a8704a', 1.2, 0.3);
    blob(el(-18, -14 + b, 1.8, 1.8, 6), GOLD, 0.9, 0.1);
    return;
  }
  // Deep pack: tall, buckled twice, a bedroll riding over the shoulder.
  blob([-9, -30 + b, -21, -30 + b, -26, -17 + b, -23, -3 + b, -9, -5 + b], '#8a5a3c', 1.8, 0.4);
  blob([-10, -30 + b, -21, -30 + b, -24.5, -22 + b, -10, -21 + b], '#a8704a', 1.3, 0.3);
  poly([-23, -6 + b, -23.5, -14 + b, -16, -14 + b, -16, -6 + b], '#7a4c32', 1.1, 0.3);
  blob(el(-17, -18 + b, 1.8, 1.8, 6), GOLD, 0.9, 0.1);
  blob(el(-19.5, -10 + b, 1.6, 1.6, 6), GOLD, 0.9, 0.1);
  blob(el(-15.5, -34.5 + b, 9, 4, 8), '#cdb98f', 1.5, 0.3);
  line([-19.5, -38 + b, -19.5, -31 + b], '#7a4c32', 1.6, 0, 0.2);
  line([-11.5, -38 + b, -11.5, -31 + b], '#7a4c32', 1.6, 0, 0.2);
}
