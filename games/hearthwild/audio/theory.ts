/**
 * Notes, scales and the one tune the whole game is built on.
 *
 * The home theme is a slow lullaby in three-time on a pentatonic scale. Every mood plays the
 * same degrees: warm moods on the major pentatonic, cold ones on the minor, so the blight
 * sounds like home with the colour taken out of it. Pure data and arithmetic.
 */

export const midiToFreq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Playback-rate multiplier that moves a sample by `semis` semitones (plus `cents`). */
export const rateFor = (semis: number, cents = 0): number => 2 ** ((semis + cents / 100) / 12);

/** D above middle C: the tonic every mood shares, so beds and tunes always agree. */
export const HOME_ROOT = 62;

export const SCALES = {
  /** Warm: D E F# A B. */
  major: [0, 2, 4, 7, 9],
  /** Cold: D F G A C. The same five steps of the tune, darker. */
  minor: [0, 3, 5, 7, 10],
} as const;
export type ScaleId = keyof typeof SCALES;

/** Scale degree to MIDI note. Degrees run on past the scale into higher and lower octaves. */
export function degreeToMidi(root: number, scale: ScaleId, degree: number): number {
  const steps = SCALES[scale];
  const n = steps.length;
  const octave = Math.floor(degree / n);
  return root + octave * 12 + steps[degree - octave * n]!;
}

export const BEATS_PER_BAR = 3;
/** The theme is eight bars: a question (bars 0-3) and its answer (bars 4-7). */
export const THEME_BARS = 8;

export interface ThemeNote {
  /** Bar within the theme, 0..7. */
  bar: number;
  /** Beat within the bar, 0..2. */
  beat: number;
  /** Scale degree (0 is the tonic). */
  degree: number;
  /** Length in beats. */
  beats: number;
}

const n = (bar: number, beat: number, degree: number, beats: number): ThemeNote => ({
  bar,
  beat,
  degree,
  beats,
});

/** The home theme. Rises a little, settles; rises a little further, comes home. */
export const THEME: readonly ThemeNote[] = [
  n(0, 0, 2, 2),
  n(0, 2, 3, 1),
  n(1, 0, 4, 2),
  n(1, 2, 3, 1),
  n(2, 0, 2, 1),
  n(2, 1, 1, 1),
  n(2, 2, 0, 1),
  n(3, 0, 1, 3),
  n(4, 0, 2, 2),
  n(4, 2, 3, 1),
  n(5, 0, 5, 2),
  n(5, 2, 4, 1),
  n(6, 0, 3, 1),
  n(6, 1, 2, 1),
  n(6, 2, 1, 1),
  n(7, 0, 0, 3),
];

/** The bass degree under each bar of the theme (0 is the tonic; negatives lie below it). */
export const THEME_BASS: readonly number[] = [0, 0, -1, -2, 0, -1, -2, 0];

/** Notes of the theme that start in `bar` (0..7). */
export function themeBar(bar: number): ThemeNote[] {
  return THEME.filter((t) => t.bar === bar);
}

/** Seconds per beat. */
export const beatSeconds = (bpm: number): number => 60 / bpm;
/** Seconds per bar. */
export const barSeconds = (bpm: number): number => (60 / bpm) * BEATS_PER_BAR;

/**
 * Which rendered sample to use for a note, and how far to bend it: the nearest of `bases`
 * (MIDI notes a sample exists at), so no sample is ever stretched far from its own pitch.
 */
export function nearestBase(
  midi: number,
  bases: readonly number[],
): { base: number; semis: number } {
  let base = bases[0]!;
  for (const b of bases) if (Math.abs(midi - b) < Math.abs(midi - base)) base = b;
  return { base, semis: midi - base };
}

/** A small, fast, seeded hash to 0..1: the same inputs always give the same number. */
export function hash01(a: number, b = 0, c = 0): number {
  let h = 0x9e3779b9;
  for (const x of [a, b, c]) {
    h = Math.imul(h ^ (x | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}
