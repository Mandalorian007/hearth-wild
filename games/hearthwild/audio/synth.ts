/**
 * A small synthesiser in plain TypeScript: oscillators, noise, a plucked string, filters,
 * envelopes, a room, and the finishing passes (DC removal, level, edge fades, seamless loops).
 *
 * Everything here is arithmetic on `Float32Array`s. No WebAudio, no DOM, so every sound in
 * the bank is rendered and measured by the unit tests in Node exactly as the browser will
 * play it. The engine's mixer (`AudioEngine`) only ever sees finished buffers.
 *
 * Deterministic: the same call gives the same samples (noise is seeded).
 */
import {
  fillCrackle,
  fillNoise,
  foldLoop,
  type NoiseColor,
} from '@thunderclap-engine/engine/audio';

/** Every sound is rendered at this rate; the mixer resamples to the device. */
export const SAMPLE_RATE = 44100;
const SR = SAMPLE_RATE;
const TAU = Math.PI * 2;

export type Mono = Float32Array;
/** One or two channels of equal length. */
export type Channels = Float32Array[];
/** A constant, or a value over time in seconds. */
export type Curve = number | ((t: number) => number);
export type Wave = 'sine' | 'tri' | 'saw' | 'square';

const at = (c: Curve, t: number): number => (typeof c === 'number' ? c : c(t));

/** Seconds to a whole number of samples (at least one). */
export const samples = (seconds: number): number => Math.max(1, Math.round(seconds * SR));

// ---------------------------------------------------------------------- sources

/** Band-limited step correction, so saws and squares do not alias into harshness. */
function polyBlep(phase: number, dp: number): number {
  if (phase < dp) {
    const x = phase / dp;
    return x + x - x * x - 1;
  }
  if (phase > 1 - dp) {
    const x = (phase - 1) / dp;
    return x * x + x + x + 1;
  }
  return 0;
}

/** An oscillator. `freq` may glide; `phase` is the starting phase in cycles. */
export function osc(seconds: number, wave: Wave, freq: Curve, phase = 0): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  let p = phase - Math.floor(phase);
  for (let i = 0; i < n; i++) {
    const dp = Math.min(0.49, Math.max(0, at(freq, i / SR) / SR));
    let v: number;
    if (wave === 'sine') v = Math.sin(TAU * p);
    else if (wave === 'tri') v = 1 - 4 * Math.abs(p - 0.5);
    else if (wave === 'saw') v = 2 * p - 1 - polyBlep(p, dp);
    else {
      const p2 = p + 0.5 - Math.floor(p + 0.5);
      v = (p < 0.5 ? 1 : -1) + polyBlep(p, dp) - polyBlep(p2, dp);
    }
    out[i] = v;
    p += dp;
    if (p >= 1) p -= 1;
  }
  return out;
}

/** Two-operator FM: a sine carrier bent by a sine at `ratio` times its pitch (bells, glass). */
export function fm(seconds: number, freq: Curve, ratio: number, index: Curve): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  let pc = 0;
  let pm = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = at(freq, t);
    out[i] = Math.sin(TAU * pc + at(index, t) * Math.sin(TAU * pm));
    pc += f / SR;
    pm += (f * ratio) / SR;
    if (pc >= 1) pc -= 1;
    if (pm >= 1) pm -= 1;
  }
  return out;
}

/** Seeded noise in -1..1. */
export function noise(seconds: number, seed: number, color: NoiseColor = 'white'): Mono {
  return fillNoise(new Float32Array(samples(seconds)), color, seed);
}

/** Sparse seeded clicks (`density` a second), each ringing for `clickDecay` seconds. */
export function crackle(seconds: number, density: number, seed: number, clickDecay = 0.002): Mono {
  return fillCrackle(new Float32Array(samples(seconds)), SR, density, seed, clickDecay);
}

/**
 * A plucked string (Karplus-Strong): a burst of noise circulating in a delay line, losing its
 * highs each trip. `bright` 0..1 is how hard it is plucked; `ring` is seconds to fall 60 dB.
 */
