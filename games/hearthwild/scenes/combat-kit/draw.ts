/**
 * The fight as it is drawn, for any scene that runs `rules/combat`: the traveller's strike,
 * sidestep, bite and blessings, a Hollow and what it wears, and the marks a blessing leaves.
 * The pictures are the road's (`scenes/expedition/draw.ts`), taken from the same state, so a
 * swing looks the same wherever it is made.
 *
 * The fight's own field need not be the scene's: everything is drawn `(ox, oy)` from where the
 * rules have it. No allocation per frame: one scratch `SpriteOpts`, and a `Mark` per Hollow.
 */
import { effects, PALETTE, type SpriteOpts, type Stage, UNIT } from '../../art';
import { EL } from '../../art/ink';
import { BLESSING_META, ECHO_SECONDS, TIDE_WALL, TRAVELLER } from '../../content/blessings';
import type { CombatState, Hollow } from '../../rules/combat';

const U = UNIT;
const FROST = PALETTE.frost;
const GOLD = PALETTE.glow;
const INK = PALETTE.ink;
/** The aim mark: pale, neither gold nor frost. */
const AIM = PALETTE.cream;
/** A wind you called is warm: only harm is ever cold. */
const WARM_WIND = '#f3dfa2';
/** Straw: the practice figure is yours, and plainly not harm. */
const STRAW = '#e2b866';
const STRAW_TINT: readonly [number, number, number] = [1.0, 0.72, 0.3];
/** How far the figure is washed toward warm white before the tint: enough to be straw, not dusk. */
const STRAW_FLASH = 0.62;
/** The figure's edge, a dark straw brown (about `#7a5420` once the wash is on it). */
const STRAW_EDGE: readonly [number, number, number] = [0.195, 0.095, 0.018];
const EDGE = 2.5 * U;
const WHITE: readonly [number, number, number] = [1, 1, 1];
const STRIKE_POSE = ['strike1', 'strike2', 'strike3'] as const;

type Opts = SpriteOpts & {
  alpha: number;
  hop: number;
  sortY: number;
  tint: readonly [number, number, number];
};

function yours(element: keyof typeof EL): string {
  return element === 'wind' ? WARM_WIND : EL[element];
}

/** How a Hollow is shown: the real thing (cold), or the straw figure (warm, never frost). */
export type HollowLook = 'cold' | 'straw';

interface Body {
  hx: number;
  hy: number;
  hr: number;
  tall: number;
}
/** Where a painted Hollow carries its heart and how tall it stands (the road's numbers). */
const SHAPES: Record<string, Body> = {
  stalker: { hx: 0, hy: 150, hr: 36, tall: 235 },
  brute: { hx: 3, hy: 96, hr: 36, tall: 220 },
};
const SHAPE_DEFAULT: Body = { hx: 0, hy: 60, hr: 0, tall: 120 };

const POSE_OF: Record<Hollow['state'], string> = {
  rising: 'idle',
  approach: 'idle',
  circle: 'idle',
  windup: 'windup',
  attack: 'attack',
  recover: 'idle',
  stagger: 'hurt',
  hesitate: 'idle',
  channel: 'windup',
  still: 'idle',
  kneel: 'broken',
  warmed: 'happy',
};

interface Mark {
  flash: number;
  kx: number;
  ky: number;
  phase: number;
}

export class KitDraw {
  private readonly marks = new Map<number, Mark>();
  private readonly so: Opts = {
    pose: 'idle',
    flip: false,
    scale: 1,
    alpha: 1,
    hop: 0,
    progress: 0,
    phase: 0,
    flash: 0,
    grey: 0,
    reveal: 1,
    sortY: 0,
    tint: WHITE,
  };
  private fadeDt = 0;

  constructor(
    private readonly s: CombatState,
    private readonly ox = 0,
    private readonly oy = 0,
  ) {}

  private mark(h: Hollow): Mark {
    let m = this.marks.get(h.id);
    if (!m) {
      m = { flash: 0, kx: 0, ky: 0, phase: (h.id * 0.37) % 1 };
      this.marks.set(h.id, m);
    }
    return m;
  }

  /** A Hollow was hit: flash it, and rock it back from the blow (fight px). */
  flash(id: number, fromX: number, fromY: number, x: number, y: number, knock: number): void {
    const m = this.marks.get(id);
    if (!m) return;
    m.flash = 1;
    const d = Math.hypot(x - fromX, y - fromY);
    if (knock > 0 && d > 0.001) {
      m.kx = ((x - fromX) / d) * knock;
      m.ky = ((y - fromY) / d) * knock;
    }
  }

  forget(id: number): void {
    this.marks.delete(id);
  }

