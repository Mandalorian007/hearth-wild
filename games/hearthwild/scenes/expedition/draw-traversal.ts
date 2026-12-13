/**
 * Draws the shape of the road (docs/design/traversal.md): the edge of the ground by its kind,
 * the paler main way, signposts at forks, waystones and the gates they open, murk, and ground
 * on a beat. Every mark is where the rule is: a wall is drawn where nothing walks, a lit
 * stone's ring is where the murk does nothing, a lane is as wide as the wind in it.
 *
 * Pulse skins draw themselves through `PULSE_DRAW` (one entry a skin): wind and the wave are
 * here; stone, vent and kiln are in `draw-stone-fire.ts`, the bolt in `draw-storm.ts`.
 *
 * Warm is yours, frost is harm: wind and water are pale and never frost, because neither takes
 * flame. No allocation per frame: edges and ways are worked out once, when the stage starts.
 */
import { PALETTE, type SpriteOpts, type Stage, spriteOpts } from '../../art';
import type { PulseDef, PulseKind, WallDef } from '../../content/regions';
import type { CombatState, PulseState } from '../../rules/combat';
import { STONE_HOLD, stoneInReach, TRAVERSAL } from '../../rules/combat/traversal';
import { inWall } from '../../rules/combat/walls';
import { GATHER_RING, holdRing } from '../hold-ring';
import { drawStoneFire, STONE_FIRE_DRAW, stoneFireProp } from './draw-stone-fire';
import { drawStorm, STORM_DRAW } from './draw-storm';

const GOLD = PALETTE.glow;
const INK = PALETTE.ink;
const CREAM = PALETTE.cream;
const FROST = PALETTE.frost;
/** Moving air and moving water: pale, warm-grey, never frost. */
export const PALE_WIND = '#efe9da';
export const PALE_WATER = '#9fb4c2';
const BUD = '#e9c9c0';
const WOOD = '#7a5d44';
const WOOD_DARK = '#4f3d30';
const CLOTH = '#d9d2c4';
const MURK = '#10141f';
/** How far past the stage's bounds the page can show. */
const BEYOND = 700;
const MIST = '#7d8798';

/** What is beyond the edge, while the blight holds and once the colour is back. */
const FILL: Record<string, readonly [string, string]> = {
  drop: ['#2a3656', '#5f7ea6'],
  hedge: ['#1c2620', '#3c5a36'],
  water: ['#222d3a', '#3f6f86'],
  scree: ['#26222b', '#5a5560'],
  terrace: ['#2a1f22', '#5a4038'],
  other: ['#231c29', '#4a4450'],
};
/** The lip between the ground and what is beyond it. */
const LIP: Record<string, readonly [string, string]> = {
  drop: ['#6b6672', '#a59c90'],
  hedge: ['#2c3d2e', '#5f7a4e'],
  water: ['#5d7080', '#a9c4cf'],
  scree: ['#57525e', '#8d857c'],
  terrace: ['#5e4a48', '#a07c66'],
  other: ['#4a4658', '#6b6672'],
};
const LEAF: readonly [string, string] = ['#35493a', '#7f9a60'];
/** A hall door of the Ringworks: iron leaves, banded, that slide apart into the wall. */
export const DOOR: readonly [string, string] = ['#3d3744', '#655d68'];
const DOOR_BAND = '#1d1a22';
/** The kiln's banking plate: iron set in the floor. */
export const PLATE = '#4d4652';
/** Seconds a thing takes to settle once it has gone quiet for good. */
const SETTLE = 0.9;

type Side = 0 | 1 | 2 | 3; // top, bottom, left, right of the wall
interface Edge {
  /** Middle of the stretch, on the wall's own line. */
  x: number;
  y: number;
  len: number;
  side: Side;
}
interface Leg {
  x: number;
  y: number;
  len: number;
  rot: number;
}

/** How one pulse skin is drawn: `ground` under the sprites (lit), `air` over the light. */
export type PulseDraw = (
  stage: Stage,
  def: PulseDef,
  st: PulseState,
  time: number,
  calm: boolean,
) => void;
const none: PulseDraw = () => {};

/** Every skin of ground-on-a-beat and how it is drawn (the rules are in `PULSE_KINDS`). */
export const PULSE_DRAW: Record<PulseKind, PulseDraw> = {
  wind: drawWind,
  wave: drawWave,
  stone: STONE_FIRE_DRAW.stone ?? none,
  vent: STONE_FIRE_DRAW.vent ?? none,
  kiln: STONE_FIRE_DRAW.kiln ?? none,
  bolt: STORM_DRAW.bolt ?? none,
};

const fract = (v: number): number => v - Math.floor(v);

/**
 * Skins that still stand on the ground once they are quiet for good: their own draw shows them
 * at rest (`st.stopped`), with no frost. Rods are drawn earthed by `drawStorm`; wind and water
 * leave nothing behind.
 */
