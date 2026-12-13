/**
 * Hearthwild's sound (contract C8). Everything is synthesised in code at start-up; there are
 * no audio files. Warm sounds are home, cold sounds are harm.
 *
 *   const audio = createGameAudio(ctx);      // ctx is the engine ctx (anything with `.audio`)
 *   audio.sfx('strike1');                    // one-shots, typed names
 *   audio.sfx('telegraph', { seconds: 0.7 }) // stretched to a wind-up
 *   audio.sfx('flameLow');                   // rate-limited: safe to ask for every frame
 *   audio.music('hearthDay');                // cross-fades to a mood; null for silence
 *   audio.ambience('hearthCrackle');         // one looping ambience at a time
 *   const hum = audio.trustHum(); hum.set(0.4); hum.startle(); hum.stop();
 *
 * Sounds play through the engine's mixer on its `music`, `sfx` and `ui` buses, so the
 * settings panel's volumes (`ctx.audio.setVolume(bus, v)`) apply with nothing more to wire,
 * and the engine's own unlock-on-first-input covers the browser's autoplay rule: one-shots
 * before the first input are dropped, the music starts the moment audio unlocks.
 */
import { type AudioEngine, rng, type Voice } from '@thunderclap-engine/engine/audio';
import {
  BANK,
  type LoopName,
  renderSound,
  type SfxName,
  SOUND_NAMES,
  type SoundName,
} from './bank';
import type { Mood } from './moods';
import { createMusicDirector, MOOD_FADE } from './music';
import { rateFor } from './theory';

export { GAME_SFX, LOOP_NAMES, type LoopName, SFX_NAMES, type SfxName, UI_SFX } from './bank';
export { MOODS, type Mood, REGION_MOODS, regionMood } from './moods';

/** What `createGameAudio` needs from the engine ctx. */
export interface AudioHost {
  readonly audio: AudioEngine;
}

export interface SfxOptions {
  /** Extra gain on top of the sound's own level, 0..1 (default 1). */
  gain?: number;
  /** -1 left .. 1 right. */
  pan?: number;
  /** Seconds to wait before it sounds. */
  delay?: number;
  /** Playback rate (1 is as written; 2 is an octave up and half as long). */
  rate?: number;
  /**
   * Stretch the sound to last about this many seconds. For `telegraph`: pass the wind-up time
   * and the tone peaks as the blow lands (kept within half and double speed).
   */
  seconds?: number;
}

export type AmbienceName = Exclude<LoopName, 'trustHum'>;

export interface TrustHum {
  /** Trust 0..1: the hum rises in pitch and grows a little as trust does. */
  set(trust: number): void;
  /** The hum drops away sharply (and the `startle` sound plays). `set` brings it back. */
  startle(): void;
  stop(fade?: number): void;
}

export interface GameAudio {
  /** Play a one-shot. Returns its voice (stop a telegraph early with `voice.stop(0.05)`). */
  sfx(name: SfxName, opts?: SfxOptions): Voice;
  /** Cross-fade the music to `mood`; `null` fades to silence. The same mood again is a no-op. */
  music(mood: Mood | null, opts?: { fade?: number }): void;
  /** The same as `music`. */
  setMood(mood: Mood | null, opts?: { fade?: number }): void;
  readonly mood: Mood | null;
  /** Cross-fade the looping ambience; `null` fades it out. */
  ambience(name: AmbienceName | null, opts?: { fade?: number; gain?: number }): void;
  /** Start the trust ring's hum (befriend scene). Starting it again replaces the old one. */
  trustHum(): TrustHum;
  /** Build every sound now. Runs by itself at start-up; await it behind a loading page if wanted. */
  prepare(): Promise<void>;
  /** True once every sound is built. */
  readonly ready: boolean;
  /** Stop everything this made and its timers. */
  dispose(): void;
}

export interface GameAudioOptions {
  /** Seeds the music's variations and the small pitch changes. Default 1. */
  seed?: number;
  /** Build the sounds in the background at once (default true). */
  autoPrepare?: boolean;
  /** Let the music run its own timer (default true). Tests pass false. */
  musicTimer?: boolean;
}

/** Length of the `telegraph` sound at rate 1, in seconds. */
export const TELEGRAPH_SECONDS = 0.9;

/** Playback rate of the trust hum for trust 0..1: up a fifth from empty to full. */
export const trustHumRate = (trust: number): number => 1 + 0.5 * clamp01(trust);
/** Gain of the trust hum for trust 0..1. */
export const trustHumGain = (trust: number): number => 0.35 + 0.65 * clamp01(trust);

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The rate that makes a sound of `natural` seconds last `seconds`, within half and double. */
export const stretchRate = (natural: number, seconds: number): number =>
  Math.min(2, Math.max(0.5, natural / Math.max(0.01, seconds)));

const NO_SFX_OPTS: SfxOptions = {};

/** Let the page draw a frame between two sounds being built. */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function toBuffer(engine: AudioEngine, name: SoundName): AudioBuffer {
  const { channels, sampleRate } = renderSound(name);
  const length = channels[0]!.length;
  const ctx = engine.context;
  const buffer = ctx
    ? ctx.createBuffer(channels.length, length, sampleRate)
    : new AudioBuffer({ numberOfChannels: channels.length, length, sampleRate });
  for (let c = 0; c < channels.length; c++) {
    buffer.copyToChannel(channels[c] as Float32Array<ArrayBuffer>, c);
  }
  return buffer;
}

