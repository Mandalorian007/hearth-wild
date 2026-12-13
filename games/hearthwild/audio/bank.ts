/**
 * Every sound in the game, as a recipe: plain functions that build samples with `synth.ts`.
 *
 * Warm sounds are home: soft plucks, wooden knocks, hearth crackle, low bells.
 * Cold sounds are harm: glassy, breathy, detuned.
 *
 * Recipes are pure and deterministic, so the tests render the whole bank in Node and measure
 * each sound (peak, standing offset, clicks at the edges and at loop seams).
 */
import { loopSafeFreq } from '@thunderclap-engine/engine/audio';
import { BLESSINGS, type BlessingId } from '../rules/types';
import {
  type Channels,
  crackle,
  decay,
  filter,
  finish,
  fm,
  type Mono,
  mix,
  noise,
  osc,
  pan,
  pluckString,
  room,
  SAMPLE_RATE,
  saturate,
  seamless,
  shape,
  swell,
  tremolo,
} from './synth';
import { midiToFreq } from './theory';

// ---------------------------------------------------------------------- names

/** One-shot game sounds on the `sfx` bus. */
export const GAME_SFX = [
  // the lantern-bearer
  'strike1',
  'strike2',
  'strike3',
  'sidestep',
  'hurt',
  'fall',
  'eat',
  'tonic',
  'flameLow',
  'berryTimed',
  // the Hollows
  'hit',
  'broken',
  'lightReturned',
  'telegraph',
  'telegraphLand',
  'stageClear',
  'wardenFreed',
  // the hearth
  'buildKnock',
  'buildDone',
  // you got something (ui/moment.ts): one motif, three sizes
  'gotSmall',
  'gotMedium',
  'gotLarge',
  'gather',
  'gatherDone',
  'haulDrop',
  'supper',
  'lampsOn',
  'rankUp',
  // the road's own ground (the warn of a thing; what lands is a blessing's element voice)
  'roadGrit',
  'roadHiss',
  'roadClank',
  // befriending
  'curious',
  'trustUp',
  'trustDown',
  'startle',
  'befriended',
] as const;

/** One-shot interface sounds on the `ui` bus. */
export const UI_SFX = ['pageTurn', 'chip', 'confirm', 'deny', 'move'] as const;

/** Every name `sfx()` accepts: game sounds, one per blessing, and the interface sounds. */
export const SFX_NAMES = [...GAME_SFX, ...BLESSINGS, ...UI_SFX] as const;
export type SfxName = (typeof GAME_SFX)[number] | BlessingId | (typeof UI_SFX)[number];

/** Looping sounds the game starts and stops (`ambience()` and the trust hum). */
export const LOOP_NAMES = ['hearthCrackle', 'blightWind', 'trustHum'] as const;
export type LoopName = (typeof LOOP_NAMES)[number];

/** The slow beds under the music. */
export const BED_NAMES = ['bedWarm', 'bedCold', 'bedAir'] as const;
export type BedName = (typeof BED_NAMES)[number];

/** The instruments the tunes are played on, and the pitches (MIDI) each is sampled at. */
export const INSTRUMENTS = {
  /** Soft plucked string: the voice of home. */
  pluck: [45, 52, 59, 66, 73, 80, 87],
  /** Low warm bell. */
  bell: [38, 45, 52, 59, 66, 73, 80, 87],
  /** Glassy, breathy, a little out of tune: the voice of the blight. */
  glass: [50, 57, 64, 71, 78, 85],
  /** A soft low drum (unpitched; played near its own pitch). */
  thump: [38],
  /** A wooden knock, as a quiet pulse. */
  knock: [62],
} as const;
export type InstrumentId = keyof typeof INSTRUMENTS;
export const INSTRUMENT_IDS = Object.keys(INSTRUMENTS) as InstrumentId[];

export type NoteName = `note.${InstrumentId}.${number}`;
export const noteName = (inst: InstrumentId, base: number): NoteName => `note.${inst}.${base}`;
export const NOTE_NAMES: NoteName[] = INSTRUMENT_IDS.flatMap((inst) =>
  INSTRUMENTS[inst].map((base) => noteName(inst, base)),
);

export type SoundName = SfxName | LoopName | BedName | NoteName;
export const SOUND_NAMES: SoundName[] = [...SFX_NAMES, ...LOOP_NAMES, ...BED_NAMES, ...NOTE_NAMES];

export type BusName = 'music' | 'sfx' | 'ui';

export interface Recipe {
  bus: BusName;
  /** Peak of the finished sound, linear. Game sounds stay at or under 0.5 (-6 dBFS). */
  level: number;
  loop?: boolean;
  /** How many may sound at once (older ones are let go). */
  maxVoices?: number;
  /** Random pitch spread per play, in cents, so repeats do not sound stamped out. */
  vary?: number;
  /** Least seconds between two plays; a play inside the gap is dropped (`sfx` in `index.ts`). */
  minGap?: number;
  render(): Mono | Channels;
}

/** Loudest a game or interface sound may peak: -6 dBFS. */
export const SFX_CEILING = 0.5;
/** Loudest a single music sample or bed may peak. The mix of them is tested to stay under sfx. */
export const MUSIC_CEILING = 0.22;

// ---------------------------------------------------------------------- building blocks

const hz = midiToFreq;

/** A wooden knock: a short sine body that drops in pitch, an overtone, and a tick of noise. */
function wood(freq: number, seed = 1, len = 0.22, tau = 0.045): Mono {
  const body = decay(
    osc(len, 'sine', (t) => freq * (1 + 0.5 * Math.exp(-t / 0.006))),
    0.001,
    tau,
  );
  const over = decay(osc(len, 'sine', freq * 2.76), 0.001, tau * 0.4);
  const tick = decay(filter(noise(len, seed), 'bandpass', freq * 3.2, 1.2), 0.0005, 0.005);
  return mix([
    [body, 1],
    [over, 0.28],
    [tick, 0.45],
  ]);
}

/** A warm bell: a fundamental, a soft FM shimmer that fades faster than the note, a hum below. */
function bell(freq: number, len: number, tau: number): Mono {
  const tone = decay(
    fm(len, freq, 3.5, (t) => 1.6 * Math.exp(-t / (tau * 0.35))),
    0.004,
    tau,
  );
  const fund = decay(osc(len, 'sine', freq), 0.006, tau * 1.3);
  const hum = decay(osc(len, 'sine', freq * 0.5), 0.02, tau * 1.6);
  return mix([
    [tone, 0.5],
    [fund, 0.8],
    [hum, 0.3],
  ]);
}