  update(dt: number): void {
    this.fadeDt = dt;
    this.marks.forEach(this.fade);
  }

  private readonly fade = (m: Mark): void => {
    if (m.flash > 0) m.flash = Math.max(0, m.flash - this.fadeDt * 7);
    if (m.kx !== 0 || m.ky !== 0) {
      const k = Math.max(0, 1 - this.fadeDt * 11);
      m.kx = Math.abs(m.kx) < 0.3 ? 0 : m.kx * k;
      m.ky = Math.abs(m.ky) < 0.3 ? 0 : m.ky * k;
    }
  };

  private reset(): Opts {
    const so = this.so;
    so.pose = 'idle';
    so.flip = false;
    so.scale = 1;
    so.alpha = 1;
    so.hop = 0;
    so.progress = 0;
    so.phase = 0;
    so.flash = 0;
    so.grey = 0;
    so.reveal = 1;
    so.tint = WHITE;
    return so;
  }

  /** What lies on the ground: the blessing bands at the traveller's feet, snares, called wind. */
  ground(stage: Stage): void {
    const s = this.s;
    const t = s.traveller;
    const tx = t.x + this.ox;
    const ty = t.y + this.oy;
    const k = t.slots;
    stage.ground.bands(tx, ty, bandOf(k[0]), bandOf(k[1]), bandOf(k[2]), bandOf(k[3]), 1);
    const time = stage.time;
    for (let i = 0; i < s.hazards.length; i++) {
      const hz = s.hazards[i]!;
      if (!hz.friendly || hz.kind !== 'gale') continue;
      const sh = hz.shape;
      if (sh.kind === 'band') {
        stage.fx.streak(
          sh.x + this.ox,
          sh.y + this.oy,
          sh.x + sh.dx * sh.len + this.ox,
          sh.y + sh.dy * sh.len + this.oy,
          sh.half * 2,
          WARM_WIND,
          0.22,
        );
      } else if (sh.kind === 'circle') {
        stage.ground.ring(
          sh.x + this.ox,
          sh.y + this.oy,
          sh.r,
          sh.r,
          WARM_WIND,
          2 * U,
          6 * U,
          6 * U,
          time * 60,
          0.6,
        );
      }
    }
    for (let i = 0; i < s.effects.length; i++) {
      const e = s.effects[i]!;
      const u = Math.min(1, e.t / e.duration);
      const sh = e.shape;
      const hex = yours(BLESSING_META[e.blessing].element);
      const x = sh.x + this.ox;
      const y = sh.y + this.oy;
      if (e.blessing === 'rootSnare' && sh.kind === 'circle') {
        stage.ground.dab(x, y, sh.r, sh.r, hex, 0.3 * (1 - u * 0.6), 0.2);
        stage.ground.ring(x, y, sh.r, sh.r, hex, 2.4 * U, 5 * U, 4 * U, 0, 1 - u * 0.5);
      } else if (e.blessing === 'kilnBreath' && sh.kind === 'cone') {
        for (let j = 0; j < 9; j++) {
          const a = sh.dir + ((j % 3) - 1) * sh.half * 0.6;
          const d = sh.r * (0.25 + 0.3 * Math.floor(j / 3)) * (0.6 + 0.4 * u);
          stage.fx.dab(
            x + Math.cos(a) * d,
            y + Math.sin(a) * d - 30,
            40 + j * 3,
            40 + j * 3,
            j % 2 ? hex : GOLD,
            (1 - u) * 0.7,
            1,
            1,
          );
        }
        stage.light(
          x + Math.cos(sh.dir) * sh.r * 0.5,
          y + Math.sin(sh.dir) * sh.r * 0.5,
          sh.r,
          'fire',
          1 - u,
        );
      }
    }
  }

