/**
 * The Warden's ground mending where the traveller stands (D-064). From where the Warden fell a
 * front of warm light runs outward over two or three seconds: behind it the ground has its
 * colour, and grass and flowers come up as it passes. Each region mends in its own colours
 * (its element over the gold meadow, and its own two flowers), so the High Draught comes back
 * pale and windy and the Cinder Steps come back in poppies.
 *
 * `View.mend` (0..1) drives it; the scene sets `View.freed` once the front has covered the page,
 * and the wash here fades as the mended field under it takes over. Nothing cold is drawn here
 * and nothing is allocated per frame: the flowers are placed once, when the Warden falls.
 */
import { PALETTE, type Stage } from '../../art';
import { EL, mixc } from '../../art/ink';
import type { CombatState } from '../../rules/combat';
import { ELEMENT_OF_REGION, REGIONS, type RegionId } from '../../rules/types';

/** The gold meadow's ground, as the field paints it. */
const MEADOW = '#a7b377';
const GOLD = PALETTE.glow;

export interface MendLook {
  /** The mended ground under the front. */
  ground: string;
  /** Grass tufts. */
  tuft: string;
  /** Two flowers: petals, and how many of every ten flowers are the first kind. */
  petals: readonly [string, string];
  first: number;
  /** A flower's heart. */
  heart: string;
  /** Petal size and how tall the flower stands (world px). */
  size: number;
  tall: number;
}

function look(
  region: RegionId,
  tint: number,
  petals: readonly [string, string],
  first: number,
  size: number,
  tall: number,
  heart: string = GOLD,
): MendLook {
  const el = EL[ELEMENT_OF_REGION[region]];
  return {
    ground: mixc(MEADOW, el, tint),
    tuft: mixc('#55653f', el, tint * 0.8),
    petals,
    first,
    heart,
    size,
    tall,
  };
}

/** How each region comes back. No colour here is near frost: pale ones are cream or lilac. */
export const MEND: Record<RegionId, MendLook> = {
  // Wind: pale sage, small cream windflowers and a few lilac ones, standing tall and thin.
  highDraught: look('highDraught', 0.42, ['#fff6e0', '#cdb8e8'], 8, 6, 20),
  // Leaf: deep green, pink campion and yellow buttercups, thick on the ground.
  greenwake: look('greenwake', 0.5, ['#f09ab4', '#ffe066'], 6, 7, 12),
  // Water: wet teal-green, white lilies with violet iris, low and wide.
  lowFens: look('lowFens', 0.36, ['#fffaf0', '#8f6fd0'], 5, 9, 6),
  // Stone: grey moss, small yellow stonecrop and lilac thrift, close to the ground.
  shalefall: look('shalefall', 0.5, ['#f2d24a', '#c79ad6'], 7, 5, 5),
  // Fire: warm ochre grass, poppies red and orange with dark hearts.
  cinderSteps: look('cinderSteps', 0.3, ['#e2462c', '#f08a2e'], 6, 8, 16, '#3a2a2e'),
  // Spark: bright yellow-green, yellow and white daisies.
  stormfield: look('stormfield', 0.3, ['#ffd23a', '#fffaf0'], 5, 7, 14, '#d98a1e'),
};

/** Every region has its own look (a test reads this). */
export function mendLooksDiffer(): boolean {
  for (let i = 0; i < REGIONS.length; i++) {
    for (let j = i + 1; j < REGIONS.length; j++) {
      const a = MEND[REGIONS[i]!];
      const b = MEND[REGIONS[j]!];
      if (a.ground === b.ground || (a.petals[0] === b.petals[0] && a.petals[1] === b.petals[1]))
        return false;
    }
  }
  return true;
}

/** How far the front has run at `mend` (world px across; the ground is drawn flattened). */
export const MEND_REACH = 1900;
/** The share of the mending in which the front runs out; the rest is the wash fading. */
export const MEND_FRONT = 0.72;
const FLATTEN = 0.62;
const FLOWERS = 54;
/** Flowers come up within this far of where the Warden fell. */
const BLOOM_REACH = 1250;

/** 0..1: how far out the front is. */
export function frontAt(mend: number): number {
  const u = Math.max(0, Math.min(1, mend / MEND_FRONT));
  // Eases out: quick from the Warden, slowing as it covers the page.
  return 1 - (1 - u) * (1 - u);
}

