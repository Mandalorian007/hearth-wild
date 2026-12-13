import { describe, expect, it } from 'vitest';
import { REGIONS } from '../rules/types';
import { aWeight, aWeightDb, kWeight, loudness, peakOf, seam, tone } from './analyse';
import {
  BANK,
  BED_NAMES,
  LOOP_NAMES,
  type RenderedSound,
  renderSound,
  SFX_NAMES,
  type SfxName,
  type SoundName,
} from './bank';
import { BUS_GAIN, LIMIT, WEIGHT_OF, WEIGHT_ORDER, WEIGHTS } from './levels';
import { mixdown } from './mixdown';
import { MOOD_DEFS, MOODS, type Mood, planBar, REGION_MOODS, regionMood } from './moods';
import { osc, SAMPLE_RATE } from './synth';
import { HOME_ROOT, rateFor, SCALES } from './theory';

// Nobody hears a test run. Every sound is built here as the game builds it and measured the
// way an ear would judge it: how loud it seems, how bright it is, what its loop does at the wrap.
const cache = new Map<SoundName, RenderedSound>();
const sound = (name: SoundName): RenderedSound => {
  let s = cache.get(name);
  if (!s) {
    s = renderSound(name);
    cache.set(name, s);
  }
  return s;
};
const loud = (name: SoundName): number => loudness(sound(name).channels).max;
const loudA = (name: SoundName): number => loudness(sound(name).channels, undefined, aWeight).max;
const db = (gain: number): number => 20 * Math.log10(gain);

const mixes = new Map<Mood, Float32Array[]>();
const mixOf = (mood: Mood): Float32Array[] => {
  let x = mixes.get(mood);
  if (!x) {
    x = mixdown(mood, 32, 1, sound);
    mixes.set(mood, x);
  }
  return x;
};

describe('the meters', () => {
  const sine = (freq: number, gain: number): Float32Array => {
    const c = osc(1, 'sine', freq);
    for (let i = 0; i < c.length; i++) c[i]! *= gain;
    return c;
  };

  it('read a full-scale 1 kHz tone in both speakers as the standard says', () => {
    // BS.1770: a 0 dBFS 997 Hz sine in left and right reads -0.691 + 3.01 - 3.01 + 3.01 LUFS.
    const c = sine(997, 1);
    expect(loudness([c, c]).whole).toBeCloseTo(-0.69, 0);
    expect(loudness([c]).whole).toBeCloseTo(loudness([c, c]).whole, 6);
    // Half the gain is six decibels down.
    expect(loudness([sine(997, 0.5)]).whole).toBeCloseTo(loudness([c]).whole - 6.02, 1);
  });

  it('hear the lows less: the K curve a little, the A curve as the standard tables it', () => {
    const k = (f: number) => loudness([sine(f, 0.5)], 0.4, kWeight).whole;
    expect(k(60)).toBeLessThan(k(1000) - 0.5);
    expect(k(4000)).toBeGreaterThan(k(1000) + 2);
    // IEC 61672 table, to within a decibel through the hearing range.
    const table: [number, number][] = [
      [50, -30.2],
      [100, -19.1],
      [200, -10.9],
      [500, -3.2],
      [1000, 0],
      [2000, 1.2],
      [4000, 1],
      [8000, -1.1],
    ];
    for (const [f, want] of table) expect(Math.abs(aWeightDb(f) - want), `${f} Hz`).toBeLessThan(1);
    const a = (f: number) => loudness([sine(f, 0.5)], 0.4, aWeight).whole;
    expect(a(100) - a(1000)).toBeCloseTo(-19.1, 0);
  });

  it('tell a dark sound from a bright one', () => {
    expect(tone([sine(200, 0.5)]).centroid).toBeGreaterThan(150);
    expect(tone([sine(200, 0.5)]).centroid).toBeLessThan(250);
    expect(tone([sine(3000, 0.5)]).presenceDb).toBeGreaterThan(-0.5);
    expect(tone([sine(200, 0.5)]).presenceDb).toBeLessThan(-40);
    expect(tone([sine(9000, 0.5)]).airDb).toBeGreaterThan(-0.5);
  });

  it('catch a click at the wrap of a loop, and pass a loop that has none', () => {
    // 100 whole turns in a second: wraps with no break.
    const clean = osc(1, 'sine', 100);
    expect(seam([clean]).clickDb).toBeLessThan(1);
    expect(Math.abs(seam([clean]).stepDb)).toBeLessThan(0.5);
    // 100 and a quarter turns: the wrap jumps from the top of the wave to zero.
    const cut = osc(1, 'sine', 100.25);
    expect(seam([cut]).clickDb).toBeGreaterThan(20);
    // A loop that fades over its length steps up in level at the wrap.
    const fading = osc(1, 'sine', 100);
    for (let i = 0; i < fading.length; i++) fading[i]! *= 1 - (0.9 * i) / fading.length;
    expect(seam([fading]).stepDb).toBeGreaterThan(10);
  });
});

