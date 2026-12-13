import { describe, expect, it } from 'vitest';
import { BLESSINGS } from '../rules/types';
import {
  BANK,
  BED_NAMES,
  GAME_SFX,
  INSTRUMENT_IDS,
  INSTRUMENTS,
  LOOP_NAMES,
  MUSIC_CEILING,
  NOTE_NAMES,
  noteName,
  type RenderedSound,
  renderSound,
  SFX_CEILING,
  SFX_NAMES,
  SOUND_NAMES,
  type SoundName,
  UI_SFX,
} from './bank';
import { mixdown } from './mixdown';
import { MOODS } from './moods';
import { measure, SAMPLE_RATE, type SoundMetrics } from './synth';

// Nobody can listen in a test run, so every sound is built here exactly as the game builds
// it and measured instead.
const cache = new Map<SoundName, RenderedSound>();
const sound = (name: SoundName): RenderedSound => {
  let s = cache.get(name);
  if (!s) {
    s = renderSound(name);
    cache.set(name, s);
  }
  return s;
};
const metrics = new Map<SoundName, SoundMetrics>();
const m = (name: SoundName): SoundMetrics => {
  let x = metrics.get(name);
  if (!x) {
    x = measure(sound(name).channels);
    metrics.set(name, x);
  }
  return x;
};

describe('the name lists', () => {
  it('cover everything contract C8 asks for', () => {
    const asked = [
      // strikes, hits, broken, light returned, telegraph, hurt, fall, eat
      'strike1',
      'strike2',
      'strike3',
      'hit',
      'broken',
      'lightReturned',
      'telegraph',
      'telegraphLand',
      'hurt',
      'fall',
      'eat',
      // round 2: the low-flame warning, a well-timed berry, the gather ring closing
      'flameLow',
      'berryTimed',
      'gatherDone',
      // UI
      'pageTurn',
      'chip',
      'confirm',
      'deny',
      // hearth
      'buildKnock',
      'gather',
      'haulDrop',
      'supper',
      'lampsOn',
      // befriend
      'trustUp',
      'trustDown',
      'startle',
      'befriended',
    ];
    for (const name of asked) expect(SFX_NAMES).toContain(name);
    for (const blessing of BLESSINGS) expect(SFX_NAMES).toContain(blessing);
    expect(SFX_NAMES).toHaveLength(GAME_SFX.length + BLESSINGS.length + UI_SFX.length);
    expect(LOOP_NAMES).toContain('trustHum');
    expect(LOOP_NAMES).toContain('hearthCrackle');
  });

  it('have no duplicates', () => {
    expect(new Set(SOUND_NAMES).size).toBe(SOUND_NAMES.length);
  });

  it('match the bank exactly: every name has a recipe and every recipe a name', () => {
    expect(Object.keys(BANK).sort()).toEqual([...SOUND_NAMES].sort());
    for (const name of SOUND_NAMES) expect(typeof BANK[name].render).toBe('function');
  });

  it('put each sound on the right bus', () => {
    for (const name of GAME_SFX) expect(BANK[name].bus).toBe('sfx');
    for (const name of BLESSINGS) expect(BANK[name].bus).toBe('sfx');
    for (const name of UI_SFX) expect(BANK[name].bus).toBe('ui');
    for (const name of LOOP_NAMES) expect(BANK[name]).toMatchObject({ bus: 'sfx', loop: true });
    for (const name of BED_NAMES) expect(BANK[name]).toMatchObject({ bus: 'music', loop: true });
    for (const name of NOTE_NAMES) expect(BANK[name].bus).toBe('music');
  });

  it('sample every instrument closely enough that no note is bent far', () => {
    for (const inst of INSTRUMENT_IDS) {
      const bases = INSTRUMENTS[inst];
      for (let i = 1; i < bases.length; i++) {
        expect(bases[i]! - bases[i - 1]!).toBeLessThanOrEqual(7);
      }
      for (const base of bases) expect(NOTE_NAMES).toContain(noteName(inst, base));
    }
  });
});

