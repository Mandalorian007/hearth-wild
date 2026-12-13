/**
 * Prints the level table: every sound and every mood built as the game builds it, and measured.
 * `pnpm exec tsx games/hearthwild/audio/levels-print.ts`
 *
 * peak and rms are dBFS of the sound as built. loud is the loudest eighth of a second (0.4 s
 * for a mood), K-weighted, on the LUFS scale; loudA the same through the A curve (nearer to a
 * small speaker). centroid is where the energy sits; pres and air are the shares of it at
 * 2-6 kHz and over 6 kHz. Loops also print what happens where they wrap.
 */
import { aWeight, loudness, seam, tone } from './analyse';
import {
  BANK,
  type RenderedSound,
  renderSound,
  SFX_NAMES,
  SOUND_NAMES,
  type SoundName,
} from './bank';
import { WEIGHT_OF } from './levels';
import { mixdown } from './mixdown';
import { MOOD_DEFS, MOODS } from './moods';
import { measure } from './synth';

const cache = new Map<SoundName, RenderedSound>();
const sound = (n: SoundName): RenderedSound => {
  let s = cache.get(n);
  if (!s) {
    s = renderSound(n);
    cache.set(n, s);
  }
  return s;
};
const f = (x: number, d = 1): string => x.toFixed(d).padStart(7);
const weights = WEIGHT_OF as Record<string, string | undefined>;
const sfx = new Set<string>(SFX_NAMES);

console.log(
  `${'sound'.padEnd(16)}${'class'.padEnd(8)}${'bus'.padEnd(6)}    sec   peak    rms   loud  loudA   centr   pres    air`,
);
for (const n of SOUND_NAMES) {
  const c = sound(n).channels;
  const m = measure(c);
  const t = tone(c);
  let line =
    n.padEnd(16) +
    (sfx.has(n) ? (weights[n] ?? '') : BANK[n].loop ? 'loop' : 'note').padEnd(8) +
    BANK[n].bus.padEnd(6) +
    f(m.seconds, 2) +
    f(m.peakDb) +
    f(m.rmsDb) +
    f(loudness(c).max) +
    f(loudness(c, undefined, aWeight).max) +
    f(t.centroid, 0) +
    f(t.presenceDb) +
    f(t.airDb);
  if (BANK[n].loop) {
    const s = seam(c);
    line += `  wrap: click ${s.clickDb.toFixed(1)} dB, step ${s.stepDb.toFixed(1)} dB`;
  }
  console.log(line);
}

console.log(
  `\n${'mood'.padEnd(16)}key  bpm    sec   peak    rms   loud  whole  loudA   centr   pres    air`,
);
for (const mood of MOODS) {
  const def = MOOD_DEFS[mood];
  const c = mixdown(mood, 32, 1, sound);
  const m = measure(c);
  const l = loudness(c, 0.4);
  const t = tone(c);
  console.log(
    mood.padEnd(16) +
      String(def.key ?? 0).padStart(3) +
      String(def.bpm).padStart(5) +
      f(m.seconds, 1) +
      f(m.peakDb) +
      f(m.rmsDb) +
      f(l.max) +
      f(l.whole) +
      f(loudness(c, 0.4, aWeight).max) +
      f(t.centroid, 0) +
      f(t.presenceDb) +
      f(t.airDb),
  );
}