/** Glass: two inharmonic FM tones a few cents apart, and a little breath. */
function glass(freq: number, len: number, tau: number, seed = 3, detuneCents = 14): Mono {
  const off = 2 ** (detuneCents / 1200);
  const a = decay(
    fm(len, freq, 2.76, (t) => 1.1 * Math.exp(-t / (tau * 0.5))),
    0.012,
    tau,
  );
  const b = decay(
    fm(len, freq * off, 2.76, (t) => 0.9 * Math.exp(-t / (tau * 0.5))),
    0.02,
    tau * 0.9,
  );
  const breath = decay(
    filter(noise(len, seed, 'pink'), 'bandpass', Math.min(9000, freq * 2), 3),
    0.03,
    tau * 0.5,
  );
  return filter(
    mix([
      [a, 0.6],
      [b, 0.5],
      [breath, 0.5],
    ]),
    'highpass',
    Math.max(120, freq * 0.6),
  );
}

/** A soft pluck: the string, rounded off so it never twangs. */
function pluck(freq: number, len: number, ring = 1.4, bright = 0.45, seed = 7): Mono {
  const s = pluckString(len, freq, { ring, bright, seed });
  return filter(s, 'lowpass', Math.min(9000, 900 + freq * 5), 0.6);
}

/** Moving air: noise through a band that sweeps along `centre`. */
function whoosh(
  len: number,
  centre: (t: number) => number,
  seed: number,
  q = 1.1,
  color: 'white' | 'pink' = 'pink',
): Mono {
  return filter(noise(len, seed, color), 'bandpass', centre, q);
}

/** A sweep that goes `from` to `to` exponentially over `len` seconds. */
const glide = (from: number, to: number, len: number) => (t: number) =>
  from * (to / from) ** Math.min(1, t / len);

/** A sweep that rises to `top` at `peakAt` (0..1 of `len`) and falls back to `end`. */
const arc =
  (start: number, top: number, end: number, len: number, peakAt = 0.4) =>
  (t: number) => {
    const u = Math.min(1, t / len);
    return u < peakAt
      ? start * (top / start) ** (u / peakAt)
      : top * (end / top) ** ((u - peakAt) / (1 - peakAt));
  };

/** A few notes one after another, each rendered by `voice`. `[midi, at seconds, gain?]`. */
function phrase(
  notes: readonly (readonly [number, number, number?])[],
  voice: (freq: number, i: number) => Mono,
): Mono {
  return mix(notes.map(([midi, at, g], i) => [voice(hz(midi), i), g ?? 1, at] as const));
}

const SMALL_ROOM = { time: 0.5, mix: 0.18, damp: 0.5, tail: 0.35 };
const WARM_ROOM = { time: 1.1, mix: 0.22, damp: 0.55, tail: 0.9 };
const COLD_ROOM = { time: 1.6, mix: 0.3, damp: 0.15, tail: 1.2 };

// ---------------------------------------------------------------------- game sounds

/** A swing of the lantern staff: air, then a small warm wooden note. The third lands heavier. */
function strike(step: 0 | 1 | 2): Mono {
  const len = step === 2 ? 0.3 : 0.2;
  const top = 1500 + step * 350;
  const air = swell(whoosh(len, arc(500, top, 700, len, 0.35), 11 + step, 1.3), 0.03, len * 0.6);
  const tick = wood(330 * 2 ** (step / 6), 21 + step, 0.18, 0.03);
  const layers: [Mono, number, number][] = [
    [air, 1, 0],
    [tick, 0.5, 0.045],
  ];
  if (step === 2)
    layers.push([decay(osc(0.28, 'sine', glide(150, 70, 0.2)), 0.002, 0.07), 0.9, 0.05]);
  return mix(layers);
}