export const QUIET_DRAWN: Record<PulseKind, boolean> = {
  wind: false,
  wave: false,
  stone: true,
  vent: true,
  kiln: true,
  bolt: false,
};

/**
 * A harm going quiet for good, `u` 0..1: its last breath lifts off as pale smoke and a warm ring
 * closes on it. Cream and gold only: the frost is gone, and this is what says so.
 */
function settle(stage: Stage, def: PulseDef, u: number): void {
  const sh = def.shape;
  const band = sh.kind === 'band';
  const cx = band ? sh.x + (sh.dx * sh.len) / 2 : sh.x;
  const cy = band ? sh.y + (sh.dy * sh.len) / 2 : sh.y;
  const r = Math.min(170, band ? sh.len / 2 : sh.r) * (1 - 0.45 * u);
  stage.fx.ring(cx, cy, r, r * 0.6, GOLD, 5 * (1 - u) + 1, 0.7 * (1 - u));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    stage.fx.dab(
      cx + Math.cos(a) * r * 0.45,
      cy + Math.sin(a) * r * 0.25 - 30 - u * 70,
      34 + 30 * u,
      24 + 20 * u,
      CREAM,
      0.28 * (1 - u),
      1,
    );
  }
}

export class TraversalDraw {
  private readonly edges: Edge[] = [];
  private readonly legs: Leg[] = [];
  private readonly so: SpriteOpts & { sortY: number; scale: number; pose: string; grey: number };
  private readonly fill: readonly [string, string];
  private readonly lip: readonly [string, string];
  private readonly kind: string;
  /** 0 in the open … 1 in the biting dark: the lantern draws in as it goes up. */
  private dark = 0;
  private last = 0;
  /** When each pulse was first seen quiet for good (stage draw time; -1 while it still beats). */
  private readonly quietAt: Float32Array;
  /** The Ringworks halls: doors, not hedges. */
  private readonly works: boolean;
  /** For each stone, the pulse it stops (-1: none). */
  private readonly stops: Int16Array;
  /** Any of this on the stage at all? (A plain field skips the lot.) */
  readonly shaped: boolean;

  constructor(private readonly s: CombatState) {
    const def = s.stage;
    this.so = spriteOpts() as TraversalDraw['so'];
    const kind = def.edge && def.edge in FILL ? def.edge : 'other';
    this.kind = kind;
    this.fill = FILL[kind]!;
    this.lip = LIP[kind]!;
    this.works = def.edge === 'works';
    this.quietAt = new Float32Array(def.pulses?.length ?? 0).fill(-1);
    const stones = def.stones ?? [];
    this.stops = new Int16Array(stones.length).fill(-1);
    for (let i = 0; i < stones.length; i++) {
      const id = stones[i]!.pulse;
      if (id) this.stops[i] = (def.pulses ?? []).findIndex((p) => p.id === id);
    }
    this.shaped = Boolean(
      def.walls?.length ||
        def.route?.length ||
        def.stones?.length ||
        def.pulses?.length ||
        def.murk?.length ||
        def.props?.length ||
        def.forks?.length,
    );
    for (const w of def.walls ?? []) this.edgesOf(w);
    let x = def.start.x;
    let y = def.start.y;
    for (const p of def.route ?? []) {
      const len = Math.hypot(p.x - x, p.y - y);
      if (len > 1) {
        this.legs.push({
          x: (x + p.x) / 2,
          y: (y + p.y) / 2,
          len,
          rot: Math.atan2(p.y - y, p.x - x),
        });
      }
      x = p.x;
      y = p.y;
    }
  }

  /** The stretches of a wall's four sides that face open ground. */
  private edgesOf(w: WallDef): void {
    const s = this.s;
    const W = s.stage.width;
    const H = s.stage.height;
    const STEP = 20;
    for (let side = 0 as Side; side < 4; side = (side + 1) as Side) {
      const along = side < 2 ? w.w : w.h;
      let from = -1;
      for (let d = 0; d <= along + STEP; d += STEP) {
        const m = Math.min(along, d + STEP / 2);
        const px = side < 2 ? w.x + m : side === 2 ? w.x - 14 : w.x + w.w + 14;
        const py = side >= 2 ? w.y + m : side === 0 ? w.y - 14 : w.y + w.h + 14;
        const open =
          d < along && px > 0 && py > 0 && px < W && py < H && !inWall(s, px, py, 0, false);
        if (open && from < 0) from = d;
        if (!open && from >= 0) {
          const to = Math.min(along, d);
          const mid = (from + to) / 2;
          this.edges.push({
            x: side < 2 ? w.x + mid : side === 2 ? w.x : w.x + w.w,
            y: side >= 2 ? w.y + mid : side === 0 ? w.y : w.y + w.h,
            len: to - from,
            side,
          });
          from = -1;
        }
      }
    }
  }

  /** The lantern's drawn reach: it draws in to 150 px in the biting dark. */
  lantern(open: number): number {
    return open + (TRAVERSAL.murk.lantern - open) * this.dark;
  }

