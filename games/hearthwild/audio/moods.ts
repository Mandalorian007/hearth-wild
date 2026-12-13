/**
 * The music moods and the planner that writes each bar.
 *
 * One tune (see `theory.ts`), fifteen ways of playing it: nine for the book and the hearth,
 * and one for each region of the road, each in its own key, at its own pace, in its own voice. `planBar` is pure: the same mood, bar
 * number and seed always give the same notes, so it is unit-tested and the tests can mix
 * minutes of any mood offline. The director (`music.ts`) only turns its notes into voices.
 *
 * A mood never repeats exactly: every eight-bar phrase rolls whether the tune is stated,
 * wandered around, or left out so the accompaniment can breathe, and the small notes
 * underneath are rolled per bar.
 */
import type { DestinationId, RegionId } from '../rules/types';
import { type BedName, INSTRUMENTS, type InstrumentId } from './bank';
import {
  BEATS_PER_BAR,
  degreeToMidi,
  HOME_ROOT,
  hash01,
  type ScaleId,
  THEME_BARS,
  THEME_BASS,
  themeBar,
} from './theory';

export const MOODS = [
  'title',
  'hearthDay',
  'hearthNight',
  'blight',
  'warden',
  'meadow',
  'finale',
  'endingWarm',
  'endingCold',
  // the road, one for each region (the same ids as `REGIONS`)
  'highDraught',
  'greenwake',
  'lowFens',
  'shalefall',
  'cinderSteps',
  'stormfield',
] as const;
export type Mood = (typeof MOODS)[number];

/** The moods of the road, in road order. */
export const REGION_MOODS = [
  'highDraught',
  'greenwake',
  'lowFens',
  'shalefall',
  'cinderSteps',
  'stormfield',
] as const satisfies readonly RegionId[];

/**
 * The mood for the glades of a place on the road: each region has its own, and the Ringworks
 * (where all six rings are) plays the plain blight. A Warden's ground plays `warden`, the last
 * ground `finale`, as before.
 */
export const regionMood = (destination: DestinationId): Mood =>
  destination === 'ringworks' ? 'blight' : destination;

export interface MoodDef {
  /** Beats a minute; a bar is three beats. */
  bpm: number;
  /**
   * The key, in semitones from home (D). The tune, the notes under it and the bed all move
   * together. Home and the book stay in D; each region of the road is somewhere else.
   */
  key?: number;
  scale: ScaleId;
  bed: BedName;
  /** Bed loop gain, 0..1. */
  bedGain: number;
  /** The voice that carries the tune, how loud, and its octave shift in semitones. */
  lead: InstrumentId;
  leadGain: number;
  leadShift: number;
  /** Chance that a phrase states the tune (the first phrase of a mood always does). */
  theme: number;
  /** Of the phrases that do not state it, the share that wander near it instead of resting. */
  wander: number;
  /** The tune stops before it resolves (the cold ending never comes home). */
  unresolved?: boolean;
  /** A second voice that answers each tune note an octave up, late and quiet. */
  echo?: { inst: InstrumentId; gain: number; chance: number };
  /** Small notes under the tune: chance per half-beat. */
  arp?: { inst: InstrumentId; gain: number; chance: number };
  /** A low note on the first beat of every `every`th bar. */
  bass?: { inst: InstrumentId; gain: number; every: number };
  /** A steady pulse: beats within the bar, and the chance each one sounds. */
  pulse?: { inst: InstrumentId; gain: number; beats: readonly number[]; chance: number };
  /** Random detune per note, in cents either way. Cold moods are a little out of tune. */
  detune: number;
  /** Random lateness per note, in beats. A person playing, not a clock. */
  loose: number;
}

