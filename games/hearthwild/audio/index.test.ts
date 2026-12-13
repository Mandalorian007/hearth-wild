import { AudioEngine } from '@thunderclap-engine/engine/audio';
import { createFakeAudioContext } from '@thunderclap-engine/engine/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { BLESSINGS } from '../rules/types';
import { BANK, SOUND_NAMES } from './bank';
import {
  createGameAudio,
  type GameAudio,
  MOODS,
  prepareOrder,
  SFX_NAMES,
  stretchRate,
  TELEGRAPH_SECONDS,
  trustHumGain,
  trustHumRate,
} from './index';
import { MOOD_DEFS } from './moods';
import { createMusicDirector, LOOKAHEAD } from './music';
import { barSeconds } from './theory';

function setup() {
  const fake = createFakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake.asAudioContext() });
  return { fake, engine };
}

type Fake = ReturnType<typeof createFakeAudioContext>;

/** Real sources the fake context has started (the engine's silent unlock blip left out). */
const started = (fake: Fake, from = 0) =>
  fake.sources.slice(from).filter((s) => s.startedAt !== null && !s.isSilentUnlock);
const stopped = (s: Fake['sources'][number]) => s.stoppedAt !== null;

/** One unlocked engine with the whole bank built, shared by the tests that only play sounds. */
let shared: Promise<{ fake: Fake; engine: AudioEngine }> | null = null;
function prepared() {
  shared ??= (async () => {
    const s = setup();
    await s.engine.unlock();
    const audio = createGameAudio({ audio: s.engine }, { musicTimer: false, autoPrepare: false });
    await audio.prepare();
    audio.dispose();
    return s;
  })();
  return shared;
}

let made: GameAudio[] = [];
afterEach(() => {
  for (const a of made) a.dispose();
  made = [];
});
const make = (engine: AudioEngine, opts = {}) => {
  const a = createGameAudio({ audio: engine }, { musicTimer: false, ...opts });
  made.push(a);
  return a;
};

describe('createGameAudio', () => {
  it('defines every sound on the engine under its own name', () => {
    const { engine } = setup();
    make(engine, { autoPrepare: false });
    for (const name of SOUND_NAMES) expect(engine.has(name)).toBe(true);
  });

  it('exports the typed lists the game and the dev scene use', () => {
    expect(SFX_NAMES.length).toBeGreaterThan(30);
    for (const b of BLESSINGS) expect(SFX_NAMES).toContain(b);
    expect(MOODS).toHaveLength(15);
  });

  it('builds every sound into a buffer of the right shape', async () => {
    const fresh = setup();
    const audio = make(fresh.engine, { autoPrepare: false });
    expect(audio.ready).toBe(false);
    const { engine } = await prepared();
    for (const name of SOUND_NAMES) {
      const buffer = engine.buffer(name);
      expect(buffer, name).not.toBeNull();
      expect(buffer!.sampleRate).toBe(44100);
      expect(buffer!.length).toBeGreaterThan(1000);
    }
    const again = make(engine, { autoPrepare: false });
    await again.prepare();
    expect(again.ready).toBe(true);
  });

  it('builds what the first page needs first', () => {
    const order = prepareOrder();
    expect([...order].sort()).toEqual([...SOUND_NAMES].sort());
    expect(order.indexOf('confirm')).toBeLessThan(order.indexOf('strike1'));
    expect(order.indexOf('bedWarm')).toBeLessThan(order.indexOf('bedCold'));
    expect(order.indexOf('pageTurn')).toBeLessThan(order.indexOf('blightWind'));
  });

  it('drops one-shots while audio is locked', () => {
    const { fake, engine } = setup();
    const audio = make(engine, { autoPrepare: false });
    audio.sfx('confirm');
    expect(started(fake)).toHaveLength(0);
  });

  it('plays every sfx name', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    for (const name of SFX_NAMES) {
      const from = fake.sources.length;
      const voice = audio.sfx(name);
      expect(voice.playing, name).toBe(true);
      expect(started(fake, from), name).toHaveLength(1);
      fake.advance(0.01);
    }
  });

  it('varies the pitch of sounds that repeat, and never of ones that carry a tune', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    const rates = new Set<number>();
    for (let i = 0; i < 6; i++) {
      audio.sfx('hit');
      rates.add(fake.sources[fake.sources.length - 1]!.playbackRate.value);
      fake.advance(0.3);
    }
    expect(rates.size).toBeGreaterThan(3);
    for (const r of rates) {
      expect(r).toBeGreaterThan(0.9);
      expect(r).toBeLessThan(1.1);
    }
    expect(BANK.rankUp.vary).toBeUndefined();
    audio.sfx('rankUp');
    expect(fake.sources[fake.sources.length - 1]!.playbackRate.value).toBe(1);
  });

  it('rate-limits the low-flame warning and nothing else', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    const gap = BANK.flameLow.minGap!;
    const from = fake.sources.length;
    const first = audio.sfx('flameLow');
    // Asked for every frame while the flame is low: still one voice.
    for (let i = 0; i < 120; i++) {
      fake.advance(1 / 60);
      expect(audio.sfx('flameLow')).toBe(first);
    }
    expect(started(fake, from)).toHaveLength(1);
    fake.advance(gap - 2 + 0.05);
    const second = audio.sfx('flameLow');
    expect(second).not.toBe(first);
    expect(started(fake, from)).toHaveLength(2);
    // Other sounds are not held back by it, or by themselves.
    audio.sfx('berryTimed');
    audio.sfx('berryTimed');
    audio.sfx('gatherDone');
    expect(started(fake, from)).toHaveLength(5);
    // A second game audio (a new scene's) keeps its own clock.
    const other = make(engine, { autoPrepare: false });
    other.sfx('flameLow');
    expect(started(fake, from)).toHaveLength(6);
  });

  it('stretches the telegraph to the wind-up', async () => {
    expect(stretchRate(TELEGRAPH_SECONDS, TELEGRAPH_SECONDS)).toBeCloseTo(1, 9);
    expect(stretchRate(TELEGRAPH_SECONDS, 0.6)).toBeCloseTo(1.5, 9);
    expect(stretchRate(TELEGRAPH_SECONDS, 1.5)).toBeCloseTo(0.6, 9);
    expect(stretchRate(TELEGRAPH_SECONDS, 0.1)).toBe(2);
    expect(stretchRate(TELEGRAPH_SECONDS, 30)).toBe(0.5);

    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    audio.sfx('telegraph', { seconds: 0.6 });
    expect(fake.sources[fake.sources.length - 1]!.playbackRate.value).toBeCloseTo(1.5, 6);
  });

  it('raises the trust hum with trust', () => {
    expect(trustHumRate(0)).toBe(1);
    expect(trustHumRate(1)).toBe(1.5);
    expect(trustHumRate(0.5)).toBeGreaterThan(trustHumRate(0.25));
    expect(trustHumRate(7)).toBe(1.5);
    expect(trustHumRate(-1)).toBe(1);
    expect(trustHumGain(1)).toBe(1);
    expect(trustHumGain(0)).toBeGreaterThan(0);
  });

  it('runs the trust hum as one loop that can be set, startled and stopped', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    const from = fake.sources.length;
    const hum = audio.trustHum();
    expect(started(fake, from)).toHaveLength(1);
    const source = started(fake, from)[0]!;
    expect(source.loop).toBe(true);
    hum.set(0.5);
    hum.startle();
    // The startle sound plays on top of the hum.
    expect(started(fake, from)).toHaveLength(2);
    hum.set(0.2);
    hum.stop(0.1);
    fake.advance(0.5);
    expect(stopped(source)).toBe(true);
  });

  it('keeps one ambience at a time', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    const from = fake.sources.length;
    audio.ambience('hearthCrackle');
    const first = started(fake, from)[0]!;
    expect(first.loop).toBe(true);
    audio.ambience('hearthCrackle');
    expect(started(fake, from)).toHaveLength(1);
    audio.ambience('blightWind', { fade: 0.2 });
    expect(started(fake, from)).toHaveLength(2);
    fake.advance(1);
    expect(stopped(first)).toBe(true);
    audio.ambience(null, { fade: 0.2 });
    fake.advance(1);
    expect(stopped(started(fake, from)[1]!)).toBe(true);
  });
});

