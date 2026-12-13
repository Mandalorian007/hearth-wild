/**
 * Short-lived marks the fight leaves behind: sparks where a swing lands, a Hollow coming apart,
 * motes of light flying home to the lantern. A fixed pool, so nothing is allocated mid-fight.
 */
import { effects, PALETTE, type Stage, UNIT } from '../../art';
import type { ElementId } from '../../rules/types';

export const FX = {
  /** A swing landing: warm sparks. */
  spark: 0,
  /** Frost striking: cold sparks (the traveller is hurt, a blow lands). */
  cold: 1,
  /** A Hollow coming apart: its last pose fading. */
  shatter: 2,
  /** Light flying home to the lantern. */
  motes: 3,
  /** A blessing going off: an element ring. */
  flare: 4,
  /** Frost landing on the ground: a ring the size of the blow. */
  land: 5,
  /** A warm ring (a guard holding, a ring given back). */
  warm: 6,
  /** Light set free: a warm wash over everything. */
  wash: 7,
  /** A Hollow rising: cold gathering on the ground. */
  rise: 8,
  /** Frost fizzling out (a wind-up cut short). */
  fizzle: 9,
  /** A frost-lit Hollow shrugging a swing off. */
  deflect: 10,
  /** A swing that met nothing: pale lines of air running on past (neither gold nor frost). */
  whiff: 11,
  /** A swing that bit: a gold cut across what it hit. */
  slash: 12,
  /** A swing on a closed guard: a dull grey puff and a dark ring. No gold, no frost. */
  knock: 13,
  /** A guard opening: a gold ring thrown wide (the one time a Warden carries gold). */
  open: 14,
  /** A guard closing again: a dark ring drawing tight. */
  shut: 15,
} as const;

interface Mark {
  kind: number;
  x: number;
  y: number;
  /** Radius, or a second number the kind needs. */
  r: number;
  t: number;
  duration: number;
  delay: number;
  sprite: string;
  element: ElementId;
  flip: boolean;
  scale: number;
  /** The way the swing went (a unit vector), for the kinds that show it. */
  dx: number;
  dy: number;
  live: boolean;
}

const U = UNIT;
/** Air, not light: neither gold (yours) nor frost (harm). */
const WHIFF = '#efe9da';
/** Dust off a shut guard: plain grey. */
const DUST = '#8b8494';
const shatterOpts = { pose: 'broken', alpha: 1, flip: false, scale: 1, grey: 0, hop: 0 };

export class FxPool {
  private readonly marks: Mark[] = [];
  private next = 0;

  constructor(size = 56) {
    for (let i = 0; i < size; i++) {
      this.marks.push({
        kind: 0,
        x: 0,
        y: 0,
        r: 0,
        t: 0,
        duration: 1,
        delay: 0,
        sprite: '',
        element: 'wind',
        flip: false,
        scale: 1,
        dx: 1,
        dy: 0,
        live: false,
      });
    }
  }

  /** Start a mark; the oldest is reused when the pool is full. Returns it for extra fields. */
  add(kind: number, x: number, y: number, duration: number, r = 0, delay = 0): Mark {
    const m = this.marks[this.next]!;
    this.next = (this.next + 1) % this.marks.length;
    m.kind = kind;
    m.x = x;
    m.y = y;
    m.r = r;
    m.t = 0;
    m.duration = duration;
    m.delay = delay;
    m.sprite = '';
    m.flip = false;
    m.scale = 1;
    m.dx = 1;
    m.dy = 0;
    m.live = true;
    return m;
  }

  clear(): void {
    for (const m of this.marks) m.live = false;
  }