  /** Everything, in one call, right after the field is laid. */
  draw(stage: Stage, freed: boolean): void {
    if (!this.shaped) return;
    const s = this.s;
    const def = s.stage;
    const time = stage.time;
    const calm = stage.reducedMotion;
    const dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const want = s.inMurk && s.status !== 'fell' ? 1 : 0;
    this.dark += Math.max(-dt * 2.5, Math.min(dt * 2.5, want - this.dark));
    const k = freed ? 1 : 0;
    const g = stage.ground;
    const vx0 = stage.viewX - 80;
    const vy0 = stage.viewY - 80;
    const vx1 = stage.viewX + stage.viewW + 80;
    const vy1 = stage.viewY + stage.viewH + 80;

    // ---- the main way: paler ground, start to exit ----
    for (const l of this.legs) {
      const r = l.len / 2 + 80;
      if (l.x + r < vx0 || l.x - r > vx1 || l.y + r < vy0 || l.y - r > vy1) continue;
      g.rect(l.x, l.y, l.len + 110, 110, CREAM, freed ? 0.1 : 0.07, 44, 55, l.rot);
    }

    // ---- boards over the wet ----
    for (const b of def.boards ?? []) {
      if (b.x + b.w < vx0 || b.x > vx1 || b.y + b.h < vy0 || b.y > vy1) continue;
      g.rect(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, WOOD, 0.92, 2, 6);
      const wide = b.w >= b.h;
      const n = Math.floor((wide ? b.w : b.h) / 46);
      for (let i = 1; i < n; i++) {
        if (wide) g.rect(b.x + i * 46, b.y + b.h / 2, 4, b.h - 6, WOOD_DARK, 0.6);
        else g.rect(b.x + b.w / 2, b.y + i * 46, b.w - 6, 4, WOOD_DARK, 0.6);
      }
    }

    // ---- what is beyond the edge ----
    const fill = this.fill[k];
    const walls = s.walls;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i]!;
      if (w.gate >= 0) continue;
      if (w.x + w.w < vx0 || w.x > vx1 || w.y + w.h < vy0 || w.y > vy1) continue;
      g.rect(w.x + w.w / 2, w.y + w.h / 2, w.w + 2, w.h + 2, fill, 1, 1);
      // Air below a ledge and deep water move; rock, brick and a hall's wall do not.
      if (!calm && (this.kind === 'drop' || this.kind === 'water')) this.drift(stage, w, i, time);
    }
    // Past the stage's own bounds it is the same: no field goes on beyond a cliff or a hedge.
    if (def.edge) {
      const W = def.width;
      const H = def.height;
      if (vx0 < 0) g.rect(-BEYOND / 2, H / 2, BEYOND, H + BEYOND * 2, fill, 1, 1);
      if (vx1 > W) g.rect(W + BEYOND / 2, H / 2, BEYOND, H + BEYOND * 2, fill, 1, 1);
      if (vy0 < 0) g.rect(W / 2, -BEYOND / 2, W, BEYOND, fill, 1, 1);
      if (vy1 > H) g.rect(W / 2, H + BEYOND / 2, W, BEYOND, fill, 1, 1);
    }
    const lip = this.lip[k];
    for (const e of this.edges) {
      const hx = e.side < 2 ? e.len / 2 : 0;
      const hy = e.side < 2 ? 0 : e.len / 2;
      if (e.x + hx < vx0 || e.x - hx > vx1 || e.y + hy < vy0 || e.y - hy > vy1) continue;
      this.edge(stage, e, lip, k);
    }

    // ---- ground on a beat ----
    const pulses = def.pulses;
    if (pulses) {
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i]!;
        const st = s.pulses[i]!;
        const sh = p.shape;
        const reach = sh.kind === 'band' ? sh.len + sh.half : sh.r;
        const seen = !(
          sh.x + reach < vx0 ||
          sh.x - reach > vx1 ||
          sh.y + reach < vy0 ||
          sh.y - reach > vy1
        );
        if (st.stopped) {
          // Quiet for good (banked, earthed, or the glade freed): the thing stays where it
          // stands with no frost on it, and for a moment it is seen to settle.
          if (this.quietAt[i]! < 0) this.quietAt[i] = time;
          if (!seen || !QUIET_DRAWN[p.kind]) continue;
          PULSE_DRAW[p.kind](stage, p, st, time, calm);
          const age = time - this.quietAt[i]!;
          if (!calm && age < SETTLE) settle(stage, p, age / SETTLE);
          continue;
        }
        if (seen) PULSE_DRAW[p.kind](stage, p, st, time, calm);
      }
    }

    // ---- murk: the ground goes dark, and mist drifts in it ----
    for (const m of def.murk ?? []) {
      if (m.x + m.w < vx0 || m.x > vx1 || m.y + m.h < vy0 || m.y > vy1) continue;
      g.rect(m.x + m.w / 2, m.y + m.h / 2, m.w + 240, m.h + 240, MURK, freed ? 0.2 : 0.55, 200);
      if (freed) continue;
      for (let i = 0; i < 7; i++) {
        const u = fract(i * 0.381 + (calm ? 0 : time * 0.012 * (1 + (i % 3) * 0.4)));
        const x = stage.viewX - 300 + u * (stage.viewW + 600);
        const y = stage.viewY + fract(i * 0.617 + 0.13) * stage.viewH;
        if (x < m.x || x > m.x + m.w || y < m.y || y > m.y + m.h) continue;
        stage.fx.dab(x, y, 330, 70, MIST, 0.07, 1);
      }
    }

    // ---- signposts, scenery, gates, stones ----
    for (const f of def.forks ?? []) {
      if (f.x < vx0 - 200 || f.x > vx1 + 200 || f.y < vy0 - 200 || f.y > vy1 + 200) continue;
      this.fork(stage, f);
    }
    for (const p of def.props ?? []) {
      if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1 + 120) continue;
      this.prop(stage, p.kind, p.x, p.y, time, calm);
    }
    for (let i = 0; i < s.gates.length; i++) this.gate(stage, i, k, time, calm);
    for (let i = 0; i < s.stones.length; i++) this.stone(stage, i, time);
    drawStorm(stage, s, time, calm);
    drawStoneFire(stage, s, time, calm);
  }

  /** Slow marks in the air below a ledge, or on deep water: it is not ground. */
  private drift(stage: Stage, w: WallDef, i: number, time: number): void {
    const n = Math.min(4, Math.floor((w.w * w.h) / 90000));
    const water = this.kind === 'water';
    for (let j = 0; j < n; j++) {
      const u = fract(j * 0.37 + i * 0.61 + time * (water ? 0.02 : 0.035));
      const v = fract(j * 0.73 + i * 0.29);
      const len = water ? 70 : 150;
      const x = w.x + 20 + u * Math.max(0, w.w - len - 40) + len / 2;
      const y = w.y + 24 + v * Math.max(0, w.h - 48);
      const a = Math.sin(u * Math.PI) * (water ? 0.22 : 0.16);
      stage.ground.rect(x, y, len, water ? 4 : 10, water ? PALE_WATER : PALE_WIND, a, 4, 5);
    }
  }

  private edge(stage: Stage, e: Edge, lip: string, k: number): void {
    const g = stage.ground;
    const flat = e.side < 2;
    if (this.kind === 'hedge') {
      // A clipped hedge: a row of leaf, lapping a little over the ground.
      const n = Math.max(1, Math.round(e.len / 64));
      const leaf = LEAF[k]!;
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) / n - 0.5) * e.len;
        const x = flat ? e.x + d : e.x + (e.side === 2 ? 12 : -12);
        const y = flat ? e.y + (e.side === 0 ? 12 : -12) : e.y + d;
        g.dab(x, y, 40, 30, i % 2 ? lip : leaf, 1, 0.12);
      }
      return;
    }
    if (this.kind === 'drop') {
      if (e.side === 0) {
        // The ground ends above this wall: the rock face shows below its lip.
        g.rect(e.x, e.y + 34, e.len, 68, lip, 0.95, 1);
        g.rect(e.x, e.y + 82, e.len, 60, lip, 0.35, 30);
        g.rect(e.x, e.y + 3, e.len, 6, CREAM, 0.5, 2);
      } else {
        g.rect(e.x, e.y, flat ? e.len : 10, flat ? 10 : e.len, lip, 0.9, 3);
        g.rect(e.x, e.y, flat ? e.len : 4, flat ? 4 : e.len, INK, 0.5, 1);
      }
      return;
    }
    // Water (and anything else): a pale line where the bank meets it.
    const inset = e.side === 0 ? 8 : e.side === 1 ? -8 : 0;
    const insetX = e.side === 2 ? 8 : e.side === 3 ? -8 : 0;
    g.rect(e.x + insetX, e.y + inset, flat ? e.len : 16, flat ? 16 : e.len, lip, 0.55, 8);
  }

  /** A signpost: one arrow a way, with what is down it (gold: things to gather; frost: Hollows). */
  private fork(stage: Stage, f: NonNullable<CombatState['stage']['forks']>[number]): void {
    const so = this.so;
    reset(so);
    so.sortY = f.y;
    stage.sprite('roadSign', f.x, f.y, so);
    for (const w of f.ways) {
      const d = Math.hypot(w.dx, w.dy) || 1;
      const ux = w.dx / d;
      const uy = w.dy / d;
      const ax = f.x + ux * 130;
      const ay = f.y + uy * 130;
      chevron(stage, ax, ay, ux, uy, 26, GOLD, 0.85);
      const n = w.spots + w.packs;
      for (let i = 0; i < n; i++) {
        const px = ax + ux * 50 - uy * (i - (n - 1) / 2) * 26;
        const py = ay + uy * 50 + ux * (i - (n - 1) / 2) * 26;
        const gold = i < w.spots;
        stage.ground.dab(px, py, 12, 12, INK, 0.55);
        stage.ground.dab(px, py, 8, 8, gold ? GOLD : FROST, 1);
      }
    }
  }

  private gate(stage: Stage, i: number, k: number, time: number, calm: boolean): void {
    const s = this.s;
    const def = s.stage.gates![i]!;
    const st = s.gates[i]!;
    const w = def.wall;
    const cx = w.x + w.w / 2;
    const cy = w.y + w.h / 2;
    if (cx + 300 < stage.viewX || cx - 300 > stage.viewX + stage.viewW) return;
    if (cy + 300 < stage.viewY || cy - 300 > stage.viewY + stage.viewH) return;
    const shut = 1 - st.open;
    const g = stage.ground;
    const tall = w.h >= w.w;
    if (shut > 0 && this.works) {
      // A hall door: two iron leaves that slide apart into the wall as it opens.
      const half = (tall ? w.h : w.w) / 2;
      const part = half * shut;
      const thick = tall ? w.w : w.h;
      const rot = tall ? Math.PI / 2 : 0;
      for (let side = -1; side <= 1; side += 2) {
        const mid = side * (half - part / 2);
        const lx = tall ? cx : cx + mid;
        const ly = tall ? cy + mid : cy;
        g.rect(lx, ly, part, thick + 2, DOOR_BAND, 1, 1, 2, rot);
        g.rect(lx, ly, Math.max(0, part - 6), thick - 12, DOOR[k]!, 1, 2, 3, rot);
        // Iron bands across each leaf, a rivet at each end of a band.
        const n = Math.max(1, Math.round(part / 70));
        for (let j = 0; j < n; j++) {
          const d = mid + ((j + 0.5) / n - 0.5) * part;
          const bx = tall ? cx : cx + d;
          const by = tall ? cy + d : cy;
          g.rect(bx, by, 9, thick - 12, DOOR_BAND, 0.85, 1, 2, rot);
          for (let e = -1; e <= 1; e += 2) {
            const off = e * (thick / 2 - 18);
            g.dab(tall ? cx + off : bx, tall ? by : cy + off, 7, 7, CREAM, 0.4);
          }
        }
        // The edge where the two leaves meet.
        const lead = side * (half - part);
        g.rect(tall ? cx : cx + lead, tall ? cy + lead : cy, 5, thick - 4, CREAM, 0.3, 1, 2, rot);
      }
    } else if (shut > 0) {
      // The hedge has grown across: it draws back from the middle as the gate opens.
      const half = (tall ? w.h : w.w) / 2;
      const part = half * shut;
      for (let side = -1; side <= 1; side += 2) {
        const mid = side * (half - part / 2);
        g.rect(
          tall ? cx : cx + mid,
          tall ? cy + mid : cy,
          tall ? w.w + 2 : part,
          tall ? part : w.h + 2,
          this.fill[k]!,
          1,
          1,
        );
        const n = Math.max(1, Math.round(part / 56));
        for (let j = 0; j < n; j++) {
          const d = mid + ((j + 0.5) / n - 0.5) * part;
          for (let e = -1; e <= 1; e += 2) {
            const x = tall ? cx + e * (w.w / 2 - 10) : cx + d;
            const y = tall ? cy + d : cy + e * (w.h / 2 - 10);
            g.dab(x, y, 38, 30, (j + (e > 0 ? 1 : 0)) % 2 ? this.lip[k]! : LEAF[k]!, 1, 0.12);
          }
        }
      }
    }
    // One bud a lamp it waits for: closed and pale until that lamp burns, then open and gold.
    const n = def.stones.length;
    const stones = s.stage.stones ?? [];
    for (let j = 0; j < n; j++) {
      let lit = false;
      for (let q = 0; q < stones.length; q++) {
        if (stones[q]!.id === def.stones[j]) lit = s.stones[q]!.lit;
      }
      const d = (j - (n - 1) / 2) * 62;
      const x = tall ? cx : cx + d;
      const y = tall ? cy + d : cy;
      const beat = calm || !lit ? 0 : Math.sin(time * 3 + j) * 2;
      if (shut <= 0 && !lit) continue;
      g.dab(x, y, 22, 22, INK, 0.5 * Math.max(shut, 0.4));
      if (lit) {
        stage.fx.dab(x, y, 15 + beat, 15 + beat, GOLD, 0.95, 0.2, 1);
        stage.light(x, y, 120, 'warm', 0.45);
      } else {
        g.dab(x, y, 13, 13, BUD, 0.9);
        g.dab(x, y, 6, 6, INK, 0.35);
      }
    }
    if (st.opening) stage.light(cx, cy, 380, 'warm', 0.5 * (1 - shut));
  }

  private stone(stage: Stage, i: number, time: number): void {
    const s = this.s;
    const def = s.stage.stones![i]!;
    const st = s.stones[i]!;
    if (def.x < stage.viewX - 420 || def.x > stage.viewX + stage.viewW + 420) return;
    if (def.y < stage.viewY - 420 || def.y > stage.viewY + stage.viewH + 420) return;
    const so = this.so;
    reset(so);
    so.scale = 1.45;
    so.pose = st.lit ? 'idle' : 'unlit';
    so.sortY = def.y;
    const g = stage.ground;
    const plate = def.skin === 'kilnPlate';
    // A kiln that banked itself when the glade was freed has nothing left to throw.
    const spent = plate && !st.lit && (s.pulses[this.stops[i]!]?.stopped ?? false);
    if (plate) this.plate(stage, def.x, def.y, st.lit || spent);
    else {
      g.dab(def.x, def.y, 46, 20, INK, 0.3, 0.4);
      stage.sprite('lamp', def.x, def.y, so);
    }
    if (st.lit) {
      const r = TRAVERSAL.stone.light;
      stage.light(def.x, def.y - (plate ? 10 : 90), r * 1.9, 'warm', plate ? 0.6 : 0.95);
      if (!plate) stage.fx.dab(def.x, def.y - 172, 26, 26, GOLD, 0.5, 1, 1);
      // Where the cold cannot come: drawn only where there is cold to keep out.
      if (s.stage.murk) g.ring(def.x, def.y, r, r, GOLD, 5, 16, 20, time * 8, 0.5);
      const age = st.litAt > 0 ? s.time - st.litAt : 9;
      if (age < 0.7) {
        const u = age / 0.7;
        stage.fx.ring(def.x, def.y, 60 + r * u, 60 + r * u, GOLD, 8 * (1 - u) + 2, 1 - u);
      }
      return;
    }
    if (spent) return;
    // Unlit: a small gold ring says "this is yours to light", and it fills while Use is held.
    const t = s.traveller;
    const held = t.holdNode === STONE_HOLD + i && t.holdProgress > 0;
    if (held || (s.status !== 'fell' && stoneInReach(s) === i)) {
      holdRing(g, def.x, def.y + 8, GATHER_RING.rx, GATHER_RING.ry, held ? t.holdProgress : 0);
    } else {
      g.ring(def.x, def.y + 8, 62, 27, GOLD, 5, 12, 12, time * 14, 0.8);
    }
    stage.light(def.x, def.y - 40, 130, 'warm', 0.3);
  }

  /**
   * The kiln's banking plate: iron set in the floor, with a damper lever. The lever stands up
   * with a gold grip while the kiln breathes (yours to throw); banked, it lies flat and the
   * slot it shut glows gold.
   */
  private plate(stage: Stage, x: number, y: number, banked: boolean): void {
    const g = stage.ground;
    g.dab(x, y + 12, 70, 28, INK, 0.3, 0.4);
    g.rect(x, y + 6, 96, 46, INK, 0.92, 2, 10);
    g.rect(x, y + 6, 86, 36, PLATE, 1, 2, 7);
    for (let i = 0; i < 4; i++)
      g.dab(x + (i % 2 ? 34 : -34), y + 6 + (i < 2 ? -11 : 11), 7, 6, INK, 0.7);
    g.rect(x, y + 6, 50, 8, INK, 0.9, 1, 3);
    if (banked) {
      g.rect(x, y + 6, 44, 4, GOLD, 0.9, 1, 2);
      g.rect(x + 20, y, 46, 9, INK, 1, 1, 4, 0.3);
      g.dab(x + 42, y + 7, 16, 13, INK, 1);
      g.dab(x + 42, y + 7, 11, 9, GOLD, 1);
      return;
    }
    g.rect(x, y - 20, 10, 56, INK, 1, 1, 4);
    g.rect(x, y - 20, 4, 50, WOOD, 1, 1, 2);
    g.dab(x, y - 48, 22, 20, INK, 1);
    g.dab(x, y - 48, 15, 13, GOLD, 1);
  }

  private prop(
    stage: Stage,
    kind: string,
    x: number,
    y: number,
    time: number,
    calm: boolean,
  ): void {
    const g = stage.ground;
    const so = this.so;
    switch (kind) {
      case 'kitePost': {
        // A post with a strip of cloth: it stands out along the wind when a lane near it blows.
        let ux = 0.35;
        let uy = 0.1;
        let hard = 0;
        const pulses = this.s.stage.pulses;
        if (pulses) {
          for (let i = 0; i < pulses.length; i++) {
            const sh = pulses[i]!.shape;
            if (pulses[i]!.kind !== 'wind' || sh.kind !== 'band') continue;
            if (Math.hypot(sh.x + (sh.dx * sh.len) / 2 - x, sh.y + (sh.dy * sh.len) / 2 - y) > 520)
              continue;
            const st = this.s.pulses[i]!;
            ux = sh.dx;
            uy = sh.dy;
            hard = st.phase === 'on' ? 1 : st.phase === 'warn' ? st.u * 0.6 : 0;
          }
        }
        g.dab(x + 3, y + 2, 16, 6, INK, 0.3);
        g.rect(x, y - 46, 9, 96, INK, 0.9, 1, 3);
        g.rect(x, y - 46, 5, 92, WOOD, 1, 1, 2);
        const flap = calm ? 0 : Math.sin(time * (4 + hard * 10) + x) * (0.25 - hard * 0.12);
        const droop = 1 - hard;
        let px = x;
        let py = y - 88;
        for (let i = 0; i < 3; i++) {
          const dx = ux * (1 - droop * 0.6) + flap * -uy;
          const dy = uy * (1 - droop * 0.6) + droop * 0.75 + flap * ux;
          const d = Math.hypot(dx, dy) || 1;
          const nx = px + (dx / d) * 26;
          const ny = py + (dy / d) * 26;
          g.rect(
            (px + nx) / 2,
            (py + ny) / 2,
            30,
            11 - i * 2,
            CLOTH,
            0.95,
            1.5,
            3,
            Math.atan2(dy, dx),
          );
          px = nx;
          py = ny;
        }
        return;
      }
      case 'beanPoles':
        g.dab(x, y + 2, 40, 12, INK, 0.25);
        for (let i = -1; i <= 1; i++) {
          g.rect(x + i * 14, y - 52, 5, 108, WOOD, 1, 1, 2, i * 0.16);
          g.dab(x + i * 17, y - 30 - Math.abs(i) * 14, 13, 11, LEAF[0], 0.95, 0.2);
        }
        g.dab(x, y - 70, 12, 10, LEAF[1], 0.9, 0.2);
        return;
      case 'coldFrame':
        g.rect(x, y, 132, 72, WOOD_DARK, 0.95, 1.5, 5);
        g.rect(x - 32, y, 56, 58, '#a59c90', 0.5, 2, 3);
        g.rect(x + 32, y, 56, 58, '#a59c90', 0.5, 2, 3);
        return;
      case 'mooring':
        g.dab(x + 2, y + 2, 16, 6, INK, 0.3);
        g.rect(x, y - 26, 16, 56, INK, 0.9, 1, 5);
        g.rect(x, y - 26, 11, 52, WOOD, 1, 1, 4);
        g.rect(x, y - 36, 15, 6, CLOTH, 0.9, 1, 2);
        return;
      case 'log':
        g.dab(x, y + 12, 86, 14, INK, 0.3, 0.3);
        g.rect(x, y, 176, 44, INK, 0.9, 1, 22);
        g.rect(x, y, 170, 38, WOOD_DARK, 1, 1, 19);
        g.rect(x - 6, y - 7, 130, 6, WOOD, 0.7, 2, 3);
        g.dab(x + 72, y, 12, 17, WOOD, 1);
        return;
      case 'cairn':
      case 'cart':
      case 'lintel':
      case 'peel':
      case 'ashHeap':
        stoneFireProp(stage, kind, x, y);
        return;
      default:
        reset(so);
        so.scale = 0.5;
        so.sortY = y;
        stage.sprite('deadTree', x, y, so);
    }
  }
}

