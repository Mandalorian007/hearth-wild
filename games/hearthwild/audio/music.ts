/**
 * The music director: keeps one mood playing on the engine's `music` bus.
 *
 * A mood is a looping bed plus notes. Notes are planned a bar at a time by `planBar` and
 * handed to the engine a little ahead of when they sound, so a slow frame or a throttled
 * timer never makes the tune stumble. Changing mood cross-fades: the old bed and any notes
 * still to come fade out while the new bed fades in and the new tune starts from its top.
 */
import type { AudioEngine, Voice } from '@thunderclap-engine/engine/audio';
import { INSTRUMENTS, type NoteName, noteName } from './bank';
import { MOOD_DEFS, type Mood, planBar } from './moods';
import { barSeconds, beatSeconds, nearestBase, rateFor } from './theory';

export interface ScheduledNote {
  sound: NoteName;
  /** Seconds after the start of the bar. */
  at: number;
  rate: number;
  gain: number;
  pan: number;
}

/** One bar of a mood as engine plays: which sample, when, how fast, how loud. Pure. */
export function scheduleBar(mood: Mood, bar: number, seed = 1): ScheduledNote[] {
  const spb = beatSeconds(MOOD_DEFS[mood].bpm);
  return planBar(mood, bar, seed).map((e) => {
    const { base, semis } = nearestBase(e.midi, INSTRUMENTS[e.inst]);
    return {
      sound: noteName(e.inst, base),
      at: e.beat * spb,
      rate: rateFor(semis, e.cents),
      gain: e.gain,
      pan: e.pan,
    };
  });
}

/** How far ahead of the bar line a bar is handed to the engine, in seconds. */
export const LOOKAHEAD = 0.6;
/** How often the director looks at the clock, in milliseconds. */
export const TICK_MS = 150;
/** Default cross-fade between moods, in seconds. */
export const MOOD_FADE = 2.5;

export interface MusicDirectorOptions {
  /** Seeds the variations; the same seed plays the same music. Default 1. */
  seed?: number;
  /** Run its own timer (default). Tests pass false and call `tick()`. */
  timer?: boolean;
}

export interface MusicDirector {
  /** The mood playing (or about to, once audio unlocks), or null for silence. */
  readonly mood: Mood | null;
  /** The next bar to be planned in the current mood. */
  readonly bar: number;
  setMood(mood: Mood | null, opts?: { fade?: number }): void;
  /** Hand any bars that are due to the engine. Called by the timer. */
  tick(): void;
  dispose(): void;
}

export function createMusicDirector(
  engine: AudioEngine,
  opts: MusicDirectorOptions = {},
): MusicDirector {
  const seed = opts.seed ?? 1;
  let mood: Mood | null = null;
  let bar = 0;
  let nextBarAt = -1;
  let bed: Voice | null = null;
  let fadeIn = MOOD_FADE;
  /** Notes handed over in the last two bars: the ones that may not have sounded yet. */
  let recent: Voice[] = [];
  let older: Voice[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;

  const hush = (fade: number): void => {
    bed?.stop(fade);
    bed = null;
    for (const v of older) v.stop(fade);
    for (const v of recent) v.stop(fade);
    older = [];
    recent = [];
  };

  const tick = (): void => {
    if (mood === null || engine.state !== 'running') return;
    const ctx = engine.context;
    if (!ctx) return;
    const now = ctx.currentTime;
    const def = MOOD_DEFS[mood];
    if (!bed) {
      // The bed is bent to the mood's key, so the drone under a region is that region's own.
      bed = engine.loop(def.bed, {
        bus: 'music',
        gain: def.bedGain,
        rate: rateFor(def.key ?? 0),
        fadeIn,
      });
    }
    // First bar of a mood, or the clock ran on without us (a hidden tab): start from here.
    if (nextBarAt < 0 || nextBarAt < now - 0.05) nextBarAt = now + 0.3;
    const len = barSeconds(def.bpm);
    while (nextBarAt - now < LOOKAHEAD) {
      older = recent;
      recent = [];
      for (const n of scheduleBar(mood, bar, seed)) {
        recent.push(
          engine.play(n.sound, {
            bus: 'music',
            delay: nextBarAt - now + n.at,
            rate: n.rate,
            gain: n.gain,
            pan: n.pan,
          }),
        );
      }
      bar++;
      nextBarAt += len;
    }
  };

  const stopState = engine.onStateChange(() => tick());

  return {
    get mood() {
      return mood;
    },
    get bar() {
      return bar;
    },
    setMood(next, o = {}) {
      if (next === mood) return;
      const fade = o.fade ?? MOOD_FADE;
      hush(fade);
      mood = next;
      bar = 0;
      nextBarAt = -1;
      fadeIn = fade;
      if (next !== null && timer === null && opts.timer !== false) {
        timer = setInterval(tick, TICK_MS);
      }
      if (next === null && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
      tick();
    },
    tick,
    dispose() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      stopState();
      hush(0.05);
      mood = null;
    },
  };
}