describe('nothing clips', () => {
  it.each(Object.keys(BANK).map((n) => [n as SoundName]))('%s stays inside full scale', (name) => {
    const peak = peakOf(sound(name).channels);
    expect(peak).toBeLessThanOrEqual(0.5 + 1e-6);
    expect(peak).toBeGreaterThan(0.05);
  });

  it.each(MOODS.map((m) => [m]))('%s: the music peaks under -9 dBFS', (mood) => {
    expect(peakOf(mixOf(mood))).toBeLessThan(0.355);
  });

  it('with a whole fight going off at once, as played, the limiter is not needed', () => {
    // The loudest mood at its loudest moment, and on that same instant: the three highest
    // peaking game sounds, a button, the wind and the trust hum, through the mixer as it starts.
    let mood: Mood = 'finale';
    for (const m of MOODS) if (peakOf(mixOf(m)) > peakOf(mixOf(mood))) mood = m;
    const music = mixOf(mood);
    let at = 0;
    for (let i = 0; i < music[0]!.length; i++) {
      if (Math.abs(music[0]![i]!) > Math.abs(music[0]![at]!)) at = i;
    }
    const top = SFX_NAMES.filter((n) => BANK[n].bus === 'sfx')
      .sort((x, y) => BANK[y].level - BANK[x].level)
      .slice(0, 3);
    const parts: [SoundName, number][] = [
      ...top.map((n) => [n, BUS_GAIN.sfx] as [SoundName, number]),
      ['deny', BUS_GAIN.ui],
      ['blightWind', BUS_GAIN.sfx],
      ['trustHum', BUS_GAIN.sfx],
    ];
    const n = 2 * SAMPLE_RATE;
    let peak = 0;
    for (let c = 0; c < 2; c++) {
      const sum = new Float32Array(n);
      for (let i = 0; i < n; i++) sum[i] = (music[c]![at + i] ?? 0) * BUS_GAIN.music;
      for (const [name, gain] of parts) {
        const chans = sound(name).channels;
        const src = chans[c] ?? chans[0]!;
        for (let i = 0; i < n && i < src.length; i++) sum[i]! += src[i]! * gain;
      }
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(sum[i]!) * BUS_GAIN.master);
    }
    // (Were every one of them to peak on the very same sample the sum would pass full scale,
    // and the engine's limiter would catch it. That is what it is there for.)
    expect(peak).toBeLessThan(LIMIT);
    expect(peak).toBeGreaterThan(0.2);
  });
});