describe('the music director', () => {
  it('waits for audio to unlock before it plays anything', () => {
    const { fake, engine } = setup();
    const audio = make(engine, { autoPrepare: false });
    audio.music('title');
    expect(audio.mood).toBe('title');
    expect(started(fake)).toHaveLength(0);
  });

  it('starts the bed and the first bar as soon as it can', async () => {
    const { fake, engine } = await prepared();
    const from = fake.sources.length;
    const director = createMusicDirector(engine, { timer: false });
    director.setMood('title');
    expect(started(fake, from).filter((s) => s.loop)).toHaveLength(1);
    expect(started(fake, from).length).toBeGreaterThan(1);
    expect(director.bar).toBe(1);
    director.dispose();
  });

  it('hands over one bar per bar of time, a little ahead of the bar line', async () => {
    const { fake, engine } = await prepared();
    const director = createMusicDirector(engine, { timer: false });
    director.setMood('hearthDay');
    const len = barSeconds(MOOD_DEFS.hearthDay.bpm);
    expect(LOOKAHEAD).toBeLessThan(len);
    const t0 = fake.currentTime;
    for (let i = 0; i < 400; i++) {
      fake.advance(0.15);
      director.tick();
    }
    const elapsed = fake.currentTime - t0;
    expect(director.bar).toBeGreaterThanOrEqual(Math.floor(elapsed / len));
    expect(director.bar).toBeLessThanOrEqual(Math.ceil(elapsed / len) + 1);
    director.dispose();
  });

  it('picks itself up after the clock runs on without it', async () => {
    const { fake, engine } = await prepared();
    const director = createMusicDirector(engine, { timer: false });
    director.setMood('blight');
    const bar = director.bar;
    fake.advance(60);
    director.tick();
    // One bar from now, not a minute's worth all at once.
    expect(director.bar).toBe(bar + 1);
    director.dispose();
  });

  it('cross-fades: the old bed stops, the new one starts, the tune begins again', async () => {
    const { fake, engine } = await prepared();
    const audio = make(engine, { autoPrepare: false });
    const from = fake.sources.length;
    audio.music('hearthDay');
    const bed = started(fake, from).find((s) => s.loop)!;
    for (let i = 0; i < 40; i++) {
      fake.advance(0.15);
      audio.music('hearthDay');
    }
    expect(stopped(bed)).toBe(false);
    audio.music('blight', { fade: 0.5 });
    expect(audio.mood).toBe('blight');
    const beds = started(fake, from).filter((s) => s.loop);
    expect(beds).toHaveLength(2);
    fake.advance(1);
    expect(stopped(bed)).toBe(true);
    expect(stopped(beds[1]!)).toBe(false);

    audio.setMood(null, { fade: 0.2 });
    expect(audio.mood).toBeNull();
    fake.advance(1);
    expect(stopped(beds[1]!)).toBe(true);
  });
});
