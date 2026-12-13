import { describe, expect, it } from 'vitest';
import { NOTE_NAMES } from './bank';
import {
  ENDING_CUE_BARS,
  ENDING_CUE_BPM,
  ENDING_CUE_SECONDS,
  endingCue,
  playEndingCue,
} from './ending-cue';
import { MOOD_DEFS } from './moods';
import { HOME_ROOT, SCALES } from './theory';

describe('the finale cue', () => {
  it('is the same every time, in time order, inside its five bars', () => {
    const a = endingCue();
    expect(endingCue()).toEqual(a);
    expect(a.length).toBeGreaterThan(20);
    for (let i = 1; i < a.length; i++) expect(a[i]!.at).toBeGreaterThanOrEqual(a[i - 1]!.at);
    expect(a[0]!.at).toBe(0);
    expect(a.at(-1)!.at).toBeLessThan(ENDING_CUE_SECONDS);
    expect(ENDING_CUE_BARS).toBe(5);
  });

  it('keeps the warm ending’s tempo, so the music that follows keeps its step', () => {
    expect(ENDING_CUE_BPM).toBe(MOOD_DEFS.endingWarm.bpm);
  });

  it('plays only notes of home’s warm scale, on sounds that exist, never loud or bent far', () => {
    const steps: readonly number[] = SCALES.major;
    for (const n of endingCue()) {
      const pitch = (((n.midi - HOME_ROOT) % 12) + 12) % 12;
      expect(steps, `${n.sound} at ${n.at}`).toContain(pitch);
      expect(NOTE_NAMES).toContain(n.sound);
      expect(n.gain).toBeGreaterThan(0);
      expect(n.gain).toBeLessThanOrEqual(0.7);
      expect(Math.abs(n.pan)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(Math.log2(n.rate) * 12)).toBeLessThanOrEqual(4);
    }
  });

  it('comes home: the tune ends on the tonic and the last sound is a chord of home', () => {
    const cue = endingCue();
    const lead = cue.filter((n) => n.lead);
    expect(lead.length).toBe(8);
    expect(lead.at(-1)!.midi).toBe(HOME_ROOT);
    const rolled = cue.slice(-5).map((n) => (((n.midi - HOME_ROOT) % 12) + 12) % 12);
    for (const p of rolled) expect([0, 4, 7]).toContain(p);
  });

  it('plays on the music bus, skips sounds that are not defined, and can be stopped', () => {
    const played: { sound: string; bus: string; delay: number }[] = [];
    let stopped = 0;
    const stop = playEndingCue(
      {
        has: (name) => !name.startsWith('note.bell'),
        play: (sound, o) => {
          played.push({ sound, bus: o.bus, delay: o.delay });
          return { stop: () => void stopped++ };
        },
      },
      0.5,
    );
    const plucks = endingCue().filter((n) => n.sound.startsWith('note.pluck'));
    expect(played.length).toBe(plucks.length);
    expect(played.every((p) => p.bus === 'music' && p.delay >= 0.5)).toBe(true);
    stop();
    expect(stopped).toBe(plucks.length);
    stop();
    expect(stopped).toBe(plucks.length);
  });
});
