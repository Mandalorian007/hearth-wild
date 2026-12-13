/**
 * Listening by arithmetic. Nobody hears a test run, so the tests and the level report
 * (`levels-print.ts`) measure what an ear would judge: how loud a sound seems (not just how
 * high it peaks), how bright it is, and whether a loop ticks where it wraps.
 *
 * Only tests and the report import this; the game never does.
 */
import { SAMPLE_RATE } from './synth';

const SR = SAMPLE_RATE;
const TAU = Math.PI * 2;

export const toDb = (g: number): number => (g > 0 ? 20 * Math.log10(g) : -Infinity);
const powerDb = (p: number): number => (p > 0 ? 10 * Math.log10(p) : -Infinity);

type Biquad = readonly [b0: number, b1: number, b2: number, a1: number, a2: number];

function biquad(src: Float32Array, [b0, b1, b2, a1, a2]: Biquad): Float32Array {
  const out = new Float32Array(src.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < src.length; i++) {
    const x = src[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** The two filters of ITU-R BS.1770 "K" weighting, worked out for our sample rate. */
const K_SHELF: Biquad = (() => {
  const a = 10 ** (3.999843853973347 / 40);
  const w = (TAU * 1681.974450955533) / SR;
  const alpha = Math.sin(w) / (2 * 0.7071752369554196);
  const cos = Math.cos(w);
  const s = 2 * Math.sqrt(a) * alpha;
  const a0 = a + 1 - (a - 1) * cos + s;
  return [
    (a * (a + 1 + (a - 1) * cos + s)) / a0,
    (-2 * a * (a - 1 + (a + 1) * cos)) / a0,
    (a * (a + 1 + (a - 1) * cos - s)) / a0,
    (2 * (a - 1 - (a + 1) * cos)) / a0,
    (a + 1 - (a - 1) * cos - s) / a0,
  ] as const;
})();
const K_HIGHPASS: Biquad = (() => {
  const w = (TAU * 38.13547087602444) / SR;
  const alpha = Math.sin(w) / (2 * 0.5003270373238773);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  return [
    (1 + cos) / 2 / a0,
    -(1 + cos) / a0,
    (1 + cos) / 2 / a0,
    (-2 * cos) / a0,
    (1 - alpha) / a0,
  ] as const;
})();

/** Weight a channel the way the ear does: less for the lows, a little more for the highs. */
export const kWeight = (c: Float32Array): Float32Array => biquad(biquad(c, K_SHELF), K_HIGHPASS);

/**
 * The four corner frequencies of the "A" curve (IEC 61672): how much less the ear hears of
 * low and very high sounds at a modest volume. Built as six one-pole filters.
 */
const A_SECTIONS: readonly Biquad[] = (() => {
  const k = 2 * SR;
  // Bend each corner so it lands where it should after the move to samples.
  const warp = (f: number): number => k * Math.tan((Math.PI * f) / SR);
  const high = (f: number): Biquad => {
    const w = warp(f);
    return [k / (k + w), -k / (k + w), 0, (w - k) / (w + k), 0];
  };
  const low = (f: number): Biquad => {
    const w = warp(f);
    return [w / (k + w), w / (k + w), 0, (w - k) / (w + k), 0];
  };
  return [
    high(20.598997),
    high(20.598997),
    high(107.65265),
    high(737.86223),
    low(12194.217),
    low(12194.217),
  ];
})();

/** Gain of a filter chain at `freq`, linear. */
function gainAt(sections: readonly Biquad[], freq: number): number {
  const w = (TAU * freq) / SR;
  let g = 1;
  for (const [b0, b1, b2, a1, a2] of sections) {
    const nr = b0 + b1 * Math.cos(w) + b2 * Math.cos(2 * w);
    const ni = -b1 * Math.sin(w) - b2 * Math.sin(2 * w);
    const dr = 1 + a1 * Math.cos(w) + a2 * Math.cos(2 * w);
    const di = -a1 * Math.sin(w) - a2 * Math.sin(2 * w);
    g *= Math.hypot(nr, ni) / Math.hypot(dr, di);
  }
  return g;
}
/** The A curve passes 1 kHz unchanged. */
const A_UNITY = 1 / gainAt(A_SECTIONS, 1000);

/** What the A curve does to a tone at `freq`, in dB (for checking the filter against the standard). */
export const aWeightDb = (freq: number): number => toDb(gainAt(A_SECTIONS, freq) * A_UNITY);

/**
 * Weight a channel by the A curve: what a small speaker at a modest volume gives the ear.
 * Low sounds count for much less than they measure.
 */
export function aWeight(c: Float32Array): Float32Array {
  let out = c;
  for (const s of A_SECTIONS) out = biquad(out, s);
  if (out === c) out = c.slice();
  for (let i = 0; i < out.length; i++) out[i]! *= A_UNITY;
  return out;
}

/** A mono sound comes out of both speakers; measure it as the two channels it becomes. */
const asStereo = (chans: readonly Float32Array[]): readonly Float32Array[] =>
  chans.length === 1 ? [chans[0]!, chans[0]!] : chans;

/** Window of the "how loud does this seem" meter, in seconds: about the ear's own. */
export const LOUD_WINDOW = 0.125;

export interface Loudness {
  /** Loudest `LOUD_WINDOW` of the sound, K-weighted, on the LUFS scale. */
  max: number;
  /** The whole sound, K-weighted, on the LUFS scale (no gating). */
  whole: number;
}

/**
 * How loud a sound seems. `max` is what matters for a one-shot: a tick and a bell that peak
 * the same are nowhere near as loud as each other, and this is the number that says so.
 */
export function loudness(
  input: readonly Float32Array[],
  window = LOUD_WINDOW,
  weight: (c: Float32Array) => Float32Array = kWeight,
): Loudness {
  const chans = asStereo(input).map(weight);
  const n = chans[0]!.length;
  const w = Math.max(1, Math.min(n, Math.round(window * SR)));
  let total = 0;
  let run = 0;
  let best = 0;
  for (let i = 0; i < n; i++) {
    let sq = 0;
    for (const c of chans) sq += c[i]! * c[i]!;
    total += sq;
    run += sq;
    if (i >= w) {
      let old = 0;
      for (const c of chans) old += c[i - w]! * c[i - w]!;
      run -= old;
    }
    if (i >= w - 1 && run > best) best = run;
  }
  // A sound shorter than the window is still heard through the whole window.
  const windowSamples = Math.round(window * SR);
  return {
    max: -0.691 + powerDb(best / Math.max(w, windowSamples)),
    whole: -0.691 + powerDb(total / n),
  };
}

/** In-place radix-2 FFT of `re`/`im` (length a power of two). */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -TAU / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len >> 1; k++) {
        const a = i + k;
        const b = a + (len >> 1);
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

const FRAME = 2048;
const HANN = Float64Array.from(
  { length: FRAME },
  (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / FRAME),
);

/** Mean power in each of `FRAME / 2` bands from 0 Hz to half the sample rate (all channels). */
export function spectrum(input: readonly Float32Array[]): Float64Array {
  const power = new Float64Array(FRAME / 2);
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  let frames = 0;
  for (const c of input) {
    // Hop half a frame; a sound shorter than one frame is padded with silence.
    for (let start = 0; start === 0 || start + FRAME / 2 < c.length; start += FRAME / 2) {
      for (let i = 0; i < FRAME; i++) {
        re[i] = (start + i < c.length ? c[start + i]! : 0) * HANN[i]!;
        im[i] = 0;
      }
      fft(re, im);
      for (let k = 0; k < FRAME / 2; k++) power[k]! += re[k]! * re[k]! + im[k]! * im[k]!;
      frames++;
    }
  }
  for (let k = 0; k < power.length; k++) power[k]! /= Math.max(1, frames);
  return power;
}

/** Width of one band of `spectrum`, in Hz. */
export const BAND_HZ = SR / FRAME;

export interface Tone {
  /** Where the sound's energy is centred, in Hz: low is dark and round, high is bright. */
  centroid: number;
  /** Share of the energy from 2 to 6 kHz, where the ear is keenest and harshness lives, in dB. */
  presenceDb: number;
  /** Share of the energy above 6 kHz (hiss, glass, air), in dB. */
  airDb: number;
}

/** How bright a sound is. Loud moments count for more, as they do to an ear. */
export function tone(input: readonly Float32Array[]): Tone {
  const power = spectrum(input);
  let sum = 0;
  let weighted = 0;
  let presence = 0;
  let air = 0;
  // Leave out the band at 0 Hz: a standing offset is not a pitch.
  for (let k = 1; k < power.length; k++) {
    const f = k * BAND_HZ;
    const p = power[k]!;
    sum += p;
    weighted += p * f;
    if (f >= 2000 && f < 6000) presence += p;
    else if (f >= 6000) air += p;
  }
  return {
    centroid: sum > 0 ? weighted / sum : 0,
    presenceDb: powerDb(presence / Math.max(sum, 1e-30)),
    airDb: powerDb(air / Math.max(sum, 1e-30)),
  };
}

export interface Seam {
  /**
   * The sharpest thing within a millisecond of the wrap, against the sharpest thing anywhere
   * else in the loop, in dB. At or under zero, the wrap is no more of a tick than the loop's
   * own sound; a click stands well above it.
   */
  clickDb: number;
  /** Level in the 50 ms after the wrap against the 50 ms before it, in dB (a bump or a dip). */
  stepDb: number;
}

/**
 * What a loop does where it wraps. A click is a sudden change of slope, so the meter is the
 * second difference of the samples: nearly nothing for a smooth tone, large for a tick.
 */
export function seam(input: readonly Float32Array[]): Seam {
  let clickDb = -Infinity;
  let stepDb = 0;
  const near = Math.round(0.001 * SR);
  const w = Math.round(0.05 * SR);
  for (const c of input) {
    const n = c.length;
    const bend = (i: number): number =>
      Math.abs(c[(i + 1) % n]! - 2 * c[i % n]! + c[(i - 1 + n) % n]!);
    let at = 0;
    for (let i = -near; i <= near; i++) at = Math.max(at, bend(i + n));
    let inside = 0;
    for (let i = near + 1; i < n - near - 1; i++) inside = Math.max(inside, bend(i));
    clickDb = Math.max(clickDb, toDb(at) - toDb(Math.max(inside, 1e-12)));
    let before = 0;
    let after = 0;
    for (let i = 0; i < w; i++) {
      before += c[n - 1 - i]! ** 2;
      after += c[i]! ** 2;
    }
    const step = powerDb(after / Math.max(before, 1e-30));
    if (Math.abs(step) > Math.abs(stepDb)) stepDb = step;
  }
  return { clickDb, stepDb };
}

/** Largest absolute sample over every channel. */
export function peakOf(input: readonly Float32Array[]): number {
  let p = 0;
  for (const c of input) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]!));
  return p;
}