export function pluckString(
  seconds: number,
  freq: number,
  opts: { ring?: number; bright?: number; seed?: number } = {},
): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  const period = SR / freq;
  const len = Math.max(2, Math.floor(period));
  const frac = period - len;
  const line = fillNoise(new Float32Array(len + 1), 'white', opts.seed ?? 1);
  // Soften the pick: a one-pole lowpass over the burst, more for a duller pluck.
  const k = 0.12 + 0.85 * Math.min(1, Math.max(0, opts.bright ?? 0.5));
  let s = 0;
  let mean = 0;
  for (let i = 0; i <= len; i++) {
    s += k * (line[i]! - s);
    line[i] = s;
    mean += s;
  }
  mean /= len + 1;
  for (let i = 0; i <= len; i++) line[i]! -= mean;
  const feedback = 10 ** ((-3 * period) / (SR * (opts.ring ?? 1.5)));
  let w = 0;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const a = line[w]!;
    const b = line[(w + 1) % (len + 1)]!;
    // Fractional delay by linear interpolation, then the string's own damping.
    const y = a + (b - a) * frac;
    const damped = feedback * 0.5 * (y + prev);
    prev = y;
    out[i] = y;
    line[w] = damped;
    w = (w + 1) % (len + 1);
  }
  return out;
}

// ---------------------------------------------------------------------- envelopes

/** Multiply by straight lines between `[seconds, level]` points (held flat outside them). */
export function shape(buf: Mono, points: readonly (readonly [number, number])[]): Mono {
  let seg = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    while (seg < points.length - 2 && t >= points[seg + 1]![0]) seg++;
    const [t0, v0] = points[seg]!;
    const [t1, v1] = points[Math.min(seg + 1, points.length - 1)]!;
    const u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : t >= t1 ? 1 : 0;
    buf[i]! *= v0 + (v1 - v0) * u;
  }
  return buf;
}

/** A struck or plucked shape: a short linear attack, then an exponential fall (`tau` seconds). */
export function decay(buf: Mono, attack: number, tau: number): Mono {
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    buf[i]! *= t < attack ? t / attack : Math.exp(-(t - attack) / tau);
  }
  return buf;
}

/** A swell: a raised-cosine rise over `attack`, a hold, and a raised-cosine fall over `release`. */
export function swell(buf: Mono, attack: number, release: number): Mono {
  const total = buf.length / SR;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    let g = 1;
    if (t < attack) g = 0.5 - 0.5 * Math.cos((Math.PI * t) / attack);
    else if (t > total - release) g = 0.5 - 0.5 * Math.cos((Math.PI * (total - t)) / release);
    buf[i]! *= g;
  }
  return buf;
}

/** Slow amplitude wobble: `depth` 0..1 at `rate` Hz. */
export function tremolo(buf: Mono, rate: Curve, depth: number, phase = 0): Mono {
  let p = phase;
  for (let i = 0; i < buf.length; i++) {
    buf[i]! *= 1 - depth * (0.5 - 0.5 * Math.cos(TAU * p));
    p += at(rate, i / SR) / SR;
  }
  return buf;
}

// ---------------------------------------------------------------------- filters

export type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