  /**
   * The traveller and what is on them. `still` is a pose the scene wants instead of the walk
   * (kneeling at a hold); a strike or a sidestep always shows as itself.
   */
  hero(stage: Stage, calm: boolean, still: string | null = null, flip?: boolean): void {
    const t = this.s.traveller;
    const tx = t.x + this.ox;
    const ty = t.y + this.oy;
    const time = stage.time;
    const so = this.reset();
    so.flip = flip ?? t.fx < 0;
    if (t.sidestepT > 0 || t.dashT > 0) {
      so.pose = 'sidestep';
      so.progress = t.dashT > 0 ? 0.5 : 1 - Math.min(1, t.sidestepT / TRAVELLER.sidestep.duration);
      so.alpha = 0.75;
    } else if (t.swing >= 0) {
      so.pose = STRIKE_POSE[t.swing] ?? 'strike1';
      so.progress = Math.min(0.999, t.swingT / Math.max(0.01, t.swingDuration));
    } else if (still) {
      so.pose = still;
    } else {
      so.pose = t.moving ? 'walk' : 'idle';
    }
    so.sortY = ty;
    stage.sprite('hero', tx, ty, so);
    stage.fx.ring(tx, ty + 2, 30, 11, GOLD, 1.5 * U, 0.55);
    if (t.shieldHits > 0) {
      const pulse = calm ? 0 : Math.sin(time * 4) * 2;
      for (let i = 0; i < t.shieldHits; i++) {
        const r = 58 + i * 9 + pulse;
        stage.fx.ring(tx, ty - 44, r, r, EL.stone, 2 * U, 0.85);
      }
    }
    if (t.eatT > 0 && t.eating) {
      const u = 1 - t.eatT / TRAVELLER[t.eating].over;
      const w = (u * 2.2) % 1;
      stage.fx.ring(tx, ty - 50, 30 + u * 40, 30 + u * 40, GOLD, 2 * U, 1 - u);
      stage.fx.ring(tx, ty - 30 - w * 70, 34 - w * 10, 12, GOLD, 2.4 * U, (1 - w) * 0.9);
      stage.fx.dab(tx, ty - 56, 46, 46, GOLD, 0.28 * (1 - u), 1, 1);
      stage.light(tx, ty - 50, 320, 'warm', 0.5 * (1 - u));
    }
    if (t.echo && t.echoT > 0) {
      effects.keeperEcho(
        stage,
        t.echo,
        tx - t.fx * 70,
        ty + 4,
        1 - t.echoT / ECHO_SECONDS,
        t.fx < 0,
      );
    }
    this.air(stage);
  }

  /** One Hollow, with its heart, the aim mark, what it wears and how much is left of it. */
  hollow(stage: Stage, h: Hollow, look: HollowLook, calm: boolean): void {
    const m = this.mark(h);
    const x = h.x + this.ox + m.kx;
    const y = h.y + this.oy + m.ky;
    const time = stage.time;
    const straw = look === 'straw';
    const so = this.reset();
    const scale = h.scale || 1;
    const sprite = h.kind;
    so.scale = scale;
    so.flip = h.fx < 0;
    so.phase = m.phase;
    so.flash = m.flash;
    if (straw) {
      // Straw, not frost: no colour of its own, washed pale and warm.
      so.grey = 1;
      so.flash = Math.max(STRAW_FLASH, m.flash);
      so.tint = STRAW_TINT;
    }
    if (h.state === 'rising') so.reveal = Math.min(1, h.stateT / Math.max(0.01, h.stateDuration));
    const pose = m.flash > 0.25 && h.state !== 'rising' ? 'hurt' : POSE_OF[h.state];
    let lift = 0;
    if (h.state === 'stagger' && !calm) lift = Math.abs(Math.sin(time * 30)) * 3;
    so.hop = lift;
    so.pose = stage.has(sprite, pose) ? pose : 'idle';
    so.sortY = y;
    if (straw) {
      // A dark straw edge: the same shape four times just behind, a little out each way, so
      // the figure keeps a drawn line (its own ink went pale with the rest of it).
      const flash = so.flash;
      so.flash = 1;
      so.tint = STRAW_EDGE;
      so.sortY = y - 0.5;
      for (let i = 0; i < 4; i++) {
        so.hop = lift + (i < 2 ? EDGE : -EDGE);
        stage.sprite(sprite, x + (i % 2 ? EDGE : -EDGE), y, so);
      }
      so.flash = flash;
      so.tint = STRAW_TINT;
      so.sortY = y;
      so.hop = lift;
    }
    stage.sprite(sprite, x, y, so);

    const sh = SHAPES[sprite] ?? SHAPE_DEFAULT;
    const tall = sh.tall * scale;
    if (straw) {
      // Yours to hit: a gold ring on the ground, as under anything of yours.
      const r = h.radius + 16;
      stage.ground.ring(x, y, r, r * 0.42, GOLD, 2 * U, 5 * U, 4 * U, 0, 0.8);
    } else {
      const hx = x + (h.fx < 0 ? -sh.hx : sh.hx) * scale;
      const hy = y - sh.hy * scale - lift;
      stage.light(hx, hy, 130 * scale, 'cold', 0.5);
      const hr = (sh.hr || 20) * scale;
      stage.fx.dab(hx, hy, hr * 1.7, hr * 1.7, FROST, 0.3, 1, 1);
      if (sh.hr > 0) stage.fx.ring(hx, hy, hr, hr, FROST, 1 * U, 0.7);
    }
    if (h.id === this.s.traveller.target) {
      const r = h.radius + 14;
      const top = y - tall - 34 - lift;
      const bob = calm ? 0 : Math.sin(time * 6) * 3;
      if (!straw) stage.ground.ring(x, y, r, r * 0.42, AIM, 2.4 * U, 0, 0, 0, 1);
      stage.fx.streak(x - 11, top - 12 + bob, x, top + bob, 5, AIM, 1);
      stage.fx.streak(x + 11, top - 12 + bob, x, top + bob, 5, AIM, 1);
    }
    if (h.rooted > 0)
      stage.ground.ring(
        x,
        y,
        h.radius + 8,
        (h.radius + 8) * 0.6,
        EL.leaf,
        2.4 * U,
        3 * U,
        3 * U,
        0,
        0.9,
      );
    if (h.soaked > 0)
      stage.ground.dab(x, y, h.radius + 10, (h.radius + 10) * 0.55, EL.water, 0.4, 0.3);
    if (h.burning > 0) stage.fx.dab(x, y - tall * 0.5, 26 * scale, 36 * scale, EL.fire, 0.4, 1, 1);
    if (h.hp < h.maxHp) {
      const w = 30 * scale + 26;
      const by = y - tall - 18 - lift;
      const f = Math.max(0, h.hp / h.maxHp);
      stage.fx.streak(x - w - 3, by, x + w + 3, by, 20, INK, 0.9);
      if (f > 0) stage.fx.streak(x - w, by, x - w + 2 * w * f, by, 12, straw ? STRAW : FROST, 1);
    }
  }