/** The order sounds are built in: what the first page needs first. */
export function prepareOrder(): SoundName[] {
  const rank = (name: SoundName): number => {
    const r = BANK[name];
    if (r.bus === 'ui') return 0;
    if (name === 'bedWarm' || name.startsWith('note.bell') || name.startsWith('note.pluck')) {
      return 1;
    }
    if (r.bus === 'sfx' && !r.loop) return 2;
    return 3;
  };
  return [...SOUND_NAMES].sort((a, b) => rank(a) - rank(b));
}

export function createGameAudio(host: AudioHost, opts: GameAudioOptions = {}): GameAudio {
  const engine = host.audio;
  const rand = rng(opts.seed ?? 1);
  const director = createMusicDirector(engine, { seed: opts.seed, timer: opts.musicTimer });

  for (const name of SOUND_NAMES) {
    if (engine.has(name)) continue;
    engine.define(
      name,
      async () => {
        await breathe();
        return toBuffer(engine, name);
      },
      { maxVoices: BANK[name].maxVoices ?? 4 },
    );
  }

  let ready = false;
  let preparing: Promise<void> | null = null;
  const prepare = (): Promise<void> => {
    preparing ??= (async () => {
      // One at a time, so building never holds a frame for longer than one sound takes.
      for (const name of prepareOrder()) await engine.load(name);
      ready = true;
    })();
    preparing.catch(() => {
      preparing = null;
    });
    return preparing;
  };

  // A buffer can be made before the first input wherever `AudioBuffer` exists (every browser).
  const canBuild = () => engine.context !== null || typeof AudioBuffer !== 'undefined';
  const auto = opts.autoPrepare !== false;
  if (auto && canBuild()) void prepare().catch(() => {});
  const stopState = engine.onStateChange((state) => {
    if (auto && state === 'running' && !ready) void prepare().catch(() => {});
  });

  let ambienceName: AmbienceName | null = null;
  let ambienceVoice: Voice | null = null;
  let hum: { voice: Voice; trust: number } | null = null;

  const play = (name: SfxName, o: SfxOptions): Voice => {
    const recipe = BANK[name];
    let rate = o.rate ?? 1;
    if (o.seconds !== undefined) {
      rate *= stretchRate(name === 'telegraph' ? TELEGRAPH_SECONDS : 1, o.seconds);
    } else if (recipe.vary) {
      rate *= rateFor(0, (rand() * 2 - 1) * recipe.vary);
    }
    return engine.play(name, {
      bus: recipe.bus,
      gain: o.gain ?? 1,
      pan: o.pan ?? 0,
      delay: o.delay ?? 0,
      rate,
    });
  };

  /** When each rate-limited sound last played (audio clock), and the voice it got. */
  const lastAt = new Map<SfxName, number>();
  const lastVoice = new Map<SfxName, Voice>();

  const sfx = (name: SfxName, o: SfxOptions = NO_SFX_OPTS): Voice => {
    const gap = BANK[name].minGap;
    const clock = engine.context;
    if (gap === undefined || !clock || engine.state !== 'running') return play(name, o);
    // Sounds that warn speak once in a while, however often they are asked for.
    const held = lastVoice.get(name);
    const at = lastAt.get(name);
    if (held && at !== undefined && clock.currentTime - at < gap) return held;
    const voice = play(name, o);
    lastAt.set(name, clock.currentTime);
    lastVoice.set(name, voice);
    return voice;
  };

  const music = (mood: Mood | null, o?: { fade?: number }): void => director.setMood(mood, o);

  return {
    sfx,
    music,
    setMood: music,
    get mood() {
      return director.mood;
    },
    ambience(name, o = {}) {
      if (name === ambienceName) return;
      const fade = o.fade ?? 1.5;
      ambienceVoice?.stop(fade);
      ambienceName = name;
      ambienceVoice =
        name === null ? null : engine.loop(name, { bus: 'sfx', gain: o.gain ?? 1, fadeIn: fade });
    },
    trustHum() {
      hum?.voice.stop(0.2);
      const mine = {
        voice: engine.loop('trustHum', {
          bus: 'sfx',
          gain: trustHumGain(0),
          rate: trustHumRate(0),
          fadeIn: 0.6,
        }),
        trust: 0,
      };
      hum = mine;
      return {
        set(trust) {
          mine.trust = clamp01(trust);
          mine.voice.setRate(trustHumRate(mine.trust), 0.25);
          mine.voice.setGain(trustHumGain(mine.trust), 0.25);
        },
        startle() {
          sfx('startle');
          mine.voice.setRate(0.6, 0.12);
          mine.voice.setGain(0.15, 0.12);
        },
        stop(fade = 0.5) {
          mine.voice.stop(fade);
          if (hum === mine) hum = null;
        },
      };
    },
    prepare,
    get ready() {
      return ready;
    },
    dispose() {
      stopState();
      director.dispose();
      ambienceVoice?.stop(0.05);
      ambienceVoice = null;
      ambienceName = null;
      hum?.voice.stop(0.05);
      hum = null;
    },
  };
}

export { MOOD_FADE };
