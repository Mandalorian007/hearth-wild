import { describe, expect, it } from 'vitest';
import { BED_NAMES, INSTRUMENTS, NOTE_NAMES } from './bank';
import { barSignature, fitRange, MOOD_DEFS, MOODS, phraseKind, planBar } from './moods';
import { scheduleBar } from './music';
import { BEATS_PER_BAR, barSeconds, HOME_ROOT, SCALES, THEME_BARS, themeBar } from './theory';

/** The step of the scale a note is, counted from the root of the key it is played in. */
const pitchClass = (midi: number, key = 0) => (((midi - HOME_ROOT - key) % 12) + 12) % 12;

describe('the moods', () => {
  it('are the nine of contract C8 and the six of the road, each with a definition', () => {
    expect([...MOODS]).toEqual([
      'title',
      'hearthDay',
      'hearthNight',
      'blight',
      'warden',
      'meadow',
      'finale',
      'endingWarm',
      'endingCold',
      'highDraught',
      'greenwake',
      'lowFens',
      'shalefall',
      'cinderSteps',
      'stormfield',
    ]);
    expect(Object.keys(MOOD_DEFS).sort()).toEqual([...MOODS].sort());
  });

  it('are slow, use a real bed, and keep their gains modest', () => {
    for (const mood of MOODS) {
      const d = MOOD_DEFS[mood];
      expect(d.bpm).toBeGreaterThanOrEqual(40);
      expect(d.bpm).toBeLessThanOrEqual(100);
      expect(BED_NAMES).toContain(d.bed);
      for (const g of [d.bedGain, d.leadGain, d.arp?.gain, d.bass?.gain, d.echo?.gain]) {
        if (g !== undefined) expect(g).toBeLessThanOrEqual(0.65);
      }
    }
  });

  it('play warm moods in the major on a warm bed and cold ones in the minor on the cold bed', () => {
    for (const mood of ['title', 'hearthDay', 'hearthNight', 'meadow', 'endingWarm'] as const) {
      expect(MOOD_DEFS[mood].scale).toBe('major');
      expect(MOOD_DEFS[mood].bed).not.toBe('bedCold');
    }
    for (const mood of ['blight', 'warden', 'finale', 'endingCold'] as const) {
      expect(MOOD_DEFS[mood].scale).toBe('minor');
      expect(MOOD_DEFS[mood].bed).toBe('bedCold');
      expect(MOOD_DEFS[mood].lead).toBe('glass');
      expect(MOOD_DEFS[mood].detune).toBeGreaterThan(MOOD_DEFS.hearthDay.detune);
    }
  });

  it('thin the home tune at night and make the blight sparse', () => {
    const count = (mood: (typeof MOODS)[number]) => {
      let n = 0;
      for (let bar = 0; bar < 160; bar++) n += planBar(mood, bar, 1).length;
      return n;
    };
    expect(count('hearthNight')).toBeLessThan(count('hearthDay') * 0.6);
    expect(count('blight')).toBeLessThan(count('hearthDay') * 0.5);
    expect(count('meadow')).toBeLessThan(count('hearthDay') * 0.5);
  });
});