/** A biquad (RBJ cookbook). `freq` may sweep; coefficients are refreshed every 16 samples. */
export function filter(buf: Mono, kind: FilterKind, freq: Curve, q = Math.SQRT1_2): Mono {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a1 = 0;
  let a2 = 0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const fixed = typeof freq === 'number';
  for (let i = 0; i < buf.length; i++) {
    if (i === 0 || (!fixed && (i & 15) === 0)) {
      const f = Math.min(SR * 0.45, Math.max(10, at(freq, i / SR)));
      const w = (TAU * f) / SR;
      const cos = Math.cos(w);
      const alpha = Math.sin(w) / (2 * q);
      const a0 = 1 + alpha;
      if (kind === 'lowpass') {
        b0 = (1 - cos) / 2 / a0;
        b1 = (1 - cos) / a0;
        b2 = b0;
      } else if (kind === 'highpass') {
        b0 = (1 + cos) / 2 / a0;
        b1 = -(1 + cos) / a0;
        b2 = b0;
      } else {
        b0 = alpha / a0;
        b1 = 0;
        b2 = -alpha / a0;
      }
      a1 = (-2 * cos) / a0;
      a2 = (1 - alpha) / a0;
    }
    const x = buf[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

/** Gentle saturation: rounds peaks off the way a warm thing does. `drive` 1 is nearly clean. */
export function saturate(buf: Mono, drive: number): Mono {
  const norm = Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i]! * drive) / norm;
  return buf;
}

// ---------------------------------------------------------------------- mixing

export function gain(buf: Mono, g: number): Mono {
  for (let i = 0; i < buf.length; i++) buf[i]! *= g;
  return buf;
}

/** Add `src` into `dst` at `offset` seconds (clipped to `dst`'s length). */
export function mixInto(dst: Mono, src: Mono, g = 1, offset = 0): Mono {
  const start = Math.round(offset * SR);
  const n = Math.min(src.length, dst.length - start);
  for (let i = Math.max(0, -start); i < n; i++) dst[start + i]! += src[i]! * g;
  return dst;
}

/** Sum layers into a new buffer as long as the longest (or `seconds`). Each is `[buf, gain?, at?]`. */
export function mix(
  layers: readonly (readonly [Mono, number?, number?])[],
  seconds?: number,
): Mono {
  let n = seconds === undefined ? 0 : samples(seconds);
  if (seconds === undefined)
    for (const [b, , o] of layers) n = Math.max(n, b.length + Math.round((o ?? 0) * SR));
  const out = new Float32Array(n);
  for (const [b, g, o] of layers) mixInto(out, b, g ?? 1, o ?? 0);
  return out;
}

/** Place a mono sound in the stereo field, -1 left .. 1 right (equal power). */
export function pan(buf: Mono, position: number): Channels {
  const a = ((Math.min(1, Math.max(-1, position)) + 1) * Math.PI) / 4;
  const l = new Float32Array(buf.length);
  const r = new Float32Array(buf.length);
  const gl = Math.cos(a) * Math.SQRT2;
  const gr = Math.sin(a) * Math.SQRT2;
  for (let i = 0; i < buf.length; i++) {
    l[i] = buf[i]! * gl;
    r[i] = buf[i]! * gr;
  }
  return [l, r];
}

// ---------------------------------------------------------------------- room

export interface RoomOptions {
  /** Seconds for the tail to fall 60 dB. */
  time: number;
  /** Wet level added to the dry sound, 0..1. */
  mix: number;
  /** 0..1: how quickly the tail loses its highs (a warm room is damped). */
  damp?: number;
  /** Extra seconds of silence appended so the tail can ring out. Default `time`. */
  tail?: number;
}

const COMBS = [0.0297, 0.0371, 0.0411, 0.0437];
const ALLPASS = [0.005, 0.0017];

function roomChannel(dry: Mono, opts: RoomOptions, spread: number, n: number): Mono {
  const wet = new Float32Array(n);
  const damp = opts.damp ?? 0.4;
  for (const base of COMBS) {
    const len = Math.round(base * spread * SR);
    const line = new Float32Array(len);
    const fb = 10 ** ((-3 * len) / (SR * opts.time));
    let w = 0;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const y = line[w]!;
      lp += (1 - damp) * (y - lp);
      line[w] = (i < dry.length ? dry[i]! : 0) + lp * fb;
      wet[i]! += y * 0.25;
      w = w + 1 === len ? 0 : w + 1;
    }
  }
  for (const base of ALLPASS) {
    const len = Math.round(base * spread * SR);
    const line = new Float32Array(len);
    let w = 0;
    for (let i = 0; i < n; i++) {
      const delayed = line[w]!;
      const x = wet[i]!;
      const y = delayed - 0.5 * x;
      line[w] = x + 0.5 * y;
      wet[i] = y;
      w = w + 1 === len ? 0 : w + 1;
    }
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (i < dry.length ? dry[i]! : 0) + wet[i]! * opts.mix;
  return out;
}

/** Put a sound in a small room (four damped combs, two allpasses). Always returns stereo. */
export function room(input: Mono | Channels, opts: RoomOptions): Channels {
  const chans = input instanceof Float32Array ? [input, input] : [input[0]!, input[1] ?? input[0]!];
  const n = chans[0]!.length + samples(opts.tail ?? opts.time);
  return [roomChannel(chans[0]!, opts, 1, n), roomChannel(chans[1]!, opts, 1.073, n)];
}

// ---------------------------------------------------------------------- finishing

/** Remove any standing offset with a 20 Hz one-pole highpass (in place). */
export function dcBlock(buf: Mono): Mono {
  const r = 1 - (TAU * 20) / SR;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i]!;
    y1 = x - x1 + r * y1;
    x1 = x;
    buf[i] = y1;
  }
  return buf;
}