export const MOOD_DEFS: Readonly<Record<Mood, MoodDef>> = {
  /** The cover of the book: the tune alone on bells, unhurried. */
  title: {
    bpm: 60,
    scale: 'major',
    bed: 'bedWarm',
    bedGain: 0.44,
    lead: 'bell',
    leadGain: 0.46,
    leadShift: 0,
    theme: 0.7,
    wander: 0.5,
    arp: { inst: 'pluck', gain: 0.22, chance: 0.22 },
    bass: { inst: 'bell', gain: 0.3, every: 2 },
    detune: 3,
    loose: 0.02,
  },
  /** Home by day: the tune on the string, busy small notes, a knock of work now and then. */
  hearthDay: {
    bpm: 72,
    scale: 'major',
    bed: 'bedWarm',
    bedGain: 0.42,
    lead: 'pluck',
    leadGain: 0.6,
    leadShift: 0,
    theme: 0.55,
    wander: 0.6,
    echo: { inst: 'bell', gain: 0.2, chance: 0.35 },
    arp: { inst: 'pluck', gain: 0.26, chance: 0.5 },
    bass: { inst: 'pluck', gain: 0.42, every: 1 },
    pulse: { inst: 'knock', gain: 0.1, beats: [1, 2], chance: 0.18 },
    detune: 4,
    loose: 0.025,
  },
  /** Home by night: the same tune thinned out, low and slow, mostly bed and bell. */
  hearthNight: {
    bpm: 54,
    scale: 'major',
    bed: 'bedWarm',
    bedGain: 0.36,
    lead: 'bell',
    leadGain: 0.38,
    leadShift: -12,
    theme: 0.4,
    wander: 0.35,
    arp: { inst: 'pluck', gain: 0.18, chance: 0.12 },
    bass: { inst: 'bell', gain: 0.26, every: 4 },
    detune: 3,
    loose: 0.03,
  },
  /** The blight: the tune in the minor, on glass, sparse and a little out of tune. */
  blight: {
    bpm: 50,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.62,
    lead: 'glass',
    leadGain: 0.56,
    leadShift: 0,
    theme: 0.4,
    wander: 0.4,
    arp: { inst: 'glass', gain: 0.16, chance: 0.08 },
    bass: { inst: 'bell', gain: 0.24, every: 4 },
    detune: 22,
    loose: 0.05,
  },
  /** A Warden: the minor tune driven by a slow drum. Heavy and sad, not a villain's march. */
  warden: {
    bpm: 92,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.58,
    lead: 'glass',
    leadGain: 0.52,
    leadShift: 0,
    theme: 0.6,
    wander: 0.8,
    echo: { inst: 'bell', gain: 0.22, chance: 0.4 },
    arp: { inst: 'pluck', gain: 0.24, chance: 0.42 },
    bass: { inst: 'bell', gain: 0.34, every: 1 },
    pulse: { inst: 'thump', gain: 0.5, beats: [0, 1.5, 2], chance: 0.85 },
    detune: 14,
    loose: 0.015,
  },
  /** The meadow where a keeper waits: almost nothing. Held breath and a few soft notes. */
  meadow: {
    bpm: 58,
    scale: 'major',
    bed: 'bedAir',
    bedGain: 0.6,
    lead: 'pluck',
    leadGain: 0.42,
    leadShift: 12,
    theme: 0.3,
    wander: 0.5,
    arp: { inst: 'pluck', gain: 0.16, chance: 0.1 },
    detune: 4,
    loose: 0.04,
  },
  /** The Ringworks: both voices at once, the cold tune and the warm string under it. */
  finale: {
    bpm: 84,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.6,
    lead: 'glass',
    leadGain: 0.56,
    leadShift: 0,
    theme: 0.7,
    wander: 0.8,
    echo: { inst: 'pluck', gain: 0.3, chance: 0.7 },
    arp: { inst: 'pluck', gain: 0.26, chance: 0.5 },
    bass: { inst: 'bell', gain: 0.36, every: 1 },
    pulse: { inst: 'thump', gain: 0.42, beats: [0, 2], chance: 0.8 },
    detune: 10,
    loose: 0.015,
  },
  /** The warm ending: everything home at once, the tune sung twice over. */
  endingWarm: {
    bpm: 66,
    scale: 'major',
    bed: 'bedWarm',
    bedGain: 0.5,
    lead: 'pluck',
    leadGain: 0.6,
    leadShift: 0,
    theme: 0.85,
    wander: 1,
    echo: { inst: 'bell', gain: 0.3, chance: 0.8 },
    arp: { inst: 'pluck', gain: 0.24, chance: 0.45 },
    bass: { inst: 'bell', gain: 0.36, every: 1 },
    detune: 3,
    loose: 0.02,
  },
  /** The cold ending: the tune alone on glass, very slow, stopping before it comes home. */
  endingCold: {
    bpm: 44,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.6,
    lead: 'glass',
    leadGain: 0.5,
    leadShift: 0,
    theme: 0.6,
    wander: 0.5,
    unresolved: true,
    arp: { inst: 'glass', gain: 0.12, chance: 0.07 },
    bass: { inst: 'bell', gain: 0.22, every: 4 },
    detune: 26,
    loose: 0.06,
  },

  // ------------------------------------------------------------------ the road
  // Every region is the blight (the minor tune on glass over the cold bed), and each is its
  // own place: a key no other has, its own pace, and its stolen element in the playing.

  /** Wind, in E: the tune high and thin, almost nothing under it. Fast air, slow notes. */
  highDraught: {
    bpm: 58,
    key: 2,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.58,
    lead: 'glass',
    leadGain: 0.5,
    leadShift: 12,
    theme: 0.45,
    wander: 0.5,
    arp: { inst: 'glass', gain: 0.14, chance: 0.1 },
    detune: 20,
    loose: 0.06,
  },
  /** Leaf, in C: plucked roots creeping under the glass, a knock of wood now and then. */
  greenwake: {
    bpm: 64,
    key: -2,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.6,
    lead: 'glass',
    leadGain: 0.54,
    leadShift: 0,
    theme: 0.45,
    wander: 0.5,
    arp: { inst: 'pluck', gain: 0.22, chance: 0.32 },
    bass: { inst: 'bell', gain: 0.24, every: 2 },
    pulse: { inst: 'knock', gain: 0.12, beats: [1, 2], chance: 0.3 },
    detune: 16,
    loose: 0.04,
  },
  /** Water, in E flat (a half step off home): the slowest, each note answered by a drip above. */
  lowFens: {
    bpm: 46,
    key: 1,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.62,
    lead: 'glass',
    leadGain: 0.54,
    leadShift: 0,
    theme: 0.4,
    wander: 0.45,
    echo: { inst: 'bell', gain: 0.2, chance: 0.6 },
    arp: { inst: 'bell', gain: 0.13, chance: 0.1 },
    bass: { inst: 'bell', gain: 0.26, every: 2 },
    detune: 24,
    loose: 0.06,
  },
  /** Stone, in G: the lowest, a slow heavy step on every bar and a bell under it. */
  shalefall: {
    bpm: 50,
    key: -7,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.6,
    lead: 'glass',
    leadGain: 0.56,
    leadShift: 0,
    theme: 0.45,
    wander: 0.4,
    arp: { inst: 'glass', gain: 0.14, chance: 0.1 },
    bass: { inst: 'bell', gain: 0.3, every: 1 },
    pulse: { inst: 'thump', gain: 0.4, beats: [0], chance: 0.9 },
    detune: 12,
    loose: 0.02,
  },
  /** Fire, in F: restless small notes that never settle, ticking off the beat. */
  cinderSteps: {
    bpm: 76,
    key: 3,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.58,
    lead: 'glass',
    leadGain: 0.54,
    leadShift: 0,
    theme: 0.5,
    wander: 0.6,
    arp: { inst: 'pluck', gain: 0.22, chance: 0.62 },
    bass: { inst: 'bell', gain: 0.26, every: 2 },
    pulse: { inst: 'knock', gain: 0.1, beats: [0.5, 1.5, 2.5], chance: 0.5 },
    detune: 14,
    loose: 0.03,
  },
  /** Spark, in A: the quickest, the tune high with glass glittering under it, badly in tune. */
  stormfield: {
    bpm: 88,
    key: -5,
    scale: 'minor',
    bed: 'bedCold',
    bedGain: 0.58,
    lead: 'glass',
    leadGain: 0.5,
    leadShift: 12,
    theme: 0.5,
    wander: 0.7,
    arp: { inst: 'glass', gain: 0.14, chance: 0.24 },
    bass: { inst: 'bell', gain: 0.26, every: 2 },
    pulse: { inst: 'thump', gain: 0.3, beats: [0], chance: 0.5 },
    detune: 26,
    loose: 0.05,
  },
};