  /** The straw figure down on the ground at (x, y) (scene px), `u` 0..1 of the way back up. */
  fallen(stage: Stage, x: number, y: number, u: number): void {
    const so = this.reset();
    so.grey = 1;
    so.flash = STRAW_FLASH;
    so.tint = STRAW_TINT;
    so.alpha = 0.55 + 0.45 * u;
    so.pose = stage.has('brute', 'broken') ? 'broken' : 'hurt';
    so.sortY = y;
    stage.sprite('brute', x, y, so);
    stage.ground.ring(x, y, 60, 60 * 0.42, GOLD, 2 * U, 5 * U, 4 * U, 0, 0.35 + 0.45 * u);
  }

  /** Blessing marks in the air. */
  private air(stage: Stage): void {
    const effs = this.s.effects;
    for (let n = 0; n < effs.length; n++) {
      const e = effs[n]!;
      const u = Math.min(1, e.t / e.duration);
      const sh = e.shape;
      const hex = yours(BLESSING_META[e.blessing].element);
      const ox = this.ox;
      const oy = this.oy;
      if (e.blessing === 'galeStep' && sh.kind === 'band') {
        stage.fx.streak(
          sh.x + ox,
          sh.y + oy - 40,
          sh.x + sh.dx * sh.len + ox,
          sh.y + sh.dy * sh.len + oy - 40,
          sh.half * (1.4 - u),
          hex,
          (1 - u) * 0.6,
        );
      } else if (e.blessing === 'tideWall' && sh.kind === 'band') {
        const front = Math.min(sh.len, TIDE_WALL.speed * e.t);
        const cx = sh.x + sh.dx * front + ox;
        const cy = sh.y + sh.dy * front + oy;
        const a = 1 - u * 0.5;
        stage.fx.streak(
          cx + sh.dy * sh.half,
          cy - sh.dx * sh.half,
          cx - sh.dy * sh.half,
          cy + sh.dx * sh.half,
          46,
          hex,
          a,
        );
        stage.fx.streak(
          cx + sh.dy * sh.half - sh.dx * 26,
          cy - sh.dx * sh.half - sh.dy * 26,
          cx - sh.dy * sh.half - sh.dx * 26,
          cy + sh.dx * sh.half - sh.dy * 26,
          30,
          '#cfe6ea',
          a * 0.5,
        );
      } else if (e.blessing === 'chainSpark') {
        const p = e.points;
        for (let i = 2; i + 1 < p.length; i += 2) {
          const x0 = p[i - 2]! + ox;
          const y0 = p[i - 1]! + oy - 40;
          const x1 = p[i]! + ox;
          const y1 = p[i + 1]! + oy - 40;
          stage.fx.streak(x0, y0, x1, y1, 10, hex, 1 - u);
          stage.fx.streak(x0, y0, x1, y1, 4, '#fff6d0', 1 - u);
          stage.fx.dab(x1, y1, 26, 26, hex, (1 - u) * 0.7, 1, 1);
        }
      }
    }
  }
}

function bandOf(slot: CombatState['traveller']['slots'][number] | undefined): number {
  if (!slot) return 0;
  return slot.dimmed ? 0.35 : slot.cooldown > 0 ? 0.6 : 1;
}