describe('sounds of the same weight sit at the same level', () => {
  it('puts every sound in a class', () => {
    expect(Object.keys(WEIGHT_OF).sort()).toEqual([...SFX_NAMES].sort());
  });

  it.each(SFX_NAMES.map((n) => [n, WEIGHT_OF[n]] as const))(
    '%s seems as loud as a sound of its class (%s) should',
    (name, weight) => {
      const w = WEIGHTS[weight];
      expect(Math.abs(loud(name) - w.target)).toBeLessThanOrEqual(w.within);
    },
  );

  it('orders the classes: what matters more is louder, and no two classes overlap by much', () => {
    for (let i = 1; i < WEIGHT_ORDER.length; i++) {
      expect(WEIGHTS[WEIGHT_ORDER[i]!].target).toBeLessThan(WEIGHTS[WEIGHT_ORDER[i - 1]!].target);
    }
    const mean = (weight: string): number => {
      const names = SFX_NAMES.filter((n) => WEIGHT_OF[n] === weight);
      return names.reduce((a, n) => a + loud(n), 0) / names.length;
    };
    for (let i = 1; i < WEIGHT_ORDER.length; i++) {
      expect(mean(WEIGHT_ORDER[i]!)).toBeLessThan(mean(WEIGHT_ORDER[i - 1]!));
    }
    // A thing you do over and over is clearly under a blow; a small sign clearly under that.
    expect(mean('action')).toBeLessThan(mean('impact') - 2);
    expect(mean('soft')).toBeLessThan(mean('action') - 2);
  });

  it('gives the six blessings one weight: none is the loud one or the weak one', () => {
    const six = ['galeStep', 'rootSnare', 'tideWall', 'stoneSkin', 'kilnBreath', 'chainSpark'];
    const all = six.map((n) => loud(n as SfxName));
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(2);
  });

  it('makes the biggest moments the loudest things, and the daily supper not one of them', () => {
    for (const big of ['wardenFreed', 'rankUp', 'befriended', 'stageClear'] as const) {
      expect(loud(big)).toBeGreaterThan(loud('supper') + 1);
      expect(loud(big)).toBeGreaterThan(loud('hurt'));
    }
    // The fall is long and low: it was the loudest sound in the game and should not be.
    expect(loud('fall')).toBeLessThanOrEqual(loud('stageClear') + 0.5);
    // Supper and the lamps are the same kind of news.
    expect(Math.abs(loud('supper') - loud('lampsOn'))).toBeLessThan(1);
  });

  it('keeps a heal in a fight audible, and the well-timed one over the plain one', () => {
    expect(loud('eat')).toBeGreaterThan(loud('gather') + 1);
    expect(loud('berryTimed')).toBeGreaterThan(loud('eat') + 1.5);
  });

  it('keeps every sound loud enough for a small speaker to give it at all', () => {
    // Through the A curve a low thud counts for far less. Nothing a player must hear may
    // fall away to nothing there (the two interface taps are let off).
    for (const name of SFX_NAMES) {
      if (WEIGHT_OF[name] === 'tick') continue;
      expect(loudA(name), name).toBeGreaterThan(-30);
    }
    // The blows that tell you the lantern was hit keep some middle to them.
    expect(loudA('hurt')).toBeGreaterThan(-24);
    expect(tone(sound('hurt').channels).centroid).toBeGreaterThan(300);
    expect(loudA('stoneSkin')).toBeGreaterThan(-27);
  });

  it('keeps the bright sounds from being the loud ones', () => {
    // A sound with most of its energy where the ear is keenest is never in the top class,
    // and never louder through the A curve than the fanfares.
    const fanfare = Math.max(loudA('stageClear'), loudA('broken'));
    for (const name of SFX_NAMES) {
      const t = tone(sound(name).channels);
      if (t.presenceDb + 1e-9 < -6 && t.airDb < -6) continue;
      expect(WEIGHT_OF[name], name).not.toBe('event');
      expect(loudA(name), name).toBeLessThan(fanfare - 1.5);
    }
  });
});