/** A small deterministic hash, 0..1. */
function hash(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class MendDraw {
  private readonly look: MendLook;
  /** x, y, distance from the fall (flattened), kind (0/1) and a size wobble, per flower. */
  private readonly at = new Float32Array(FLOWERS * 5);
  private n = 0;
  private placed = false;

  constructor(region: RegionId | null) {
    this.look = MEND[region ?? 'highDraught'];
  }

  /** Place the flowers round where the Warden fell, off the rocks. Once. */
  place(s: CombatState, fx: number, fy: number): void {
    if (this.placed) return;
    this.placed = true;
    const st = s.stage;
    let n = 0;
    for (let i = 0; i < FLOWERS * 3 && n < FLOWERS; i++) {
      // More of them near the Warden than far away.
      const r = 90 + hash(i, 1) ** 1.4 * BLOOM_REACH;
      const a = hash(i, 2) * Math.PI * 2;
      const x = fx + Math.cos(a) * r;
      const y = fy + Math.sin(a) * r * FLATTEN;
      if (x < 40 || x > st.width - 40 || y < 60 || y > st.height - 40) continue;
      let clear = true;
      for (const o of st.obstacles) {
        if (Math.hypot(o.x - x, (o.y - y) / 0.8) < o.r + 14) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const k = n * 5;
      this.at[k] = x;
      this.at[k + 1] = y;
      this.at[k + 2] = r;
      this.at[k + 3] = Math.floor(hash(i, 3) * 10) < this.look.first ? 0 : 1;
      this.at[k + 4] = 0.8 + hash(i, 4) * 0.5;
      n++;
    }
    this.n = n;
  }

  /**
   * The ground layer of the mending: the wash, the front and the flowers. `mend` 0..1; drawn
   * after the field and the arena, under everything that stands.
   */
  draw(stage: Stage, mend: number, fx: number, fy: number): void {
    if (mend <= 0) return;
    const lk = this.look;
    const g = stage.ground;
    const front = frontAt(mend);
    const R = front * MEND_REACH;
    if (mend < 1) {
      // The mended colour, under the front; it goes as the mended field takes over.
      const fade = mend <= MEND_FRONT ? 1 : 1 - (mend - MEND_FRONT) / (1 - MEND_FRONT);
      g.dab(fx, fy, R, R * FLATTEN, lk.ground, 0.92 * fade, 0.18);
      // The front itself: a band of warm light at its edge, thinning as it runs out.
      const edge = (1 - front) * fade;
      if (edge > 0.01) {
        g.ring(fx, fy, R * 0.9, R * 0.9 * FLATTEN, GOLD, 26, 0, 0, 0, 0.55 * edge);
        g.ring(fx, fy, R * 0.9, R * 0.9 * FLATTEN, PALETTE.cream, 8, 0, 0, 0, 0.8 * edge);
      }
      // Warm light spreads from where the Warden fell.
      stage.light(fx, fy - 40, 320 + 900 * front, 'warm', 0.9 * (1 - mend * 0.7), 0.6);
    }
    const calm = stage.reducedMotion;
    const x0 = stage.viewX - 40;
    const x1 = stage.viewX + stage.viewW + 40;
    const y0 = stage.viewY - 40;
    const y1 = stage.viewY + stage.viewH + 40;
    const at = this.at;
    const time = stage.time;
    for (let i = 0; i < this.n; i++) {
      const k = i * 5;
      const x = at[k]!;
      const y = at[k + 1]!;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      // Up as the front passes: a quick pop, a little over, then settled.
      let u = (R * 0.9 - at[k + 2]!) / 150;
      if (u <= 0) continue;
      if (u > 1) u = 1;
      const pop = calm ? 1 : u < 0.7 ? (u / 0.7) * 1.18 : 1.18 - ((u - 0.7) / 0.3) * 0.18;
      const sz = lk.size * at[k + 4]! * pop;
      const tall = lk.tall * pop;
      const sway = calm ? 0 : Math.sin(time * 1.6 + i * 1.7) * tall * 0.12;
      const hx = x + sway;
      const hy = y - tall;
      // Grass at its foot, a stem when it stands, petals round a heart.
      g.dab(x - 7, y + 1, 9 * pop, 4 * pop, lk.tuft, 0.9);
      g.dab(x + 6, y + 2, 8 * pop, 3.5 * pop, lk.tuft, 0.9);
      if (lk.tall > 8) g.rect((x + hx) / 2, y - tall / 2, 3, tall, lk.tuft, 0.95, 1, 1);
      const petal = lk.petals[at[k + 3]! as 0 | 1];
      g.dab(hx - sz * 0.75, hy, sz * 0.7, sz * 0.55, petal, 1);
      g.dab(hx + sz * 0.75, hy, sz * 0.7, sz * 0.55, petal, 1);
      g.dab(hx, hy - sz * 0.6, sz * 0.6, sz * 0.6, petal, 1);
      g.dab(hx, hy + sz * 0.6, sz * 0.6, sz * 0.5, petal, 1);
      g.dab(hx, hy, sz * 0.38, sz * 0.34, lk.heart, 1);
    }
  }
}