const SFX: Record<SfxName, Recipe> = {
  strike1: { bus: 'sfx', level: 0.34, vary: 40, maxVoices: 3, render: () => strike(0) },
  strike2: { bus: 'sfx', level: 0.36, vary: 40, maxVoices: 3, render: () => strike(1) },
  strike3: { bus: 'sfx', level: 0.42, vary: 30, maxVoices: 3, render: () => strike(2) },

  sidestep: {
    bus: 'sfx',
    level: 0.26,
    vary: 60,
    maxVoices: 2,
    render: () => swell(whoosh(0.18, arc(700, 2200, 900, 0.18, 0.3), 31, 0.9), 0.02, 0.12),
  },

  /** A dull knock on the lantern and a small falling third: it stings, it does not scold. */
  hurt: {
    bus: 'sfx',
    level: 0.44,
    vary: 30,
    maxVoices: 2,
    render: () =>
      mix([
        [decay(osc(0.3, 'sine', glide(190, 80, 0.12)), 0.002, 0.06), 0.8, 0],
        [decay(osc(0.2, 'sine', glide(520, 300, 0.08)), 0.002, 0.03), 0.35, 0],
        [decay(filter(noise(0.1, 41), 'lowpass', 900), 0.001, 0.015), 0.6, 0],
        [pluck(hz(66), 0.35, 0.5, 0.3, 42), 1.3, 0.02],
        [pluck(hz(62), 0.4, 0.6, 0.25, 43), 1.1, 0.11],
      ]),
  },

  /** The lantern gutters: three plucks stepping down into a low bell. Sad, not harsh. */
  fall: {
    bus: 'sfx',
    level: 0.32,
    render: () =>
      room(
        mix([
          [
            phrase(
              [
                [69, 0, 0.8],
                [66, 0.32, 0.7],
                [62, 0.66, 0.65],
              ],
              (f, i) => pluck(f, 1.2, 1.1, 0.3, 50 + i),
            ),
            0.8,
          ],
          [bell(hz(50), 2.2, 0.8), 0.55, 1.0],
          [
            swell(filter(noise(1.4, 55, 'brown'), 'lowpass', glide(900, 200, 1.4)), 0.2, 1.1),
            0.25,
            0,
          ],
        ]),
        WARM_ROOM,
      ),
  },

  /** Two soft bites. */
  eat: {
    bus: 'sfx',
    level: 0.44,
    vary: 50,
    render: () => {
      const bite = (seed: number) =>
        shape(filter(crackle(0.11, 900, seed, 0.003), 'lowpass', 2600), [
          [0, 0],
          [0.01, 1],
          [0.06, 0.6],
          [0.11, 0],
        ]);
      return mix([
        [bite(61), 1, 0],
        [bite(62), 0.85, 0.16],
        [decay(osc(0.08, 'sine', glide(260, 380, 0.06)), 0.004, 0.025), 0.35, 0.29],
      ]);
    },
  },

  /** A cork, a swallow, a small warm glow. */
  tonic: {
    bus: 'sfx',
    level: 0.34,
    render: () =>
      room(
        mix([
          [decay(osc(0.08, 'sine', glide(500, 900, 0.03)), 0.001, 0.02), 0.7, 0],
          [decay(osc(0.1, 'sine', glide(300, 520, 0.08)), 0.005, 0.03), 0.5, 0.14],
          [decay(osc(0.1, 'sine', glide(340, 600, 0.08)), 0.005, 0.03), 0.5, 0.27],
          [
            phrase(
              [
                [74, 0.42, 0.6],
                [78, 0.52, 0.5],
                [81, 0.62, 0.5],
              ],
              (f) => bell(f, 0.9, 0.3),
            ),
            0.6,
          ],
        ]),
        SMALL_ROOM,
      ),
  },

  /**
   * The flame is low: two soft low notes falling a minor third over a held hum. Warm and
   * worried, never an alarm: quiet, slow to speak, and at most once every few seconds.
   */
  flameLow: {
    bus: 'sfx',
    level: 0.2,
    minGap: 6,
    maxVoices: 1,
    render: () =>
      room(
        mix([
          [filter(pluck(hz(65), 1.1, 1.1, 0.25, 281), 'lowpass', 750), 0.9, 0],
          [filter(pluck(hz(62), 1.4, 1.3, 0.22, 282), 'lowpass', 750), 1, 0.3],
          [swell(osc(1.5, 'sine', hz(50)), 0.25, 0.9), 0.35, 0.05],
        ]),
        WARM_ROOM,
      ),
  },

  /** A berry eaten at just the right moment: a small bright warm chime, up a fourth. */
  berryTimed: {
    bus: 'sfx',
    level: 0.3,
    maxVoices: 2,
    render: () =>
      room(
        mix([
          [bell(hz(81), 0.7, 0.16), 0.8, 0],
          [bell(hz(86), 0.9, 0.24), 1, 0.07],
          [pluck(hz(74), 0.5, 0.6, 0.4, 291), 0.4, 0],
        ]),
        SMALL_ROOM,
      ),
  },

  /** The staff meets a Hollow: a soft thud and a chink of cold glass. */
  hit: {
    bus: 'sfx',
    level: 0.4,
    vary: 70,
    maxVoices: 4,
    render: () =>
      mix([
        [decay(osc(0.16, 'sine', glide(210, 110, 0.08)), 0.001, 0.04), 1, 0],
        [decay(filter(noise(0.06, 71), 'bandpass', 1800, 0.8), 0.0005, 0.012), 0.5, 0],
        [glass(1480, 0.3, 0.07, 72, 22), 0.4, 0.004],
      ]),
  },

  /** A Hollow comes apart: glass letting go, a breath out. */
  broken: {
    bus: 'sfx',
    level: 0.42,
    vary: 50,
    maxVoices: 3,
    render: () =>
      room(
        mix([
          [
            phrase(
              [
                [93, 0, 0.9],
                [88, 0.05, 0.8],
                [90, 0.11, 0.7],
                [81, 0.18, 0.7],
                [76, 0.27, 0.6],
              ],
              (f, i) => glass(f, 0.5, 0.11, 80 + i, 25),
            ),
            0.8,
          ],
          [swell(whoosh(0.55, glide(3200, 500, 0.55), 86, 0.7), 0.01, 0.45), 0.6, 0],
          [decay(osc(0.25, 'sine', glide(160, 60, 0.2)), 0.002, 0.08), 0.6, 0],
        ]),
        { ...COLD_ROOM, tail: 0.6, mix: 0.2 },
      ),
  },

  /** The light goes home: three warm bells climbing. */
  lightReturned: {
    bus: 'sfx',
    level: 0.34,
    vary: 20,
    maxVoices: 3,
    render: () =>
      room(
        phrase(
          [
            [74, 0, 0.8],
            [78, 0.09, 0.8],
            [81, 0.18, 0.9],
            [86, 0.3, 0.7],
          ],
          (f) => bell(f, 1.1, 0.32),
        ),
        WARM_ROOM,
      ),
  },

  /**
   * A blow is coming: a cold tone that rises and tightens for 0.9 s, then is cut short.
   * `telegraphLand` is its answer. Play it stretched to the wind-up with `sfx(_, { seconds })`.
   */
  telegraph: {
    bus: 'sfx',
    level: 0.32,
    maxVoices: 3,
    render: () => {
      const len = 0.9;
      const f = glide(290, 620, len);
      const a = fm(len, f, 2.76, (t) => 0.3 + 1.6 * (t / len));
      const b = osc(len, 'sine', (t) => f(t) * 1.012);
      const c = osc(len, 'sine', (t) => f(t) * 1.498);
      const air = whoosh(len, (t) => f(t) * 3, 91, 2.5);
      const sum = mix([
        [a, 0.5],
        [b, 0.5],
        [c, 0.25],
        [air, 0.6],
      ]);
      tremolo(sum, glide(5, 17, len), 0.45);
      return shape(sum, [
        [0, 0],
        [0.25, 0.35],
        [len - 0.03, 1],
        [len, 0],
      ]);
    },
  },

  /** The blow lands: the cold tone falls back down onto a low thud and lets go. */
  telegraphLand: {
    bus: 'sfx',
    level: 0.44,
    vary: 30,
    maxVoices: 3,
    render: () =>
      mix([
        [decay(osc(0.4, 'sine', glide(140, 48, 0.25)), 0.002, 0.11), 1, 0],
        [decay(filter(noise(0.2, 95, 'brown'), 'lowpass', 700), 0.002, 0.05), 0.7, 0],
        [decay(fm(0.45, glide(620, 300, 0.3), 2.76, 0.8), 0.004, 0.12), 0.35, 0],
        [decay(osc(0.45, 'sine', glide(628, 296, 0.3)), 0.004, 0.14), 0.3, 0],
      ]),
  },

  /** A stage is clear: a little run up the home scale on the string, a bell on top. */
  stageClear: {
    bus: 'sfx',
    level: 0.36,
    render: () =>
      room(
        mix([
          [
            phrase(
              [
                [62, 0, 0.8],
                [66, 0.14, 0.8],
                [69, 0.28, 0.85],
                [74, 0.42, 0.9],
                [78, 0.62, 1],
              ],
              (f, i) => pluck(f, 1.6, 1.4, 0.5, 100 + i),
            ),
            0.9,
          ],
          [bell(hz(74), 1.8, 0.6), 0.45, 0.62],
        ]),
        WARM_ROOM,
      ),
  },

  /** A Warden is itself again: a deep bell, the home chord opening above it. */
  wardenFreed: {
    bus: 'sfx',
    level: 0.44,
    render: () =>
      room(
        mix([
          [bell(hz(38), 3.4, 1.3), 1, 0],
          [bell(hz(50), 3, 1.1), 0.6, 0.05],
          [
            phrase(
              [
                [62, 0.35, 0.7],
                [69, 0.6, 0.7],
                [74, 0.85, 0.75],
                [78, 1.1, 0.7],
                [81, 1.35, 0.7],
                [86, 1.65, 0.8],
              ],
              (f) => bell(f, 2.2, 0.7),
            ),
            0.5,
          ],
          [swell(whoosh(2.6, glide(400, 2400, 2.6), 111, 0.6), 1.2, 1.2), 0.2, 0],
        ]),
        { time: 2.2, mix: 0.3, damp: 0.5, tail: 1.6 },
      ),
  },

  // ------------------------------------------------------------------ blessings

  /** Wind: a quick rush of air that passes you. */
  galeStep: {
    bus: 'sfx',
    level: 0.4,
    vary: 40,
    maxVoices: 2,
    render: () => {
      const len = 0.55;
      const a = swell(whoosh(len, arc(350, 2600, 700, len, 0.3), 121, 0.8), 0.05, 0.4);
      const b = swell(whoosh(len, arc(900, 5200, 1500, len, 0.35), 122, 1.4, 'white'), 0.08, 0.38);
      const l = mix([
        [
          shape(a.slice(), [
            [0, 1],
            [len, 0.35],
          ]),
          1,
        ],
        [
          shape(b.slice(), [
            [0, 0.9],
            [len, 0.2],
          ]),
          0.35,
        ],
      ]);
      const r = mix([
        [
          shape(a, [
            [0, 0.35],
            [len, 1],
          ]),
          1,
        ],
        [
          shape(b, [
            [0, 0.2],
            [len, 0.9],
          ]),
          0.35,
        ],
      ]);
      return [l, r];
    },
  },

  /** Leaf: a root creaks tight, then snaps shut. */
  rootSnare: {
    bus: 'sfx',
    level: 0.42,
    vary: 40,
    maxVoices: 2,
    render: () => {
      const creakLen = 0.32;
      const creak = filter(
        filter(
          osc(creakLen, 'saw', glide(58, 104, creakLen)),
          'bandpass',
          glide(500, 1100, creakLen),
          4,
        ),
        'lowpass',
        2400,
      );
      tremolo(creak, glide(22, 46, creakLen), 0.85);
      shape(creak, [
        [0, 0],
        [0.04, 0.5],
        [creakLen - 0.02, 1],
        [creakLen, 0],
      ]);
      // The snap is all edge; rounding it off lets the whole sound sit as loud as the others.
      return saturate(
        mix([
          [creak, 0.8, 0],
          [wood(760, 131, 0.2, 0.03), 1, creakLen],
          [wood(410, 132, 0.25, 0.05), 0.7, creakLen + 0.004],
          [decay(filter(noise(0.12, 133), 'highpass', 2500), 0.0005, 0.02), 0.3, creakLen],
        ]),
        0.8,
      );
    },
  },

  /** Water: a wave lifts, holds, and sets down, with a few bubbles. */
  tideWall: {
    bus: 'sfx',
    level: 0.4,
    vary: 30,
    maxVoices: 2,
    render: () => {
      const len = 1.0;
      const wave = swell(
        filter(noise(len, 141, 'pink'), 'lowpass', arc(260, 1700, 380, len, 0.45), 1.4),
        0.3,
        0.5,
      );
      tremolo(wave, 7, 0.25);
      const bubble = (f: number) => decay(osc(0.07, 'sine', glide(f, f * 1.7, 0.05)), 0.004, 0.02);
      const low = swell(osc(len, 'sine', arc(70, 110, 62, len, 0.45)), 0.3, 0.5);
      return pan(
        mix([
          [wave, 1, 0],
          [low, 0.5, 0],
          [bubble(420), 0.3, 0.22],
          [bubble(560), 0.25, 0.37],
          [bubble(480), 0.25, 0.5],
          [bubble(690), 0.2, 0.66],
        ]),
        0,
      );
    },
  },

  /** Stone: two heavy knocks, close together, with grit. */
  stoneSkin: {
    bus: 'sfx',
    level: 0.46,
    vary: 30,
    maxVoices: 2,
    render: () => {
      const rock = (freq: number, seed: number) =>
        mix([
          [
            decay(
              osc(0.3, 'sine', (t) => freq * (1 + 0.3 * Math.exp(-t / 0.004))),
              0.001,
              0.07,
            ),
            1,
          ],
          [decay(osc(0.2, 'sine', freq * 2.3), 0.001, 0.04), 0.8],
          [decay(osc(0.2, 'sine', freq * 4.1), 0.001, 0.03), 0.55],
          [decay(filter(noise(0.2, seed, 'brown'), 'lowpass', 1400), 0.001, 0.035), 0.9],
          [decay(filter(noise(0.08, seed + 1), 'bandpass', 1800, 0.8), 0.0005, 0.012), 0.4],
        ]);
      return mix([
        [rock(118, 151), 1, 0],
        [rock(92, 153), 0.9, 0.12],
      ]);
    },
  },

  /** Fire: the kiln breathes out. A roar that opens and closes, embers on top. */
  kilnBreath: {
    bus: 'sfx',
    level: 0.44,
    vary: 30,
    maxVoices: 2,
    render: () => {
      const len = 1.0;
      const roar = saturate(
        filter(noise(len, 161, 'brown'), 'lowpass', arc(220, 1900, 320, len, 0.3), 0.9),
        2.2,
      );
      tremolo(roar, 13, 0.3);
      const hiss = filter(noise(len, 162, 'pink'), 'bandpass', arc(900, 3200, 1200, len, 0.3), 0.7);
      const embers = filter(crackle(len, 70, 163, 0.002), 'highpass', 1500);
      return swell(
        mix([
          [roar, 1],
          [hiss, 0.35],
          [embers, 0.5],
        ]),
        0.12,
        0.65,
      );
    },
  },

  /** Spark: a crackle, then the zip as it jumps from one to the next. */
  chainSpark: {
    bus: 'sfx',
    level: 0.4,
    vary: 60,
    maxVoices: 3,
    render: () => {
      const zip = (from: number, to: number, len: number) => {
        const z = filter(
          osc(len, 'saw', glide(from, to, len)),
          'bandpass',
          glide(from * 1.5, to * 1.5, len),
          2,
        );
        return shape(z, [
          [0, 0],
          [0.004, 1],
          [len * 0.7, 0.6],
          [len, 0],
        ]);
      };
      const fizz = shape(filter(crackle(0.42, 420, 171, 0.0015), 'highpass', 2200), [
        [0, 1],
        [0.1, 0.7],
        [0.42, 0],
      ]);
      return mix([
        [fizz, 0.7, 0],
        [zip(2600, 900, 0.09), 0.6, 0.02],
        [zip(3100, 1100, 0.08), 0.55, 0.13],
        [zip(3700, 1400, 0.07), 0.5, 0.23],
        [decay(osc(0.12, 'sine', 2093), 0.002, 0.03), 0.25, 0.3],
      ]);
    },
  },

  // ------------------------------------------------------------------ the hearth

  // ------------------------------------------------------------------ the road

  /** A stone is coming loose overhead: grit trickles down, quicker and quicker, over a low stir. */
  roadGrit: {
    bus: 'sfx',
    level: 0.23,
    vary: 80,
    maxVoices: 2,
    render: () => {
      const len = 0.65;
      const grit = filter(crackle(len, 260, 171, 0.008), 'bandpass', glide(1100, 1900, len), 0.9);
      const stir = filter(noise(len, 172, 'brown'), 'lowpass', 320);
      // Pressed together, so the many small clicks carry as one trickle and none stands out.
      const both = saturate(
        mix([
          [grit, 1],
          [stir, 0.5],
        ]),
        6,
      );
      return shape(both, [
        [0, 0],
        [0.2, 0.3],
        [len - 0.05, 1],
        [len, 0],
      ]);
    },
  },

  /** A vent or a kiln draws breath: steam gathering under iron, rising to the edge of a roar. */
  roadHiss: {
    bus: 'sfx',
    level: 0.34,
    vary: 60,
    maxVoices: 2,
    render: () => {
      const len = 0.7;
      const steam = whoosh(len, glide(700, 2600, len), 173, 1.3);
      const under = filter(noise(len, 174, 'brown'), 'lowpass', glide(180, 520, len));
      const sum = mix([
        [steam, 1],
        [under, 0.9],
      ]);
      tremolo(sum, glide(9, 22, len), 0.25);
      return shape(sum, [
        [0, 0],
        [0.3, 0.35],
        [len - 0.04, 1],
        [len, 0],
      ]);
    },
  },

  /** A kiln banked: its iron plate goes down, and the fire behind it is shut in. */
  roadClank: {
    bus: 'sfx',
    level: 0.3,
    vary: 40,
    maxVoices: 2,
    render: () =>
      room(
        mix([
          [decay(osc(0.3, 'sine', glide(210, 120, 0.08)), 0.001, 0.07), 1, 0],
          [decay(fm(0.35, 430, 3.1, 1.2), 0.001, 0.06), 0.45, 0],
          [decay(filter(noise(0.1, 175), 'bandpass', 2400, 1), 0.0005, 0.012), 0.35, 0],
          [wood(150, 176, 0.25, 0.06), 0.7, 0.09],
        ]),
        SMALL_ROOM,
      ),
  },

  /** A keeper at work on a plan: one knock of a mallet. */
  buildKnock: {
    bus: 'sfx',
    level: 0.3,
    vary: 120,
    maxVoices: 3,
    render: () => room(wood(300, 181, 0.24, 0.05), SMALL_ROOM),
  },

  /** A plan is raised: three knocks and a small bell. */
  buildDone: {
    bus: 'sfx',
    level: 0.36,
    render: () =>
      room(
        mix([
          [wood(280, 191, 0.24, 0.05), 0.9, 0],
          [wood(330, 192, 0.24, 0.05), 0.9, 0.13],
          [wood(420, 193, 0.26, 0.06), 1, 0.26],
          [bell(hz(74), 1.4, 0.45), 0.5, 0.3],
          [bell(hz(81), 1.2, 0.4), 0.35, 0.42],
        ]),
        WARM_ROOM,
      ),
  },

  /**
   * You got something (ui/moment.ts). One motif, the home chord climbing A, D, F sharp, in
   * three sizes: a quick pair of plucks for a flourish, the whole climb with a bell on top for a
   * thing in the hand, and the climb over a low home bell, answered a step higher, for the
   * big ones.
   */
  gotSmall: {
    bus: 'sfx',
    level: 0.36,
    render: () =>
      room(
        phrase(
          [
            [74, 0, 0.8],
            [78, 0.09, 1],
          ],
          (f, i) => pluck(f, 0.9, 1.1, 0.4, 301 + i),
        ),
        WARM_ROOM,
      ),
  },
  gotMedium: {
    bus: 'sfx',
    level: 0.36,
    render: () =>
      room(
        mix([
          [
            phrase(
              [
                [69, 0, 0.8],
                [74, 0.1, 0.9],
                [78, 0.2, 1],
              ],
              (f, i) => pluck(f, 1.4, 1.3, 0.45, 305 + i),
            ),
            0.9,
          ],
          [bell(hz(74), 1.4, 0.5), 0.4, 0.2],
        ]),
        WARM_ROOM,
      ),
  },
  gotLarge: {
    bus: 'sfx',
    level: 0.4,
    render: () =>
      room(
        mix([
          [bell(hz(50), 2.8, 1.1), 0.75, 0.2],
          [
            phrase(
              [
                [69, 0.2, 0.8],
                [74, 0.32, 0.9],
                [78, 0.44, 1],
                [74, 0.72, 0.7],
                [78, 0.86, 0.8],
                [81, 1.0, 1],
              ],
              (f, i) => pluck(f, 1.8, 1.5, 0.45, 311 + i),
            ),
            0.9,
          ],
          [bell(hz(74), 2, 0.6), 0.4, 0.44],
          [bell(hz(69), 2.2, 0.7), 0.35, 1.0],
        ]),
        { time: 1.6, mix: 0.26, damp: 0.5, tail: 1.2 },
      ),
  },

  /** Something picked: a small rustle and a soft pluck. */
  gather: {
    bus: 'sfx',
    level: 0.26,
    vary: 150,
    maxVoices: 3,
    render: () =>
      mix([
        [swell(whoosh(0.1, glide(1800, 3200, 0.1), 201, 0.8), 0.01, 0.07), 0.6, 0],
        [pluck(hz(74), 0.35, 0.4, 0.35, 202), 0.8, 0.03],
      ]),
  },

  /** The gather ring closes: a round little pop and the note it lands on. */
  gatherDone: {
    bus: 'sfx',
    level: 0.3,
    vary: 60,
    maxVoices: 2,
    render: () =>
      mix([
        [decay(osc(0.16, 'sine', glide(260, 720, 0.05)), 0.002, 0.035), 1, 0],
        [wood(620, 205, 0.12, 0.02), 0.35, 0.02],
        [pluck(hz(81), 0.4, 0.5, 0.4, 206), 0.6, 0.035],
      ]),
  },

  /** A load set down in the store: a soft, low wooden thump. */
  haulDrop: {
    bus: 'sfx',
    level: 0.3,
    vary: 100,
    maxVoices: 3,
    render: () =>
      mix([
        [wood(150, 211, 0.26, 0.06), 1, 0],
        [decay(filter(noise(0.12, 212, 'brown'), 'lowpass', 600), 0.002, 0.03), 0.6, 0],
        [wood(520, 213, 0.12, 0.02), 0.25, 0.05],
      ]),
  },

  /** Supper: a spoon on a pot, twice, and the home third. */
  supper: {
    bus: 'sfx',
    level: 0.26,
    render: () =>
      room(
        mix([
          [bell(hz(69), 1.2, 0.4), 0.8, 0],
          [bell(hz(69), 1.2, 0.4), 0.6, 0.22],
          [bell(hz(74), 1.6, 0.55), 0.8, 0.44],
          [pluck(hz(50), 1.4, 1.2, 0.3, 221), 0.6, 0.44],
        ]),
        WARM_ROOM,
      ),
  },

  /** The lamps come on at dusk: small flames catching one after another. */
  lampsOn: {
    bus: 'sfx',
    level: 0.3,
    render: () => {
      const catchFlame = (seed: number) =>
        mix([
          [swell(whoosh(0.2, glide(600, 2000, 0.2), seed, 0.9), 0.02, 0.15), 0.6],
          [filter(crackle(0.2, 120, seed + 1, 0.002), 'highpass', 1800), 0.3],
        ]);
      return room(
        mix([
          [catchFlame(231), 1, 0],
          [bell(hz(74), 1, 0.3), 0.5, 0.05],
          [catchFlame(233), 0.9, 0.22],
          [bell(hz(78), 1, 0.3), 0.5, 0.27],
          [catchFlame(235), 0.8, 0.44],
          [bell(hz(81), 1.3, 0.4), 0.55, 0.49],
        ]),
        WARM_ROOM,
      );
    },
  },

  /** The hearth grows a rank: the theme's first rise on bells over a low one. */
  rankUp: {
    bus: 'sfx',
    level: 0.44,
    render: () =>
      room(
        mix([
          [bell(hz(50), 2.6, 1), 0.8, 0],
          [
            phrase(
              [
                [66, 0, 0.8],
                [69, 0.24, 0.8],
                [71, 0.48, 0.9],
                [74, 0.84, 1],
              ],
              (f) => bell(f, 1.8, 0.55),
            ),
            0.7,
          ],
          [pluck(hz(62), 1.6, 1.4, 0.4, 241), 0.5, 0.84],
        ]),
        { time: 1.6, mix: 0.26, damp: 0.5, tail: 1.2 },
      ),
  },

  // ------------------------------------------------------------------ befriending

  /** Trust grows a notch: a small warm step up. */
  trustUp: {
    bus: 'sfx',
    level: 0.26,
    vary: 20,
    maxVoices: 2,
    render: () =>
      room(
        phrase(
          [
            [69, 0, 0.8],
            [74, 0.09, 1],
          ],
          (f, i) => pluck(f, 0.7, 0.8, 0.35, 251 + i),
        ),
        SMALL_ROOM,
      ),
  },

  /**
   * The creature turns its curious look (the window for an offer opens): a soft two-note
   * bird chirp, rising. Small and quiet, so it never talks over the trust steps.
   */
  curious: {
    bus: 'sfx',
    level: 0.15,
    vary: 30,
    maxVoices: 2,
    render: () =>
      room(
        mix([
          [decay(osc(0.12, 'sine', glide(hz(84), hz(89), 0.08)), 0.006, 0.035), 0.8, 0],
          [decay(osc(0.18, 'sine', arc(hz(86), hz(94), hz(91), 0.15, 0.55)), 0.008, 0.05), 1, 0.1],
          [
            decay(osc(0.18, 'sine', arc(hz(98), hz(106), hz(103), 0.15, 0.55)), 0.008, 0.03),
            0.12,
            0.1,
          ],
        ]),
        SMALL_ROOM,
      ),
  },

  /** Trust slips a notch: the same step, down and duller. */
  trustDown: {
    bus: 'sfx',
    level: 0.26,
    vary: 20,
    maxVoices: 2,
    render: () =>
      room(
        phrase(
          [
            [69, 0, 0.9],
            [65, 0.1, 0.9],
          ],
          (f, i) => pluck(f, 0.6, 0.6, 0.2, 261 + i),
        ),
        SMALL_ROOM,
      ),
  },

  /** You moved too fast: a quick flinch of air and a small cold note. The hum drops with it. */
  startle: {
    bus: 'sfx',
    level: 0.38,
    maxVoices: 2,
    render: () =>
      mix([
        [swell(whoosh(0.16, glide(2600, 700, 0.16), 271, 1), 0.005, 0.13), 0.9, 0],
        [glass(hz(77), 0.4, 0.09, 272, 30), 0.5, 0.01],
        [decay(osc(0.3, 'sine', glide(330, 150, 0.25)), 0.004, 0.09), 0.6, 0.02],
      ]),
  },

  /** A keeper chooses to come home: the theme's answer, on strings and bells together. */
  befriended: {
    bus: 'sfx',
    level: 0.4,
    render: () =>
      room(
        mix([
          [
            phrase(
              [
                [66, 0, 0.8],
                [69, 0.3, 0.8],
                [74, 0.6, 0.9],
                [71, 0.9, 0.8],
                [69, 1.2, 0.8],
                [74, 1.6, 1],
              ],
              (f, i) => pluck(f, 1.8, 1.5, 0.45, 281 + i),
            ),
            0.8,
          ],
          [
            phrase(
              [
                [78, 0.6, 0.7],
                [86, 1.6, 0.8],
              ],
              (f) => bell(f, 1.8, 0.55),
            ),
            0.5,
          ],
          [bell(hz(50), 2.6, 1), 0.6, 1.6],
        ]),
        { time: 1.6, mix: 0.26, damp: 0.5, tail: 1.3 },
      ),
  },

  // ------------------------------------------------------------------ interface

  /** A page of the book turns. */
  pageTurn: {
    bus: 'ui',
    level: 0.18,
    vary: 60,
    maxVoices: 2,
    render: () => {
      const len = 0.3;
      const paper = filter(
        whoosh(len, arc(1400, 4200, 2200, len, 0.55), 291, 0.6, 'white'),
        'highpass',
        700,
      );
      return shape(paper, [
        [0, 0],
        [0.05, 0.5],
        [0.16, 1],
        [0.2, 0.35],
        [0.23, 0.7],
        [len, 0],
      ]);
    },
  },

  /** A chip or prompt appears: one small tick. */
  chip: {
    bus: 'ui',
    level: 0.18,
    vary: 40,
    maxVoices: 2,
    render: () => wood(880, 301, 0.1, 0.018),
  },

  /** Yes: two soft plucks, rising. */
  confirm: {
    bus: 'ui',
    level: 0.24,
    maxVoices: 2,
    render: () =>
      phrase(
        [
          [69, 0, 0.9],
          [74, 0.07, 1],
        ],
        (f, i) => pluck(f, 0.45, 0.5, 0.4, 311 + i),
      ),
  },

  /** Not yet: two low, soft knocks. */
  deny: {
    bus: 'ui',
    level: 0.24,
    maxVoices: 2,
    render: () =>
      mix([
        [wood(233, 321, 0.16, 0.035), 1, 0],
        [wood(196, 322, 0.18, 0.04), 0.9, 0.1],
      ]),
  },

  /** The cursor moves: the quietest tick there is. */
  move: {
    bus: 'ui',
    level: 0.12,
    vary: 60,
    maxVoices: 2,
    render: () => wood(660, 331, 0.07, 0.012),
  },
};

