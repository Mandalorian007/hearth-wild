import { describe, expect, it } from 'vitest';
import {
  BEATS_PER_BAR,
  barSeconds,
  beatSeconds,
  degreeToMidi,
  HOME_ROOT,
  hash01,
  midiToFreq,
  nearestBase,
  rateFor,
  SCALES,
  THEME,
  THEME_BARS,
  THEME_BASS,
  themeBar,
} from './theory';

describe('notes and scales', () => {
  it('turns MIDI notes into frequencies', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6);
    expect(midiToFreq(57)).toBeCloseTo(220, 6);
    expect(midiToFreq(HOME_ROOT)).toBeCloseTo(293.665, 2);
  });

  it('turns semitones and cents into playback rates', () => {
    expect(rateFor(0)).toBe(1);
    expect(rateFor(12)).toBeCloseTo(2, 9);
    expect(rateFor(-12)).toBeCloseTo(0.5, 9);
    expect(rateFor(0, 100)).toBeCloseTo(rateFor(1), 9);
  });

  it('has five-note scales that share the tonic and the fifth', () => {
    for (const steps of Object.values(SCALES)) {
      expect(steps).toHaveLength(5);
      expect(steps[0]).toBe(0);
      expect(steps).toContain(7);
      expect([...steps].sort((a, b) => a - b)).toEqual([...steps]);
    }
  });

  it('walks degrees through octaves in both directions', () => {
    expect(degreeToMidi(62, 'major', 0)).toBe(62);
    expect(degreeToMidi(62, 'major', 4)).toBe(71);
    expect(degreeToMidi(62, 'major', 5)).toBe(74);
    expect(degreeToMidi(62, 'major', 7)).toBe(78);
    expect(degreeToMidi(62, 'major', -1)).toBe(59);
    expect(degreeToMidi(62, 'major', -5)).toBe(50);
    expect(degreeToMidi(62, 'minor', 1)).toBe(65);
    expect(degreeToMidi(62, 'minor', -1)).toBe(60);
  });

  it('picks the nearest sampled pitch', () => {
    expect(nearestBase(62, [45, 52, 59, 66])).toEqual({ base: 59, semis: 3 });
    expect(nearestBase(40, [45, 52])).toEqual({ base: 45, semis: -5 });
    expect(nearestBase(52, [45, 52, 59])).toEqual({ base: 52, semis: 0 });
  });

  it('keeps time', () => {
    expect(beatSeconds(60)).toBe(1);
    expect(barSeconds(60)).toBe(BEATS_PER_BAR);
    expect(barSeconds(90)).toBeCloseTo(2, 9);
  });
});

describe('the home theme', () => {
  it('fills eight bars of three beats exactly, with no overlaps', () => {
    let cursor = 0;
    for (const note of THEME) {
      expect(note.bar * BEATS_PER_BAR + note.beat).toBe(cursor);
      cursor += note.beats;
    }
    expect(cursor).toBe(THEME_BARS * BEATS_PER_BAR);
    expect(THEME_BASS).toHaveLength(THEME_BARS);
  });

  it('stays within an octave, moves mostly by step, and comes home', () => {
    for (const note of THEME) {
      expect(note.degree).toBeGreaterThanOrEqual(0);
      expect(note.degree).toBeLessThanOrEqual(5);
    }
    const leaps = THEME.slice(1).filter((n, i) => Math.abs(n.degree - THEME[i]!.degree) > 2);
    expect(leaps).toHaveLength(0);
    expect(THEME[THEME.length - 1]!.degree).toBe(0);
    // The question (bar 3) ends away from home; only the answer resolves.
    expect(themeBar(3)[0]!.degree).not.toBe(0);
  });

  it('gives every bar at least one note', () => {
    for (let bar = 0; bar < THEME_BARS; bar++) expect(themeBar(bar).length).toBeGreaterThan(0);
  });
});

describe('hash01', () => {
  it('is deterministic and stays in 0..1', () => {
    for (let i = 0; i < 200; i++) {
      const v = hash01(3, i, 7);
      expect(v).toBe(hash01(3, i, 7));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('spreads evenly enough to roll chances with', () => {
    let low = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (hash01(1, i, 11) < 0.25) low++;
    expect(low / n).toBeGreaterThan(0.21);
    expect(low / n).toBeLessThan(0.29);
    expect(hash01(1, 2, 3)).not.toBe(hash01(2, 1, 3));
  });
});
