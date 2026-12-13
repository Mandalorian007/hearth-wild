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
  /** A swing that met nothing: a pale breath of air (neither gold nor frost). */
  whiff: 11,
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
  live: boolean;
}

const U = UNIT;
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
          const r = m.r * (0.9 + 0.25 * u);
          stage.fx.ring(m.x, m.y, r, r, PALETTE.frost, 2 * U, (1 - u) * 0.9);
          break;
        }
        case FX.whiff: {
          const r = m.r * (0.7 + 0.6 * u);
          stage.fx.ring(m.x, m.y, r, r * 0.5, '#efe9da', 1.2 * U, (1 - u) * 0.45);
          break;
        }
      }
    }
  }
}