// ---------------------------------------------------------------------- loops

/** A tone that fits a whole number of cycles into `seconds`, so it wraps without a seam. */
const safe = (freq: number, seconds: number) => loopSafeFreq(freq, seconds);

const LOOP_FADE = 0.5;

const LOOPS: Record<LoopName, Recipe> = {
  /** The hearth fire: a low breath of flame and embers popping. */
  hearthCrackle: {
    bus: 'sfx',
    level: 0.22,
    loop: true,
    render: () => {
      const len = 9;
      const total = len + LOOP_FADE;
      const side = (seed: number) => {
        const flame = filter(noise(total, seed, 'brown'), 'lowpass', 420);
        tremolo(flame, 0.9, 0.35, seed * 0.37);
        const pops = filter(crackle(total, 9, seed + 1, 0.004), 'bandpass', 2200, 0.7);
        const ticks = filter(crackle(total, 26, seed + 2, 0.0015), 'highpass', 3000);
        return seamless(
          mix([
            [flame, 0.8],
            [pops, 0.9],
            [ticks, 0.25],
          ]),
          len,
          LOOP_FADE,
        );
      };
      return [side(341), side(347)];
    },
  },

  /** The blight's air: thin, cold wind with a hollow note in it. */
  blightWind: {
    bus: 'sfx',
    level: 0.2,
    loop: true,
    render: () => {
      const len = 12;
      const total = len + LOOP_FADE;
      const side = (seed: number, phase: number) => {
        const wind = filter(
          noise(total, seed, 'pink'),
          'bandpass',
          (t) => 700 + 380 * Math.sin((Math.PI * 2 * t * 2) / len + phase),
          1.6,
        );
        tremolo(wind, 3 / len, 0.6, phase);
        const thin = filter(noise(total, seed + 1, 'white'), 'bandpass', 3400, 4);
        tremolo(thin, 5 / len, 0.8, phase + 0.3);
        return seamless(
          mix([
            [wind, 1],
            [thin, 0.2],
          ]),
          len,
          LOOP_FADE,
        );
      };
      const l = side(351, 0);
      const r = side(357, 1.3);
      const hollow = osc(len, 'sine', safe(146.2, len));
      tremolo(hollow, 2 / len, 0.9, 0.25);
      return [
        mix([
          [l, 1],
          [hollow, 0.12],
        ]),
        mix([
          [r, 1],
          [hollow, 0.12],
        ]),
      ];
    },
  },

  /**
   * The trust ring's hum: a warm fifth with a slow pulse. The game bends its pitch up as
   * trust grows (see `trustHumRate`) and drops it on a startle.
   */
  trustHum: {
    bus: 'sfx',
    level: 0.2,
    loop: true,
    render: () => {
      const len = 4;
      const f = safe(110, len);
      const side = (phase: number) => {
        const sum = mix([
          [osc(len, 'sine', f), 1],
          [osc(len, 'sine', f * 1.5), 0.45],
          [osc(len, 'sine', f * 2), 0.3],
          [osc(len, 'tri', f * 3), 0.08],
        ]);
        return tremolo(sum, 2 / len, 0.3, phase);
      };
      return [side(0), side(0.2)];
    },
  },
};

