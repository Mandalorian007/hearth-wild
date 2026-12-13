/**
 * What a Warden's ground is doing once the Warden falls (D-064): the fight, the mending, the
 * ring that brings the creature, the befriending, done. Pure: the scene feeds it time and what
 * the rules said, and reads the phase and two 0..1 clocks for the drawing.
 *
 *   fight ──wardenFell──▶ mending ──(mended, and the stage is cleared)──▶ ring ──▶ befriend ──▶ done
 *                             └── no creature follows here (a freed region, the Ringworks) ──▶ done
 */
export type GladePhase = 'fight' | 'mending' | 'ring' | 'befriend' | 'done';

export const GLADE_TIMES = {
  /** Blight to mended, from the fall: frost drains, warm light spreads, flowers come up. */
  mend: 2.6,
  /** The ring of warm light draws itself round. */
  draw: 1.1,
  /** Drawn: it closes (a flash), and holds a breath. */
  close: 0.35,
  /** The creature steps out of it. */
  step: 0.75,
  /** With motion reduced: everything is there almost at once. */
  reduced: 0.05,
} as const;

export interface GladeClock {
  phase: GladePhase;
  /** 0 blighted … 1 mended. */
  mend: number;
  /** Seconds into the ring phase. */
  ringT: number;
  /** True once: the frame the ring closed (the proud sound, the creature appears). */
  closed: boolean;
}

export function createGlade(): GladeClock {
  return { phase: 'fight', mend: 0, ringT: 0, closed: false };
}

/** A Warden's ground opened already mended: straight to the ring. */
export function createMendedGlade(): GladeClock {
  return { phase: 'ring', mend: 1, ringT: 0, closed: false };
}

/** The Warden fell: the mending starts (once). */
export function gladeFall(g: GladeClock): void {
  if (g.phase === 'fight') g.phase = 'mending';
}

export interface GladeStep {
  /** The rules say the stage is cleared (after a ring given back, on the Cinder Steps). */
  cleared: boolean;
  /** A creature is to be befriended here (false: a freed region walked again, the Ringworks). */
  creature: boolean;
  reducedMotion: boolean;
}

/** How far round the ring is drawn, 0..1. */
export function ringDrawn(g: GladeClock, reduced = false): number {
  if (g.phase === 'fight' || g.phase === 'mending') return 0;
  if (g.phase !== 'ring') return 1;
  const draw = reduced ? GLADE_TIMES.reduced : GLADE_TIMES.draw;
  return Math.min(1, g.ringT / draw);
}

/** How far out of the ring the creature has stepped, 0..1. */
export function steppedOut(g: GladeClock, reduced = false): number {
  if (g.phase === 'fight' || g.phase === 'mending') return 0;
  if (g.phase !== 'ring') return 1;
  if (reduced) return g.ringT >= GLADE_TIMES.reduced * 2 ? 1 : 0;
  const from = GLADE_TIMES.draw + GLADE_TIMES.close;
  return Math.max(0, Math.min(1, (g.ringT - from) / GLADE_TIMES.step));
}

/**
 * Advance by `dt`. Returns the phase entered this step, or null. `closed` is true for the one
 * step in which the ring closes.
 */
export function stepGlade(g: GladeClock, dt: number, input: GladeStep): GladePhase | null {
  g.closed = false;
  const reduced = input.reducedMotion;
  if (g.phase === 'mending') {
    g.mend = Math.min(1, g.mend + dt / (reduced ? GLADE_TIMES.reduced : GLADE_TIMES.mend));
    if (g.mend >= 1 && input.cleared) {
      g.phase = input.creature ? 'ring' : 'done';
      g.ringT = 0;
      return g.phase;
    }
    return null;
  }
  if (g.phase === 'ring') {
    const draw = reduced ? GLADE_TIMES.reduced : GLADE_TIMES.draw;
    const was = g.ringT;
    g.ringT += dt;
    if (was < draw && g.ringT >= draw) g.closed = true;
    const all = reduced
      ? GLADE_TIMES.reduced * 3
      : GLADE_TIMES.draw + GLADE_TIMES.close + GLADE_TIMES.step;
    if (g.ringT >= all) {
      g.phase = 'befriend';
      return 'befriend';
    }
  }
  return null;
}

/** The befriending ended (befriended, or walked home): nothing more happens here. */
export function gladeDone(g: GladeClock): void {
  g.phase = 'done';
}