describe('the quiet signs nobody has heard on speakers', () => {
  const played = (name: SfxName, gain = 1): number =>
    loud(name) + db(gain * BUS_GAIN[BANK[name].bus]);
  const musicPlayed = (mood: Mood): number => loudness(mixOf(mood), 0.4).max + db(BUS_GAIN.music);

  it('curious: a soft round chirp, under the trust steps it comes before', () => {
    const t = tone(sound('curious').channels);
    // In the middle of the ear's range, with next to nothing where harshness lives.
    expect(t.centroid).toBeGreaterThan(900);
    expect(t.centroid).toBeLessThan(2200);
    expect(t.presenceDb).toBeLessThan(-15);
    expect(t.airDb).toBeLessThan(-45);
    // Under the step a liked answer gets (played at 0.9), in loudness and not only in peak.
    expect(played('curious')).toBeLessThan(played('trustUp', 0.9) - 0.5);
    expect(loudA('curious')).toBeLessThan(loudA('trustUp'));
    // It is the softest of the meadow's signs, but not lost: over the meadow's music as
    // played, and never by more than the trust step is.
    const meadow = musicPlayed('meadow');
    expect(played('curious')).toBeGreaterThan(meadow + 3);
    expect(played('curious')).toBeLessThan(meadow + 10);
  });

  it('deny (the "no"): low and round, the opposite of a buzzer', () => {
    const t = tone(sound('deny').channels);
    expect(t.centroid).toBeLessThan(400);
    expect(t.presenceDb).toBeLessThan(-30);
    // Never over a blow, at any gain a scene plays it at.
    expect(played('deny')).toBeLessThan(played('hit') - 3);
    // On a small speaker it is the quietest button, not the loudest.
    expect(loudA('deny')).toBeLessThan(loudA('confirm'));
    expect(loudA('deny')).toBeGreaterThan(-30);
  });

  it('supper (also the late supper): warm, not sharp, and a cue rather than a fanfare', () => {
    const t = tone(sound('supper').channels);
    expect(t.centroid).toBeLessThan(800);
    expect(t.presenceDb).toBeLessThan(-15);
    expect(WEIGHT_OF.supper).toBe('cue');
    // Clear over the hearth's music at night and by day, as played.
    for (const mood of ['hearthDay', 'hearthNight'] as const) {
      expect(played('supper')).toBeGreaterThan(musicPlayed(mood) + 6);
      expect(played('supper')).toBeLessThan(musicPlayed(mood) + 16);
    }
  });
});

describe('harm reads cold, home reads warm', () => {
  const bright = (name: SoundName) => tone(sound(name).channels);

  it('makes each cold thing brighter and airier than the warm thing it stands against', () => {
    const pairs: [cold: SoundName, warm: SoundName][] = [
      ['bedCold', 'bedWarm'],
      ['blightWind', 'hearthCrackle'],
      ['telegraph', 'flameLow'],
      ['broken', 'lightReturned'],
      ['trustDown', 'supper'],
    ];
    for (const [cold, warm] of pairs) {
      expect(bright(cold).centroid, `${cold} over ${warm}`).toBeGreaterThan(bright(warm).centroid);
      expect(bright(cold).presenceDb, `${cold} over ${warm}`).toBeGreaterThan(
        bright(warm).presenceDb,
      );
    }
  });

  it('plays every mood of the road cold and every mood of home warm', () => {
    for (const mood of [...REGION_MOODS, 'blight', 'warden', 'endingCold'] as const) {
      const def = MOOD_DEFS[mood];
      expect([def.scale, def.bed, def.lead], mood).toEqual(['minor', 'bedCold', 'glass']);
      expect(def.detune ?? 0, mood).toBeGreaterThan(MOOD_DEFS.hearthDay.detune ?? 0);
    }
    for (const mood of ['title', 'hearthDay', 'hearthNight', 'meadow', 'endingWarm'] as const) {
      expect(MOOD_DEFS[mood].scale, mood).toBe('major');
      expect(MOOD_DEFS[mood].bed, mood).not.toBe('bedCold');
      expect(MOOD_DEFS[mood].lead, mood).not.toBe('glass');
    }
  });
});