// ---------------------------------------------------------------------- beds

const BED_SECONDS = 16;

/** A sustained tone with a slow swell, different in each ear. Wraps cleanly at `BED_SECONDS`. */
function drone(
  midi: number,
  cycles: number,
  depth: number,
  wave: 'sine' | 'tri' = 'sine',
): Channels {
  const f = safe(hz(midi), BED_SECONDS);
  const side = (phase: number) =>
    tremolo(
      mix([
        [osc(BED_SECONDS, wave, f), 1],
        [osc(BED_SECONDS, 'sine', f * 2), 0.18],
      ]),
      cycles / BED_SECONDS,
      depth,
      phase,
    );
  return [side(0), side(0.31)];
}

/** Two tones a hair apart, so they beat slowly against each other: the cold's unease. */
function beating(midi: number, beats: number, cycles: number): Channels {
  const f = safe(hz(midi), BED_SECONDS);
  const g = f + beats / BED_SECONDS;
  const side = (phase: number, lean: number) =>
    tremolo(
      mix([
        [osc(BED_SECONDS, 'sine', f), 1 - lean],
        [osc(BED_SECONDS, 'sine', g), 0.6 + lean],
      ]),
      cycles / BED_SECONDS,
      0.5,
      phase,
    );
  return [side(0, 0.2), side(0.4, -0.2)];
}