  update(dt: number): void {
    const marks = this.marks;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i]!;
      if (!m.live) continue;
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.t += dt;
      if (m.t >= m.duration) m.live = false;
    }
  }

  /** Draw every live mark. Motes fly to the lantern at (lx, ly). */
  draw(stage: Stage, lx: number, ly: number): void {
    const marks = this.marks;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i]!;
      if (!m.live || m.delay > 0) continue;
      const u = m.t / m.duration;
      switch (m.kind) {
        case FX.spark:
          effects.strikeSparks(stage, m.x, m.y, u, false);
          break;
        case FX.cold:
          effects.strikeSparks(stage, m.x, m.y, u, true);
          break;
        case FX.shatter: {
          shatterOpts.alpha = (1 - u) * 0.9;
          shatterOpts.flip = m.flip;
          shatterOpts.scale = m.scale;
          shatterOpts.grey = u;
          shatterOpts.hop = u * 10;
          if (m.sprite) stage.sprite(m.sprite, m.x, m.y, shatterOpts);
          stage.fx.dab(
            m.x,
            m.y - 30 * m.scale,
            (16 + u * 30) * U,
            (16 + u * 30) * U,
            PALETTE.frost,
            (1 - u) * 0.35,
            1,
          );
          break;
        }
        case FX.motes:
          effects.motesTo(stage, m.x, m.y, lx, ly, u, m.r || 6);
          break;
        case FX.flare:
          effects.blessingFlare(stage, m.x, m.y, m.element, u);
          break;
        case FX.land: {
          const r = m.r * (0.85 + 0.3 * u);
          stage.fx.ring(m.x, m.y, r, r, PALETTE.frost, 3 * U * (1 - u) + 1, (1 - u) * 0.9);
          break;
        }
        case FX.warm: {
          const r = m.r * (0.5 + 0.7 * u);
          stage.fx.ring(m.x, m.y, r, r, PALETTE.glow, 2.4 * U, 1 - u);
          break;
        }
        case FX.wash:
          effects.lightReturned(stage, m.x, m.y, u);
          break;
        case FX.rise: {
          const r = m.r * (0.4 + 0.6 * u);
          stage.ground.dab(m.x, m.y, r, r * 0.55, PALETTE.frost, (1 - u) * 0.5, 1);
          stage.ground.ring(m.x, m.y, r, r * 0.55, PALETTE.frost, 1.5 * U, 0, 0, 0, (1 - u) * 0.8);
          break;
        }
        case FX.fizzle: {
          const r = m.r * (1 - 0.3 * u);
          stage.ground.ring(m.x, m.y, r, r, PALETTE.frost, 1.5 * U, 3 * U, 5 * U, 0, (1 - u) * 0.5);
          break;
        }
        case FX.deflect: {
          // Turned away: a hard frost ring and an ink cross where the swing skidded off. No
          // gold anywhere, so it can never be taken for a blow that landed.
          const r = m.r * (0.9 + 0.25 * u);
          const a = 1 - u;
          const c = m.r * 0.42;
          stage.fx.ring(m.x, m.y, r, r, PALETTE.frost, 3 * U, a * 0.95);
          stage.fx.streak(m.x - c, m.y - c, m.x + c, m.y + c, 12, PALETTE.ink, a * 0.9);
          stage.fx.streak(m.x - c, m.y + c, m.x + c, m.y - c, 12, PALETTE.ink, a * 0.9);
          stage.fx.streak(m.x - c, m.y - c, m.x + c, m.y + c, 4, PALETTE.frost, a);
          stage.fx.streak(m.x - c, m.y + c, m.x + c, m.y - c, 4, PALETTE.frost, a);
          break;
        }
        case FX.whiff: {
          // Thin air: three pale lines run on the way the swing went and fade. No ring closes,
          // nothing sparks.
          const a = (1 - u) * 0.9;
          const go = 50 + 120 * u;
          for (let k = -1; k <= 1; k++) {
            const ox = -m.dy * k * 22;
            const oy = m.dx * k * 22 * 0.6;
            const back = k === 0 ? 40 : 16;
            stage.fx.streak(
              m.x + ox - m.dx * back,
              m.y + oy - m.dy * back * 0.6,
              m.x + ox + m.dx * go,
              m.y + oy + m.dy * go * 0.6,
              k === 0 ? 8 : 5,
              WHIFF,
              a,
            );
          }
          break;
        }
        case FX.knock: {
          // Shut: the swing stops dead on a dark ring and a little grey dust comes off it.
          const a = 1 - u;
          const r = m.r * (0.55 + 0.2 * u);
          stage.fx.ring(m.x, m.y, r, r, PALETTE.ink, 5 * U, a);
          stage.fx.ring(m.x, m.y, r + 7, r + 7, DUST, 1.6 * U, a * 0.9);
          for (let k = 0; k < 4; k++) {
            const ang = k * 1.5708 + 0.6;
            const d = r + 10 + u * 34;
            stage.fx.dab(
              m.x + Math.cos(ang) * d,
              m.y + Math.sin(ang) * d * 0.7 - u * 12,
              (9 + u * 9) * U * 0.6,
              (9 + u * 9) * U * 0.6,
              DUST,
              a * 0.7,
              1,
            );
          }
          break;
        }
        case FX.open: {
          const a = 1 - u;
          const r = m.r * (0.4 + 0.9 * u);
          stage.fx.ring(m.x, m.y, r, r * 0.6, PALETTE.glow, 4 * U * a + 1, a);
          stage.fx.ring(m.x, m.y, r * 0.6, r * 0.36, '#fff6d6', 2 * U, a * 0.8);
          break;
        }
        case FX.shut: {
          const a = 1 - u;
          const r = m.r * (1.5 - 0.5 * u);
          stage.ground.ring(m.x, m.y, r, r * 0.42, PALETTE.ink, 4 * U, 0, 0, 0, a * 0.9);
          break;
        }
        case FX.slash: {
          // A blow that bit: one gold cut across the swing, bright at its heart.
          const a = 1 - u;
          const len = m.r * (0.7 + 0.5 * u);
          const cx = (-m.dy * 0.8 + m.dx * 0.35) * len;
          const cy = (m.dx * 0.8 + m.dy * 0.35) * len * 0.8 - len * 0.25;
          stage.fx.streak(m.x - cx, m.y - cy, m.x + cx, m.y + cy, 14 * a + 3, PALETTE.glow, a);
          stage.fx.streak(m.x - cx, m.y - cy, m.x + cx, m.y + cy, 5 * a + 1, '#fff6d6', a);
          break;
        }
      }
    }
  }
}