describe('every sound, rendered and measured', () => {
  it.each(SOUND_NAMES.map((n) => [n]))('%s is clean', (name) => {
    const recipe = BANK[name];
    const { channels, sampleRate } = sound(name);
    const x = m(name);
    expect(sampleRate).toBe(SAMPLE_RATE);
    expect(channels.length).toBeGreaterThanOrEqual(1);
    expect(channels.length).toBeLessThanOrEqual(2);
    for (const c of channels) expect(c.length).toBe(channels[0]!.length);
    expect(x.bad).toBe(false);

    // Level: finished at its own level, never over the ceiling for its kind.
    expect(x.peak).toBeCloseTo(recipe.level, 3);
    expect(recipe.level).toBeLessThanOrEqual(recipe.bus === 'music' ? MUSIC_CEILING : SFX_CEILING);
    expect(x.peak).toBeGreaterThan(0.05);

    // No standing offset.
    expect(Math.abs(x.dc)).toBeLessThan(0.002);

    if (recipe.loop) {
      // The jump across the seam is no bigger than the jumps the sound makes anyway.
      expect(x.seamStep).toBeLessThanOrEqual(Math.max(0.012, x.maxStep));
      expect(x.seconds).toBeGreaterThanOrEqual(4);
    } else {
      // Starts and ends at silence, so it can never click.
      expect(x.first).toBeLessThan(1e-4);
      expect(x.last).toBeLessThan(1e-4);
      expect(x.seconds).toBeGreaterThan(0.04);
      expect(x.seconds).toBeLessThan(6);
    }
  });

  it('keeps interface sounds short and under the game sounds', () => {
    for (const name of UI_SFX) {
      expect(m(name).seconds).toBeLessThan(0.6);
      expect(BANK[name].level).toBeLessThanOrEqual(0.25);
    }
    expect(BANK.move.level).toBeLessThan(BANK.chip.level);
  });

  it('keeps sounds that repeat often short', () => {
    for (const name of ['strike1', 'strike2', 'strike3', 'hit', 'sidestep', 'gather'] as const) {
      expect(m(name).seconds).toBeLessThan(0.45);
    }
  });

  /** Sign changes per second of the first channel: a plain measure of how bright a sound is. */
  const crossings = (name: SoundName): number => {
    const c = sound(name).channels[0]!;
    let n = 0;
    for (let i = 1; i < c.length; i++) if (c[i]! >= 0 !== c[i - 1]! >= 0) n++;
    return n / (c.length / SAMPLE_RATE);
  };

  it('makes the low-flame warning soft, low and seldom: a worry, not an alarm', () => {
    const r = BANK.flameLow;
    // Quieter than every hit and hurt, and than the cold telegraph it must never be taken for.
    for (const loud of ['hurt', 'hit', 'telegraph', 'startle', 'fall'] as const) {
      expect(r.level).toBeLessThan(BANK[loud].level);
    }
    expect(r.level).toBeLessThanOrEqual(0.24);
    expect(r.minGap).toBeGreaterThanOrEqual(5);
    expect(r.maxVoices).toBe(1);
    // It carries a small tune, so it is never bent.
    expect(r.vary).toBeUndefined();
    expect(m('flameLow').seconds).toBeGreaterThan(1);
    expect(m('flameLow').seconds).toBeLessThan(3.5);
    // No hard front edge: no jump bigger than a 650 Hz tone at its level would make.
    expect(m('flameLow').maxStep).toBeLessThan(0.02);
    // Low and round: darker than the chime and than the cold telegraph.
    expect(crossings('flameLow')).toBeLessThan(crossings('berryTimed') * 0.6);
    expect(crossings('flameLow')).toBeLessThan(crossings('telegraph'));
    // Only warnings are rate-limited.
    for (const name of SFX_NAMES) {
      if (name !== 'flameLow') expect(BANK[name].minGap, name).toBeUndefined();
    }
  });

  it('makes the well-timed berry a bright chime over the plain bite', () => {
    // A clear pitched ring, where the bite is a short crunch.
    expect(m('berryTimed').seconds).toBeGreaterThan(m('eat').seconds);
    expect(crossings('berryTimed')).toBeGreaterThan(1500);
    expect(m('berryTimed').seconds).toBeLessThan(1.6);
    expect(BANK.berryTimed.level).toBeLessThanOrEqual(BANK.eat.level + 0.06);
    expect(BANK.berryTimed.vary).toBeUndefined();
  });

  it('gives the curious look its own soft chirp: short, high and under the trust steps', () => {
    expect(m('curious').seconds).toBeLessThan(0.8);
    expect(crossings('curious')).toBeGreaterThan(crossings('trustUp'));
    expect(BANK.curious.level).toBeLessThanOrEqual(BANK.trustUp.level);
    expect(BANK.curious.bus).toBe('sfx');
  });

  it('makes the gather ring close with a short pop, a little over the pick itself', () => {
    expect(m('gatherDone').seconds).toBeLessThan(0.6);
    expect(BANK.gatherDone.level).toBeGreaterThan(BANK.gather.level);
    expect(BANK.gatherDone.level).toBeLessThanOrEqual(0.32);
    // The pop is at the front: the first 60 ms carry more than the next 60.
    const c = sound('gatherDone').channels[0]!;
    const w = Math.floor(0.06 * SAMPLE_RATE);
    let a = 0;
    let b = 0;
    for (let i = 0; i < w; i++) {
      a += c[i]! * c[i]!;
      b += c[w + i]! * c[w + i]!;
    }
    expect(a).toBeGreaterThan(b);
  });

  it('makes the third strike the heaviest and each strike a step higher', () => {
    expect(BANK.strike3.level).toBeGreaterThan(BANK.strike1.level);
    expect(m('strike3').rmsDb).toBeGreaterThan(m('strike1').rmsDb);
  });

  it('makes the telegraph rise: its second half is louder than its first', () => {
    const c = sound('telegraph').channels[0]!;
    const half = c.length >> 1;
    let a = 0;
    let b = 0;
    for (let i = 0; i < half; i++) {
      a += c[i]! * c[i]!;
      b += c[half + i]! * c[half + i]!;
    }
    expect(b).toBeGreaterThan(a * 2);
    expect(m('telegraph').seconds).toBeCloseTo(0.9, 1);
  });

  it('is deterministic', () => {
    for (const name of ['hit', 'kilnBreath', 'hearthCrackle', noteName('pluck', 66)] as const) {
      const again = renderSound(name).channels;
      const first = sound(name).channels;
      expect(again.length).toBe(first.length);
      for (let ch = 0; ch < first.length; ch++) expect(again[ch]).toEqual(first[ch]);
    }
  });

  it('wraps every loop smoothly in slope as well as level', () => {
    for (const name of [...LOOP_NAMES, ...BED_NAMES]) {
      for (const c of sound(name).channels) {
        const n = c.length;
        // Largest change of slope inside the loop, against the change of slope at the seam.
        let inside = 0;
        for (let i = 2; i < n; i++) {
          inside = Math.max(inside, Math.abs(c[i]! - 2 * c[i - 1]! + c[i - 2]!));
        }
        const seam = Math.max(
          Math.abs(c[0]! - 2 * c[n - 1]! + c[n - 2]!),
          Math.abs(c[1]! - 2 * c[0]! + c[n - 1]!),
        );
        expect(seam).toBeLessThanOrEqual(Math.max(0.01, inside));
      }
    }
  });
});