function sumStereo(parts: readonly (readonly [Channels, number])[]): Channels {
  return [
    mix(parts.map(([c, g]) => [c[0]!, g] as const)),
    mix(parts.map(([c, g]) => [c[1] ?? c[0]!, g] as const)),
  ];
}

/** Soft filtered air that wraps cleanly, different in each ear. */
function air(seed: number, low: number, high: number, cycles: number): Channels {
  const total = BED_SECONDS + 1;
  const side = (s: number, phase: number) => {
    const a = filter(filter(noise(total, s, 'pink'), 'lowpass', high), 'highpass', low);
    tremolo(a, cycles / BED_SECONDS, 0.6, phase);
    return seamless(a, BED_SECONDS, 1);
  };
  return [side(seed, 0), side(seed + 7, 0.45)];
}

const BEDS: Record<BedName, Recipe> = {
  /** Home: the tonic and its fifth, low and round, breathing slowly. */
  bedWarm: {
    bus: 'music',
    level: MUSIC_CEILING,
    loop: true,
    render: () =>
      sumStereo([
        [drone(38, 1, 0.3), 1],
        [drone(45, 2, 0.45), 0.7],
        [drone(50, 3, 0.5, 'tri'), 0.45],
        [drone(54, 2, 0.7), 0.22],
        [drone(57, 5, 0.7), 0.16],
        [air(401, 200, 1200, 3), 0.25],
      ]),
  },

  /** The blight: the same root with a minor third, slightly out of tune with itself, and breath. */
  bedCold: {
    bus: 'music',
    level: MUSIC_CEILING,
    loop: true,
    render: () =>
      sumStereo([
        [beating(38, 5, 1), 1],
        [beating(45, 9, 2), 0.6],
        [beating(53, 14, 3), 0.4],
        [beating(84, 22, 5), 0.05],
        [air(411, 500, 2600, 4), 1.1],
      ]),
  },

  /** The meadow where a keeper waits: open air, the fifth held very softly. */
  bedAir: {
    bus: 'music',
    level: MUSIC_CEILING * 0.8,
    loop: true,
    render: () =>
      sumStereo([
        [drone(50, 2, 0.5), 0.6],
        [drone(57, 3, 0.6), 0.5],
        [drone(66, 5, 0.8), 0.14],
        [air(421, 300, 2200, 2), 1.2],
      ]),
  },
};