function reset(so: SpriteOpts): void {
  const o = so as { -readonly [K in keyof SpriteOpts]: SpriteOpts[K] };
  o.pose = 'idle';
  o.flip = false;
  o.scale = 1;
  o.alpha = 1;
  o.hop = 0;
  o.progress = 0;
  o.phase = 0;
  o.flash = 0;
  o.grey = 0;
  o.reveal = 1;
}

/** An arrowhead on the ground at (x, y), pointing along the unit vector (ux, uy). */
export function chevron(
  stage: Stage,
  x: number,
  y: number,
  ux: number,
  uy: number,
  size: number,
  hex: string,
  alpha: number,
): void {
  const rot = Math.atan2(uy, ux);
  const bx = x - ux * size * 0.5;
  const by = y - uy * size * 0.5;
  for (let e = -1; e <= 1; e += 2) {
    const cx = bx - e * uy * size * 0.5;
    const cy = by + e * ux * size * 0.5;
    stage.ground.rect(
      (x + cx) / 2,
      (y + cy) / 2,
      size * 1.25,
      size * 0.34,
      hex,
      alpha,
      1.5,
      4,
      rot - e * 0.75,
    );
  }
}

/**
 * A wind lane. Between blows: the lane's own pale ground and arrows the way it will push. As
 * it gathers the arrows brighten and thin streaks start; while it blows, streaks run its length.
 */