describe('planBar', () => {
  it('is deterministic in mood, bar and seed', () => {
    for (const mood of MOODS) {
      for (const bar of [0, 5, 17, 123]) {
        expect(planBar(mood, bar, 7)).toEqual(planBar(mood, bar, 7));
      }
    }
    expect(planBar('hearthDay', 9, 1)).not.toEqual(planBar('hearthDay', 9, 2));
  });

  it.each(MOODS.map((mood) => [mood]))('%s: every note is playable and in its scale', (mood) => {
    const def = MOOD_DEFS[mood];
    const allowed = new Set<number>(SCALES[def.scale]);
    for (let bar = 0; bar < 240; bar++) {
      for (const e of planBar(mood, bar, 3)) {
        expect(e.beat).toBeGreaterThanOrEqual(0);
        expect(e.beat).toBeLessThan(BEATS_PER_BAR + 0.1);
        expect(e.gain).toBeGreaterThan(0);
        expect(e.gain).toBeLessThanOrEqual(0.65);
        expect(Math.abs(e.pan)).toBeLessThanOrEqual(1);
        expect(Math.abs(e.cents)).toBeLessThanOrEqual(def.detune);
        if (e.inst !== 'thump' && e.inst !== 'knock') {
          expect(allowed.has(pitchClass(e.midi, def.key))).toBe(true);
        }
        const bases = INSTRUMENTS[e.inst];
        expect(e.midi).toBeGreaterThanOrEqual(bases[0] - 5);
        expect(e.midi).toBeLessThanOrEqual(bases[bases.length - 1]! + 5);
      }
    }
  });

  it('states the tune in the first phrase of every mood, on the mood own scale', () => {
    for (const mood of MOODS) {
      const def = MOOD_DEFS[mood];
      expect(phraseKind(mood, 0, 99)).toBe('theme');
      for (let bar = 0; bar < (def.unresolved ? 6 : THEME_BARS); bar++) {
        const lead = planBar(mood, bar, 99).filter(
          (e) => e.inst === def.lead && Math.abs(e.pan + 0.1) < 1e-9,
        );
        const want = themeBar(bar).map((t) => SCALES[def.scale][t.degree % 5]!);
        expect(lead.map((e) => pitchClass(e.midi, def.key))).toEqual(want);
      }
    }
  });

  it('plays the same degrees warm and cold: the blight is home in the minor', () => {
    const warm = planBar('title', 0, 1).filter((e) => e.inst === MOOD_DEFS.title.lead);
    const cold = planBar('blight', 0, 1).filter((e) => e.inst === MOOD_DEFS.blight.lead);
    const degrees = (notes: typeof warm, scale: 'major' | 'minor') =>
      notes
        .slice(0, 2)
        .map((e) => (SCALES[scale] as readonly number[]).indexOf(pitchClass(e.midi)));
    expect(degrees(cold, 'minor')).toEqual(degrees(warm, 'major'));
  });

  it('never lets the cold ending come home', () => {
    for (let phrase = 0; phrase < 30; phrase++) {
      for (const barIn of [6, 7]) {
        const bar = phrase * THEME_BARS + barIn;
        if (phraseKind('endingCold', bar, 1) !== 'theme') continue;
        expect(
          planBar('endingCold', bar, 1).filter(
            (e) => e.inst === 'glass' && e.pan < 0 && e.pan > -0.2,
          ),
        ).toHaveLength(0);
      }
    }
  });

  it('does not repeat itself over ten minutes and more', () => {
    for (const mood of MOODS) {
      const bars = Math.ceil((12 * 60) / barSeconds(MOOD_DEFS[mood].bpm));
      const phrases = new Set<string>();
      const kinds = new Set<string>();
      let total = 0;
      for (let p = 0; p * THEME_BARS < bars; p++) {
        let sig = '';
        for (let b = 0; b < THEME_BARS; b++) {
          sig += `${barSignature(planBar(mood, p * THEME_BARS + b, 1))}|`;
        }
        phrases.add(sig);
        kinds.add(phraseKind(mood, p * THEME_BARS, 1));
        total++;
      }
      // Nearly every eight-bar phrase is different from every other.
      expect(phrases.size).toBeGreaterThanOrEqual(Math.floor(total * 0.9));
      expect(kinds.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('never leaves the tune out for two phrases running', () => {
    for (const mood of MOODS) {
      for (let p = 1; p < 200; p++) {
        const a = phraseKind(mood, p * THEME_BARS, 5);
        const b = phraseKind(mood, (p + 1) * THEME_BARS, 5);
        expect(a === 'rest' && b === 'rest').toBe(false);
      }
    }
  });

  it('folds notes into the range an instrument is sampled for', () => {
    expect(fitRange('pluck', 100)).toBeLessThanOrEqual(90);
    expect(fitRange('pluck', 100) % 12).toBe(100 % 12);
    expect(fitRange('glass', 30)).toBeGreaterThanOrEqual(47);
    expect(fitRange('bell', 62)).toBe(62);
  });
});

describe('scheduleBar', () => {
  it('turns notes into samples, times and rates the engine can play', () => {
    for (const mood of MOODS) {
      const len = barSeconds(MOOD_DEFS[mood].bpm);
      for (let bar = 0; bar < 120; bar++) {
        const plan = planBar(mood, bar, 2);
        const sched = scheduleBar(mood, bar, 2);
        expect(sched).toHaveLength(plan.length);
        for (const n of sched) {
          expect(NOTE_NAMES).toContain(n.sound);
          expect(n.at).toBeGreaterThanOrEqual(0);
          expect(n.at).toBeLessThan(len * 1.05);
          // Never bent more than a fourth from the sample's own pitch.
          expect(n.rate).toBeGreaterThan(0.74);
          expect(n.rate).toBeLessThan(1.35);
        }
      }
    }
  });
});