describe('the mix', () => {
  const gameLevels = [...GAME_SFX, ...BLESSINGS].map((n) => BANK[n].level).sort((a, b) => a - b);
  const medianSfx = gameLevels[gameLevels.length >> 1]!;

  it.each(MOODS.map((mood) => [mood]))('%s sits under the sound effects', (mood) => {
    // Four phrases of the mood, mixed as the director plays it.
    const x = measure(mixdown(mood, 32, 1, sound));
    expect(x.bad).toBe(false);
    // Peaks under -9 dBFS and under a typical game sound; the body of it far quieter.
    expect(x.peak).toBeLessThan(0.355);
    expect(x.peak).toBeLessThan(medianSfx);
    expect(x.rmsDb).toBeLessThan(-24);
    // And it is not silence.
    expect(x.rmsDb).toBeGreaterThan(-40);
  });

  it('plays the fights louder than the hearth, and the hearth quietest at night', () => {
    const db = (mood: (typeof MOODS)[number]) => measure(mixdown(mood, 32, 1, sound)).rmsDb;
    const home = Math.max(db('hearthDay'), db('hearthNight'));
    for (const fight of ['warden', 'finale'] as const)
      expect(db(fight)).toBeGreaterThan(home + 1.5);
    expect(db('blight')).toBeGreaterThan(home);
    // The menus and the book never play over a fight's level.
    expect(db('title')).toBeLessThan(db('warden'));
  });

  it('leaves headroom when the loudest things happen at once', () => {
    // Loudest mood + the two loudest game sounds + ambience + hum, all peaking together.
    let music = 0;
    for (const mood of MOODS) music = Math.max(music, measure(mixdown(mood, 16, 1, sound)).peak);
    const top = gameLevels.slice(-2).reduce((a, b) => a + b, 0);
    expect(music + top + BANK.hearthCrackle.level + BANK.trustHum.level).toBeLessThan(1.6);
  });
});