export interface NoteEvent {
  /** Beats from the start of the bar. May run a little past the bar (a late note). */
  beat: number;
  inst: InstrumentId;
  midi: number;
  /** Fine tuning in cents. */
  cents: number;
  /** Voice gain, 0..1. */
  gain: number;
  /** -1 left .. 1 right. */
  pan: number;
}

export type PhraseKind = 'theme' | 'wander' | 'rest';

/** What the eight-bar phrase containing `bar` does with the tune. */
export function phraseKind(mood: Mood, bar: number, seed: number): PhraseKind {
  const def = MOOD_DEFS[mood];
  const phrase = Math.floor(bar / THEME_BARS);
  if (phrase === 0) return 'theme';
  const roll = hash01(seed, phrase, 11);
  if (roll < def.theme) return 'theme';
  // Never leave the tune out twice running where the last phrase was already bare.
  const rest = hash01(seed, phrase, 12) >= def.wander;
  if (rest && phrase > 1 && phraseKindRaw(def, phrase - 1, seed) === 'rest') return 'wander';
  return rest ? 'rest' : 'wander';
}

function phraseKindRaw(def: MoodDef, phrase: number, seed: number): PhraseKind {
  if (phrase === 0 || hash01(seed, phrase, 11) < def.theme) return 'theme';
  return hash01(seed, phrase, 12) >= def.wander ? 'rest' : 'wander';
}