export function peak(chans: readonly Float32Array[]): number {
  let p = 0;
  for (const c of chans) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]!));
  return p;
}

/**
 * Turn `seconds + fade` of material into a loop of exactly `seconds` that wraps without a
 * click: the extra tail is folded into the head with an equal-power crossfade.
 */
export function seamless(buf: Mono, seconds: number, fade: number): Mono {
  return foldLoop(buf, samples(seconds), samples(fade));
}

export interface FinishOptions {
  /** Peak level of the finished sound, linear (0.5 is -6 dBFS). */
  level: number;
  /** A loop keeps its edges (it must wrap); a one-shot is faded in and out and trimmed. */
  loop?: boolean;
}

/**
 * The last pass every sound goes through: no DC, the peak set to `level`, and for one-shots
 * the silent tail trimmed and both edges faded so nothing starts or stops with a click.
 */
export function finish(input: Mono | Channels, opts: FinishOptions): Channels {
  let chans: Channels = input instanceof Float32Array ? [input] : input;
  if (!opts.loop) for (const c of chans) dcBlock(c);
  else {
    // A loop cannot be filtered across its seam; remove the offset as a constant instead.
    for (const c of chans) {
      let mean = 0;
      for (let i = 0; i < c.length; i++) mean += c[i]!;
      mean /= c.length;
      for (let i = 0; i < c.length; i++) c[i]! -= mean;
    }
  }
  const level = (): void => {
    const p = peak(chans);
    if (p > 0) for (const c of chans) gain(c, opts.level / p);
  };
  if (opts.loop) {
    level();
    return chans;
  }

  // Trim to the last sample above -66 dB of the peak (plus 20 ms), fade the edges, then level.
  const floor = peak(chans) * 0.0005;
  let last = 0;
  for (const c of chans) {
    for (let i = c.length - 1; i > last; i--) {
      if (Math.abs(c[i]!) > floor) {
        last = i;
        break;
      }
    }
  }
  const n = Math.min(chans[0]!.length, last + samples(0.02));
  chans = chans.map((c) => c.slice(0, n));
  const fadeIn = Math.min(n >> 1, samples(0.002));
  const fadeOut = Math.min(n >> 1, samples(0.015));
  for (const c of chans) {
    for (let i = 0; i < fadeIn; i++) c[i]! *= i / fadeIn;
    for (let i = 0; i < fadeOut; i++) c[n - 1 - i]! *= i / fadeOut;
  }
  level();
  return chans;
}

// ---------------------------------------------------------------------- measuring

export interface SoundMetrics {
  seconds: number;
  /** Peak, linear and in dBFS. */
  peak: number;
  peakDb: number;
  /** RMS over the whole sound, dBFS. */
  rmsDb: number;
  /** Mean sample value (standing offset). */
  dc: number;
  /** Size of the first and last sample (a one-shot should start and end at silence). */
  first: number;
  last: number;
  /** Largest jump between neighbouring samples anywhere inside the sound. */
  maxStep: number;
  /** The jump from the last sample back to the first (what a loop plays at its seam). */
  seamStep: number;
  /** True if any sample is NaN or infinite. */
  bad: boolean;
}

export function measure(chans: readonly Float32Array[]): SoundMetrics {
  let pk = 0;
  let sum = 0;
  let sq = 0;
  let maxStep = 0;
  let seamStep = 0;
  let first = 0;
  let last = 0;
  let bad = false;
  let count = 0;
  for (const c of chans) {
    const n = c.length;
    for (let i = 0; i < n; i++) {
      const v = c[i]!;
      if (!Number.isFinite(v)) bad = true;
      pk = Math.max(pk, Math.abs(v));
      sum += v;
      sq += v * v;
      if (i > 0) maxStep = Math.max(maxStep, Math.abs(v - c[i - 1]!));
    }
    count += n;
    first = Math.max(first, Math.abs(c[0]!));
    last = Math.max(last, Math.abs(c[n - 1]!));
    seamStep = Math.max(seamStep, Math.abs(c[0]! - c[n - 1]!));
  }
  const db = (g: number) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
  return {
    seconds: chans[0]!.length / SR,
    peak: pk,
    peakDb: db(pk),
    rmsDb: db(Math.sqrt(sq / Math.max(1, count))),
    dc: sum / Math.max(1, count),
    first,
    last,
    maxStep,
    seamStep,
    bad,
  };
}