function drawWind(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'band') return;
  const rot = Math.atan2(sh.dy, sh.dx);
  const cx = sh.x + (sh.dx * sh.len) / 2;
  const cy = sh.y + (sh.dy * sh.len) / 2;
  const on = st.phase === 'on';
  const rise = on ? 1 : st.phase === 'warn' ? st.u : 0;
  const g = stage.ground;
  g.rect(cx, cy, sh.len, sh.half * 2, PALE_WIND, 0.07 + 0.1 * rise, 26, 30, rot);
  // The lane's two sides, so its width is plain.
  for (let e = -1; e <= 1; e += 2) {
    g.rect(
      cx - sh.dy * sh.half * e,
      cy + sh.dx * sh.half * e,
      sh.len,
      5,
      PALE_WIND,
      0.22 + 0.3 * rise,
      2,
      2,
      rot,
    );
  }
  const n = Math.max(2, Math.round(sh.len / 170));
  for (let i = 0; i < n; i++) {
    const d = ((i + 0.5) / n) * sh.len;
    chevron(
      stage,
      sh.x + sh.dx * d,
      sh.y + sh.dy * d,
      sh.dx,
      sh.dy,
      34,
      PALE_WIND,
      0.3 + 0.5 * rise,
    );
  }
  if (rise <= 0) return;
  const speed = on ? 2.2 : 0.5;
  for (let i = 0; i < 8; i++) {
    const lat = ((i + 0.5) / 8 - 0.5) * 2 * sh.half * 0.86;
    const u = fract(i * 0.37 + (calm ? 0.3 : time * speed * (0.8 + (i % 3) * 0.2)));
    const len = on ? 120 : 50;
    const d = u * Math.max(1, sh.len - len);
    const x0 = sh.x + sh.dx * d - sh.dy * lat;
    const y0 = sh.y + sh.dy * d + sh.dx * lat;
    const a = Math.sin(u * Math.PI) * (on ? 0.6 : 0.35 * rise);
    stage.fx.streak(x0, y0 - 30, x0 + sh.dx * len, y0 + sh.dy * len - 30, on ? 5 : 3, PALE_WIND, a);
  }
}