describe('the loops', () => {
  it.each([...LOOP_NAMES, ...BED_NAMES].map((n) => [n]))('%s wraps with no click', (name) => {
    const s = seam(sound(name).channels);
    // The wrap is no sharper than the loop's own sound, and its level does not jump.
    expect(s.clickDb).toBeLessThanOrEqual(0.5);
    expect(Math.abs(s.stepDb)).toBeLessThan(3);
  });

  it('wraps the beds with no click in every key they are played in', () => {
    // A bed bent to a region's key is read between its samples, round the wrap. Build two
    // turns of it as the mixdown does and look at the joins.
    for (const mood of MOODS) {
      const def = MOOD_DEFS[mood];
      const rate = rateFor(def.key ?? 0);
      for (const src of sound(def.bed).channels) {
        const len = src.length;
        const turn = Math.ceil(len / rate);
        const at = (i: number): number => {
          const pos = (i * rate) % len;
          const j = pos | 0;
          const a = src[j]!;
          return a + (src[j + 1 === len ? 0 : j + 1]! - a) * (pos - j);
        };
        const bend = (i: number): number => Math.abs(at(i + 1) - 2 * at(i) + at(i - 1));
        let join = 0;
        for (let i = turn - 48; i <= turn + 48; i++) join = Math.max(join, bend(i));
        let inside = 0;
        for (let i = 1; i < turn - 48; i += 1) inside = Math.max(inside, bend(i));
        expect(join, `${mood} ${def.bed}`).toBeLessThanOrEqual(inside * 1.06);
      }
    }
  });

  it('keeps the loops under what plays over them', () => {
    // Ambience and beds are the floor of the mix: under every sound that is not a tap.
    const floor = Math.max(...[...LOOP_NAMES, ...BED_NAMES].map((n) => loud(n)));
    for (const name of SFX_NAMES) {
      if (WEIGHT_OF[name] === 'impact' || WEIGHT_OF[name] === 'event' || WEIGHT_OF[name] === 'cue')
        expect(loud(name), name).toBeGreaterThan(floor + 1.5);
    }
  });
});

