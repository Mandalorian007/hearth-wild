/**
 * Mix a stretch of a mood down to samples without an audio device: the same plan, samples,
 * rates, gains and pans the director gives the engine. Nobody can listen in a test run, so
 * this is how the music's loudness against the sound effects is checked.
 */
import type { RenderedSound, SoundName } from './bank';
import { MOOD_DEFS, type Mood } from './moods';
import { scheduleBar } from './music';
import { type Channels, SAMPLE_RATE } from './synth';
import { barSeconds, rateFor } from './theory';

export function mixdown(
  mood: Mood,
  bars: number,
  seed: number,
  sound: (name: SoundName) => RenderedSound,
): Channels {
  const def = MOOD_DEFS[mood];
  const barLen = barSeconds(def.bpm);
  const n = Math.round(bars * barLen * SAMPLE_RATE);
  const out: Channels = [new Float32Array(n), new Float32Array(n)];

  // The bed loops at the mood's key, wrapping round its seam as the engine's loop does.
  const bed = sound(def.bed).channels;
  const bedRate = rateFor(def.key ?? 0);
  for (let c = 0; c < 2; c++) {
    const src = bed[c] ?? bed[0]!;
    const dst = out[c]!;
    const len = src.length;
    for (let i = 0; i < n; i++) {
      const pos = (i * bedRate) % len;
      const j = pos | 0;
      const a = src[j]!;
      dst[i] = (a + (src[j + 1 === len ? 0 : j + 1]! - a) * (pos - j)) * def.bedGain;
    }
  }

  for (let bar = 0; bar < bars; bar++) {
    for (const note of scheduleBar(mood, bar, seed)) {
      const src = sound(note.sound).channels;
      const start = Math.round((bar * barLen + note.at) * SAMPLE_RATE);
      const length = Math.floor((src[0]!.length - 1) / note.rate);
      // Balance pan: the far side is turned down, the near side left alone.
      const side = [Math.min(1, 1 - note.pan), Math.min(1, 1 + note.pan)];
      for (let c = 0; c < 2; c++) {
        const s = src[c] ?? src[0]!;
        const dst = out[c]!;
        const g = note.gain * side[c]!;
        for (let i = 0; i < length && start + i < n; i++) {
          const pos = i * note.rate;
          const j = pos | 0;
          const a = s[j]!;
          dst[start + i]! += (a + (s[j + 1]! - a) * (pos - j)) * g;
        }
      }
    }
  }
  return out;
}