// ---------------------------------------------------------------------- instruments

function renderNote(inst: InstrumentId, base: number): Mono | Channels {
  const f = hz(base);
  switch (inst) {
    case 'pluck':
      return room(pluck(f, 2.6, 1.3 + (80 - base) / 30, 0.42, 500 + base), {
        time: 1.0,
        mix: 0.2,
        damp: 0.55,
        tail: 0.6,
      });
    case 'bell':
      return room(bell(f, 3.6, 1.0 + (74 - base) / 45), {
        time: 1.6,
        mix: 0.24,
        damp: 0.5,
        tail: 1,
      });
    case 'glass':
      return room(glass(f, 3.2, 0.9, 600 + base, 16), COLD_ROOM);
    case 'thump':
      return mix([
        [
          decay(
            osc(0.6, 'sine', (t) => f * (1 + 0.8 * Math.exp(-t / 0.02))),
            0.004,
            0.16,
          ),
          1,
        ],
        [decay(filter(noise(0.2, 701, 'brown'), 'lowpass', 500), 0.003, 0.04), 0.4],
      ]);
    case 'knock':
      return room(wood(f, 711, 0.24, 0.04), SMALL_ROOM);
  }
}

const NOTES = Object.fromEntries(
  INSTRUMENT_IDS.flatMap((inst) =>
    INSTRUMENTS[inst].map((base): [NoteName, Recipe] => [
      noteName(inst, base),
      {
        bus: 'music',
        level: MUSIC_CEILING,
        maxVoices: 6,
        render: () => renderNote(inst, base),
      },
    ]),
  ),
) as Record<NoteName, Recipe>;

// ---------------------------------------------------------------------- the bank

export const BANK: Readonly<Record<SoundName, Recipe>> = { ...SFX, ...LOOPS, ...BEDS, ...NOTES };

export interface RenderedSound {
  channels: Channels;
  sampleRate: number;
}

/** Build one sound, finished: no offset, at its level, edges faded (or loop seam intact). */
export function renderSound(name: SoundName): RenderedSound {
  const recipe = BANK[name];
  const raw = recipe.render();
  return {
    channels: finish(raw, { level: recipe.level, loop: recipe.loop }),
    sampleRate: SAMPLE_RATE,
  };
}

export const isSfxName = (name: string): name is SfxName =>
  (SFX_NAMES as readonly string[]).includes(name);