describe('the music', () => {
  const whole = (mood: Mood): number => loudness(mixOf(mood), 0.4).whole;
  const pitchClass = (midi: number, root: number): number => (((midi - root) % 12) + 12) % 12;

  it.each(MOODS.map((m) => [m]))('%s is inside the level bounds', (mood) => {
    const l = loudness(mixOf(mood), 0.4);
    // Not silence, and never up with the sound effects.
    expect(l.whole).toBeGreaterThan(-30);
    expect(l.whole).toBeLessThan(-23.5);
    // No moment of it leaps out: the loudest 0.4 s is within 6.5 dB of the whole.
    expect(l.max - l.whole).toBeLessThan(6.5);
    // As played, its loudest moment is under every blow and event.
    expect(l.max + db(BUS_GAIN.music)).toBeLessThan(loud('hit') + db(BUS_GAIN.sfx) - 6);
  });

  it('plays every region at one weight: the road is no louder in one place than another', () => {
    const road = REGION_MOODS.map(whole);
    expect(Math.max(...road) - Math.min(...road)).toBeLessThan(1.5);
    for (const l of road) expect(Math.abs(l - whole('blight'))).toBeLessThan(1.5);
    // The road stays under the Warden it leads to.
    for (const l of road) expect(l).toBeLessThan(whole('warden') - 1.5);
  });

  it('has a mood for each region, and the plain blight for the Ringworks', () => {
    expect([...REGION_MOODS]).toEqual([...REGIONS]);
    for (const region of REGIONS) expect(regionMood(region)).toBe(region);
    expect(regionMood('ringworks')).toBe('blight');
  });

  // Every region against every other, and against the hearth by day and by night.
  const places = [...REGION_MOODS, 'hearthDay', 'hearthNight'] as const;
  const pairs: [Mood, Mood][] = [];
  for (let i = 0; i < REGION_MOODS.length; i++) {
    for (let j = i + 1; j < places.length; j++) pairs.push([places[i]!, places[j]!]);
  }
  /** Every pitch class a mood sounds in its first two phrases, from D. */
  const pitches = (mood: Mood): string => {
    const set = new Set<number>();
    for (let bar = 0; bar < 16; bar++) {
      for (const e of planBar(mood, bar, 3))
        if (e.inst !== 'thump' && e.inst !== 'knock') set.add(pitchClass(e.midi, HOME_ROOT));
    }
    return [...set].sort((a, b) => a - b).join(',');
  };
  /** Who plays what: the voices of a mood and where they sit. */
  const voices = (mood: Mood): string => {
    const d = MOOD_DEFS[mood];
    return [
      d.bed,
      d.lead,
      d.leadShift,
      d.arp?.inst ?? '-',
      d.echo?.inst ?? '-',
      d.bass ? `${d.bass.inst}/${d.bass.every}` : '-',
      d.pulse ? `${d.pulse.inst}@${d.pulse.beats.join(' ')}` : '-',
    ].join('|');
  };

  it('gives every region a key of its own, away from home', () => {
    const keys = REGION_MOODS.map((m) => pitchClass(HOME_ROOT + (MOOD_DEFS[m].key ?? 0), 0));
    expect(new Set(keys).size).toBe(REGION_MOODS.length);
    expect(keys).not.toContain(pitchClass(HOME_ROOT, 0));
    for (const home of ['title', 'hearthDay', 'hearthNight', 'meadow', 'blight'] as const) {
      expect(MOOD_DEFS[home].key ?? 0).toBe(0);
    }
    // And the notes it plays are that key's: the minor five on its own root, nothing else.
    for (const mood of REGION_MOODS) {
      const root = HOME_ROOT + (MOOD_DEFS[mood].key ?? 0);
      for (let bar = 0; bar < 24; bar++) {
        for (const e of planBar(mood, bar, 5)) {
          if (e.inst === 'thump' || e.inst === 'knock') continue;
          expect(SCALES.minor as readonly number[], `${mood} bar ${bar}`).toContain(
            pitchClass(e.midi, root),
          );
        }
      }
    }
  });

  it.each(pairs)('%s and %s differ to the ear: in key, in pace and in voice', (a, b) => {
    // Key: they do not sound the same set of notes.
    expect(pitches(a)).not.toBe(pitches(b));
    // Pace: at least a twentieth apart, which is more than the ear needs to tell two tempos.
    const [slow, fast] = [MOOD_DEFS[a].bpm, MOOD_DEFS[b].bpm].sort((x, y) => x - y) as [
      number,
      number,
    ];
    expect(fast / slow).toBeGreaterThan(1.05);
    // Voice: not the same players in the same places.
    expect(voices(a)).not.toBe(voices(b));
  });

  it('makes the difference one you can measure in the sound, not only in the plan', () => {
    // The mixed music of every pair of regions differs in brightness or in how busy it is.
    const stat = (mood: Mood) => {
      const c = mixOf(mood);
      let notes = 0;
      for (let bar = 0; bar < 32; bar++) notes += planBar(mood, bar, 1).length;
      const seconds = c[0]!.length / SAMPLE_RATE;
      return { centroid: tone(c).centroid, rate: notes / seconds };
    };
    const stats = new Map(REGION_MOODS.map((m) => [m, stat(m)] as const));
    for (let i = 0; i < REGION_MOODS.length; i++) {
      for (let j = i + 1; j < REGION_MOODS.length; j++) {
        const a = stats.get(REGION_MOODS[i]!)!;
        const b = stats.get(REGION_MOODS[j]!)!;
        const tone12 = Math.abs(Math.log2(a.centroid / b.centroid));
        const busy = Math.abs(Math.log2(a.rate / b.rate));
        expect(
          tone12 > 0.2 || busy > 0.2,
          `${REGION_MOODS[i]} / ${REGION_MOODS[j]}: ${tone12.toFixed(2)} ${busy.toFixed(2)}`,
        ).toBe(true);
      }
    }
  });
});
