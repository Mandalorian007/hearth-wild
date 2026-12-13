/** Seeded RNG (mulberry32) over a serialisable `Rng` (contract C1, PM-owned). */
import type { Rng } from './types';

export function createRng(seed: number): Rng {
  return { seed: seed >>> 0 || 1 };
}

/** Next float in [0, 1). Advances the state. */
export function next(rng: Rng): number {
  rng.seed = (rng.seed + 0x6d2b79f5) >>> 0;
  let t = rng.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Float in [min, max). */
export function range(rng: Rng, min: number, max: number): number {
  return min + (max - min) * next(rng);
}

/** Integer in [min, max] inclusive. */
export function int(rng: Rng, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1));
}

/** True with probability p. */
export function chance(rng: Rng, p: number): boolean {
  return next(rng) < p;
}

/** A random element; the array must not be empty. */
export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(next(rng) * items.length)]!;
}