/** Chord tones over a bass degree, as scale degrees: root, the step two above, the step four above. */
const CHORD = [0, 2, 4, 5, 7] as const;
/** The shape the small notes trace through the chord, one per half-beat. */
const ARP_SHAPE = [0, 2, 1, 3, 2, 1] as const;

/** Move a note by octaves until it lies within what the instrument is sampled for. */
export function fitRange(inst: InstrumentId, midi: number): number {
  const bases = INSTRUMENTS[inst];
  const lo = bases[0] - 3;
  const hi = bases[bases.length - 1]! + 3;
  let m = midi;
  while (m > hi) m -= 12;
  while (m < lo) m += 12;
  return m;
}

/** Fold a degree into the tune's own range (the tonic to the tonic above). */
const nearTune = (degree: number): number => {
  let d = degree;
  while (d < 0) d += 5;
  while (d > 5) d -= 5;
  return d;
};

/**
 * The notes of one bar. Pure and deterministic in (mood, bar, seed).
 * `bar` counts from 0 when the mood starts.
 */
export function planBar(mood: Mood, bar: number, seed = 1): NoteEvent[] {
  const def = MOOD_DEFS[mood];
  const out: NoteEvent[] = [];
  const phrase = Math.floor(bar / THEME_BARS);
  const barIn = bar - phrase * THEME_BARS;
  const kind = phraseKind(mood, bar, seed);
  const bassDegree = THEME_BASS[barIn]!;
  let k = 0;
  const roll = () => hash01(seed, bar, 100 + k++);
  const push = (
    beat: number,
    inst: InstrumentId,
    midi: number,
    gain: number,
    pan: number,
  ): void => {
    out.push({
      beat: beat + roll() * def.loose,
      inst,
      midi: fitRange(inst, midi),
      cents: (roll() * 2 - 1) * def.detune,
      gain: gain * (0.85 + 0.15 * roll()),
      pan,
    });
  };
  const home = HOME_ROOT + (def.key ?? 0);
  const leadRoot = home + def.leadShift;

  // --- the tune
  if (kind === 'theme') {
    // Some statements go up an octave, some are sung softer: the same tune, another day.
    // (Only where the whole tune still fits the voice an octave up: a folded note breaks it.)
    const bases = INSTRUMENTS[def.lead];
    const room = degreeToMidi(leadRoot + 12, def.scale, 5) <= bases[bases.length - 1]! + 3;
    const lift =
      phrase > 0 && hash01(seed, phrase, 13) < 0.25 && def.leadShift <= 0 && room ? 12 : 0;
    const soft = phrase > 0 && hash01(seed, phrase, 14) < 0.3 ? 0.8 : 1;
    for (const note of themeBar(barIn)) {
      if (def.unresolved && barIn >= 6) break;
      const midi = degreeToMidi(leadRoot + lift, def.scale, note.degree);
      push(note.beat, def.lead, midi, def.leadGain * soft * (note.beat === 0 ? 1 : 0.88), -0.1);
      if (def.echo && roll() < def.echo.chance) {
        push(note.beat + 0.5, def.echo.inst, midi + 12, def.echo.gain, 0.35);
      }
    }
  } else if (kind === 'wander') {
    // One or two notes a bar, close to the harmony, never the tune itself.
    const first = roll() < 0.75;
    if (first) {
      const degree = nearTune(bassDegree + CHORD[Math.floor(roll() * 4)]!);
      push(
        roll() < 0.6 ? 0 : 1,
        def.lead,
        degreeToMidi(leadRoot, def.scale, degree),
        def.leadGain * 0.75,
        -0.1,
      );
    }
    if (roll() < 0.35) {
      const degree = nearTune(bassDegree + CHORD[Math.floor(roll() * 5)]!);
      push(2, def.lead, degreeToMidi(leadRoot, def.scale, degree), def.leadGain * 0.6, 0.15);
    }
  }

  // --- the small notes underneath
  if (def.arp) {
    const thin = kind === 'rest' ? 1.25 : 1;
    for (let slot = 0; slot < BEATS_PER_BAR * 2; slot++) {
      if (roll() >= def.arp.chance * thin) continue;
      const tone = CHORD[ARP_SHAPE[(slot + (bar & 1)) % ARP_SHAPE.length]!]!;
      const midi = degreeToMidi(home - 12, def.scale, bassDegree + tone + (roll() < 0.2 ? 5 : 0));
      push(
        slot / 2,
        def.arp.inst,
        midi,
        def.arp.gain * (slot % 2 === 0 ? 1 : 0.8),
        slot % 2 === 0 ? 0.3 : -0.35,
      );
    }
  }

  // --- the low note
  if (def.bass && bar % def.bass.every === 0) {
    push(0, def.bass.inst, degreeToMidi(home - 24, def.scale, bassDegree + 5), def.bass.gain, 0);
  }

  // --- the pulse
  if (def.pulse) {
    for (const beat of def.pulse.beats) {
      if (roll() >= def.pulse.chance) continue;
      const base = def.pulse.inst === 'thump' ? 38 : 62;
      push(
        beat,
        def.pulse.inst,
        base,
        def.pulse.gain * (beat === 0 ? 1 : 0.7),
        beat === 0 ? 0 : 0.2,
      );
    }
  }

  return out;
}

/** A short, stable description of a bar, for comparing bars in tests. */
export function barSignature(notes: readonly NoteEvent[]): string {
  return notes.map((e) => `${e.inst}${e.midi}@${Math.round(e.beat * 2) / 2}`).join(' ');
}