/**
 * The lock's channel. Shallow pale water lies in it always; as the gate up the channel fills,
 * the water lifts and its rim brightens; then the crest runs down its length.
 */
function drawWave(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'band') return;
  const rot = Math.atan2(sh.dy, sh.dx);
  const cx = sh.x + (sh.dx * sh.len) / 2;
  const cy = sh.y + (sh.dy * sh.len) / 2;
  const on = st.phase === 'on';
  const rise = on ? 1 - st.u : st.phase === 'warn' ? st.u : 0;
  const g = stage.ground;
  g.rect(cx, cy, sh.len, sh.half * 2, '#3b5568', 0.85, 10, 26, rot);
  g.rect(cx, cy, sh.len - 30, sh.half * 2 - 30, PALE_WATER, 0.12 + 0.4 * rise, 30, 20, rot);
  for (let e = -1; e <= 1; e += 2) {
    g.rect(
      cx - sh.dy * sh.half * e,
      cy + sh.dx * sh.half * e,
      sh.len - 30,
      6,
      PALE_WATER,
      0.3 + 0.6 * rise,
      2,
      3,
      rot,
    );
  }
  // Slow ripples, always running the way the water will push.
  for (let i = 0; i < 5; i++) {
    const lat = ((i + 0.5) / 5 - 0.5) * 2 * sh.half * 0.75;
    const u = fract(i * 0.43 + (calm ? 0.2 : time * 0.12));
    const d = 30 + u * Math.max(1, sh.len - 120);
    g.rect(
      sh.x + sh.dx * (d + 30) - sh.dy * lat,
      sh.y + sh.dy * (d + 30) + sh.dx * lat,
      60,
      4,
      PALE_WATER,
      Math.sin(u * Math.PI) * 0.4,
      2,
      2,
      rot,
    );
  }
  const n = Math.max(2, Math.round(sh.len / 240));
  for (let i = 0; i < n; i++) {
    const d = ((i + 0.5) / n) * sh.len;
    chevron(
      stage,
      sh.x + sh.dx * d,
      sh.y + sh.dy * d,
      sh.dx,
      sh.dy,
      30,
      PALE_WATER,
      0.25 + 0.6 * rise,
    );
  }
  if (st.phase === 'warn') {
    // The water heaps up at the head of the channel: taller the nearer it is to coming.
    const w = 20 + 50 * st.u;
    g.rect(
      sh.x + sh.dx * w * 0.5,
      sh.y + sh.dy * w * 0.5,
      w,
      sh.half * 2 - 16,
      CREAM,
      0.35 + 0.5 * st.u,
      6,
      10,
      rot,
    );
  } else if (on) {
    const d = st.u * sh.len;
    const x = sh.x + sh.dx * d;
    const y = sh.y + sh.dy * d;
    stage.fx.rect(x, y, 70, sh.half * 2 - 10, CREAM, 0.8 * (1 - st.u * 0.5), 20, 30, rot);
    g.rect(x - sh.dx * 90, y - sh.dy * 90, 180, sh.half * 2 - 20, PALE_WATER, 0.5, 40, 30, rot);
  }
}
