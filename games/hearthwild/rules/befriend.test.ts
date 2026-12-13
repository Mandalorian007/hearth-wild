import { describe, expect, it } from 'vitest';
import { BEFRIEND, BEFRIEND_RULES } from '../content/befriend';
import {
  ATTENTIVE,
  type BefriendEvent,
  type BefriendInput,
  type BefriendState,
  CLUMSY,
  createBefriend,
  createBefriendView,
  HAMMER,
  inReach,
  MASHER,
  PATIENT,
  runBefriend,
  stepBefriend,
  takes,
  trustPercent,
  usedTo,
  viewBefriend,
} from './befriend';
import { KEEPERS } from './types';

const DT = 1 / 30;
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const NEAR = 150;

function input(over: Partial<BefriendInput> = {}): BefriendInput {
  return { offer: false, moving: false, gap: NEAR, ...over };
}

/** Step with one input until `until` is true; returns every event seen. */
function run(
  s: BefriendState,
  inp: BefriendInput,
  until: (s: BefriendState) => boolean,
  limit = 60,
): BefriendEvent[] {
  const seen: BefriendEvent[] = [];
  const end = s.elapsed + limit;
  while (!until(s) && !s.done && s.elapsed < end) {
    for (const e of stepBefriend(s, inp, DT)) seen.push(e);
  }
  return seen;
}

/** One step with the offer pressed. */
function offer(s: BefriendState, gap = NEAR): BefriendEvent[] {
  return [...stepBefriend(s, input({ offer: true, gap }), DT)];
}

function toMood(s: BefriendState, mood: BefriendState['mood']): void {
  run(s, input(), (x) => x.mood === mood);
  expect(s.mood).toBe(mood);
}

/** A wary look after it has looked once: past the grace, before the tell. */
function toWaryBack(s: BefriendState): void {
  toMood(s, 'curious');
  run(s, input(), (x) => x.mood === 'wary' && x.late === 0);
  expect(s.mood).toBe('wary');
  expect(s.turning).toBe(false);
  expect(takes(s)).toBe(false);
}

/** The looks a still traveller sees: [mood, seconds it began]. */
function looks(keeper: (typeof KEEPERS)[number], seed: number, seconds: number): string[] {
  const s = createBefriend(keeper, seed, 0);
  const out: string[] = [];
  const still = input({ gap: 9999 });
  while (s.elapsed < seconds && !s.done) {
    for (const e of stepBefriend(s, still, DT)) {
      if (e.type === 'mood') out.push(`${e.mood}@${s.elapsed.toFixed(2)}`);
      if (e.type === 'tell') out.push(`tell:${e.from}@${s.elapsed.toFixed(2)}`);
    }
  }
  return out;
}

describe('the looks', () => {
  it('opens wary, with nothing given and nothing trusted', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 3, 4);
      expect(s.mood).toBe('wary');
      expect(s.trust).toBe(0);
      expect(s.berries).toBe(4);
      expect(s.moodFor).toBeLessThanOrEqual(BEFRIEND_RULES.firstWary);
    }
  });

  it('are the same every time for one seed, and differ between seeds', () => {
    for (const keeper of KEEPERS) {
      expect(looks(keeper, 11, 40)).toEqual(looks(keeper, 11, 40));
    }
    expect(looks('twigjack', 11, 40)).not.toEqual(looks('twigjack', 12, 40));
  });

  it('turn wary, curious, wary, with a tell before each turn', () => {
    for (const keeper of KEEPERS) {
      const seq = looks(keeper, 5, 19).map((x) => x.split('@')[0]);
      expect(seq.slice(0, 8)).toEqual([
        'tell:wary',
        'curious',
        'tell:curious',
        'wary',
        'tell:wary',
        'curious',
        'tell:curious',
        'wary',
      ]);
    }
  });

  it('last as long as the temperament says, and the tell leads the turn by `tell`', () => {
    for (const keeper of KEEPERS) {
      const t = BEFRIEND[keeper];
      const s = createBefriend(keeper, 21, 0);
      const still = input({ gap: 9999 });
      toMood(s, 'curious');
      for (let i = 0; i < 4; i++) {
        const mood = s.mood as 'curious' | 'wary';
        const [lo, hi] = t[mood];
        expect(s.moodLen).toBeGreaterThanOrEqual(lo);
        expect(s.moodLen).toBeLessThanOrEqual(hi);
        const began = s.elapsed;
        const len = s.moodLen;
        run(s, still, (x) => x.turning);
        expect(s.elapsed - began).toBeCloseTo(len - t.tell, 1);
        run(s, still, (x) => x.mood !== mood);
        expect(s.elapsed - began).toBeCloseTo(len, 1);
      }
    }
  });

  it('the steady one keeps exactly the same beat', () => {
    const t = BEFRIEND.pailican;
    expect(t.quirk).toBe('steady');
    expect(t.curious[0]).toBe(t.curious[1]);
    expect(t.wary[0]).toBe(t.wary[1]);
    expect(looks('pailican', 1, 30)).toEqual(looks('pailican', 999, 30));
  });
});

describe('offering', () => {
  it('a berry while it is curious is taken gladly, and it chews', () => {
    const s = createBefriend('twigjack', 4, 4);
    toMood(s, 'curious');
    const before = s.trust;
    const ev = offer(s);
    expect(ev).toContainEqual({
      type: 'glad',
      gain: BEFRIEND.twigjack.good,
      streak: 1,
      hand: false,
    });
    expect(s.trust).toBeCloseTo(before + BEFRIEND.twigjack.good, 6);
    expect(s.mood).toBe('glad');
    expect(s.berries).toBe(3);
    expect(s.berriesSpent).toBe(1);
  });

  it('while it chews, another press costs nothing and gives nothing', () => {
    const s = createBefriend('twigjack', 4, 4);
    toMood(s, 'curious');
    offer(s);
    const trust = s.trust;
    expect(offer(s)).toEqual([{ type: 'busy' }]);
    expect(s.berries).toBe(3);
    expect(s.trust).toBe(trust);
    run(s, input(), (x) => x.mood !== 'glad');
    expect(s.mood).toBe('wary');
  });

  it('each well-timed berry in a row is worth more, up to the cap', () => {
    for (const keeper of KEEPERS) {
      if (BEFRIEND[keeper].quirk === 'setDown') continue;
      const t = BEFRIEND[keeper];
      const s = createBefriend(keeper, 8, 99);
      const gains: number[] = [];
      for (let i = 0; i < 3 && !s.done; i++) {
        toMood(s, 'curious');
        for (const e of offer(s)) if (e.type === 'glad') gains.push(e.gain);
      }
      expect(gains[0]).toBeCloseTo(t.good, 6);
      expect(gains[1]).toBeCloseTo(t.good + t.streak, 6);
      expect(gains[2]).toBeCloseTo(t.good + 2 * t.streak, 6);
    }
    const cap = BEFRIEND_RULES.streakCap;
    const s = createBefriend('twigjack', 8, 99);
    s.streak = cap + 5;
    toMood(s, 'curious');
    const ev = offer(s);
    const gain = ev.find((e) => e.type === 'glad');
    expect(gain && gain.type === 'glad' && gain.gain).toBeCloseTo(
      BEFRIEND.twigjack.good + cap * BEFRIEND.twigjack.streak,
      6,
    );
  });

  it('a berry pushed at a wary creature is not taken: the berry is kept and nothing is earned', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4);
      toWaryBack(s);
      s.streak = 2;
      const before = s.trust;
      const ev = offer(s, 130);
      expect(ev).toEqual([{ type: 'kept', hand: false }]);
      expect(s.berries).toBe(4);
      expect(s.berriesSpent).toBe(0);
      expect(s.wasted).toBe(0);
      expect(s.mistimed).toBe(1);
      expect(s.pushed).toBe(true);
      // Not a berry given, so the row of berries given is as it was.
      expect(s.streak).toBe(2);
      // Trust did not move on the press, not even by the trickle.
      expect(s.trust).toBe(before);
      expect(s.mood).toBe('wary');
    }
  });

  it('with an empty pack a push at a wary creature is an empty hand, and earns nothing', () => {
    const s = createBefriend('twigjack', 6, 0);
    toWaryBack(s);
    const before = s.trust;
    expect(offer(s)).toEqual([{ type: 'kept', hand: true }]);
    expect(s.trust).toBe(before);
    expect(s.mistimed).toBe(1);
  });

  it('a press that is not taken stills the trickle until the look ends', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4);
      toWaryBack(s);
      // Standing still, trust creeps.
      const a = s.trust;
      stepBefriend(s, input(), DT);
      expect(s.trust).toBeGreaterThan(a);
      expect(s.hushed).toBe(false);
      offer(s);
      expect(s.hushed).toBe(true);
      const b = s.trust;
      const pct = trustPercent(s);
      // For the rest of this look, standing still earns nothing: the bar cannot tick up.
      while (s.mood === 'wary' && !takes(s)) {
        stepBefriend(s, input(), DT);
        if (s.mood === 'wary') {
          expect(s.trust, keeper).toBe(b);
          expect(trustPercent(s), keeper).toBe(pct);
        }
      }
      // The next wary look, with no press, earns again.
      toMood(s, 'curious');
      run(s, input(), (x) => x.mood === 'wary' && x.late === 0);
      expect(s.hushed).toBe(false);
      const c = s.trust;
      stepBefriend(s, input(), DT);
      expect(s.trust).toBeGreaterThan(c);
    }
  });

  it('a press out of reach, or while it turns back, stills the trickle too', () => {
    const far = createBefriend('twigjack', 6, 4);
    toWaryBack(far);
    const a = far.trust;
    expect(offer(far, 9999)).toEqual([{ type: 'tooFar' }]);
    expect(far.trust).toBe(a);
    const turning = createBefriend('twigjack', 6, 4);
    toWaryBack(turning);
    run(turning, input(), (x) => x.turning);
    const b = turning.trust;
    expect(offer(turning)).toEqual([{ type: 'early', why: 'turning' }]);
    expect(turning.trust).toBe(b);
  });

  it('no press of any kind, at any moment, raises trust unless it is taken gladly', () => {
    for (const keeper of KEEPERS) {
      for (const berries of [0, 3]) {
        const s = createBefriend(keeper, 31, berries);
        const inp = input();
        let step = 0;
        // Short of the line where it simply gets used to you.
        while (!s.done && s.elapsed < BEFRIEND_RULES.usedFrom) {
          inp.offer = step % 11 === 0;
          const before = s.trust;
          const ev = stepBefriend(s, inp, DT);
          if (inp.offer && !ev.some((e) => e.type === 'glad' || e.type === 'laid')) {
            expect(s.trust, `${keeper} ${s.elapsed}`).toBeLessThanOrEqual(before);
          }
          step += 1;
        }
      }
    }
  });

  it('a first meadow: the first mistimed offer costs nothing and is said once', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4, true);
      s.looks = 1; // past its first look: a press before that is free and never uses the lesson
      const before = s.trust;
      const ev = offer(s, 130);
      expect(ev).toContainEqual({ type: 'taught', mood: 'wary' });
      expect(ev.some((e) => e.type === 'grudging' || e.type === 'startle')).toBe(false);
      expect(s.berries).toBe(4);
      expect(s.berriesSpent).toBe(0);
      expect(s.offers).toBe(0);
      expect(s.pushed).toBe(false);
      expect(s.mood).toBe('wary');
      // Nothing moved on the press.
      expect(s.trust).toBe(before);
      // The lesson is given once: the next push is the real thing.
      expect(s.lesson).toBe(false);
      const next = offer(s, 130);
      expect(next.some((e) => e.type === 'taught')).toBe(false);
      expect(next).toEqual([{ type: 'kept', hand: false }]);
      expect(s.pushed).toBe(true);
      expect(s.berries).toBe(4);
    }
  });

  it('a first meadow: a first offer at a startled creature is free too', () => {
    const s = createBefriend('twigjack', 6, 4, true);
    s.trust = 0.5;
    s.mood = 'startled';
    s.moodFor = 2;
    const ev = offer(s);
    expect(ev).toContainEqual({ type: 'taught', mood: 'startled' });
    expect(s.trust).toBeCloseTo(0.5, 6);
    expect(s.berries).toBe(4);
    expect(offer(s).some((e) => e.type === 'shied')).toBe(true);
  });

  it('a first meadow: an offer out of reach or well timed does not use the lesson up', () => {
    const s = createBefriend('twigjack', 6, 4, true);
    s.looks = 1; // past its first look: a press before that is free and never uses the lesson
    expect(offer(s, 9999)).toContainEqual({ type: 'tooFar' });
    expect(s.lesson).toBe(true);
    run(s, input(), (x) => x.mood === 'curious');
    expect(offer(s).some((e) => e.type === 'glad')).toBe(true);
    expect(s.lesson).toBe(true);
    expect(s.berries).toBe(3);
  });

  it('a first meadow: a press before its first look is free and keeps the lesson', () => {
    const s = createBefriend('twigjack', 6, 4, true);
    expect(offer(s)).toContainEqual({ type: 'early', why: 'arriving' });
    expect(s.lesson).toBe(true);
    expect(s.berries).toBe(4);
  });

  it('later meadows count the first push (no lesson): the next one startles', () => {
    const s = createBefriend('twigjack', 6, 4);
    s.looks = 1; // past its first look: a press before that is free
    expect(s.lesson).toBe(false);
    expect(offer(s)).toEqual([{ type: 'kept', hand: false }]);
    expect(s.pushed).toBe(true);
    expect(s.berries).toBe(4);
  });

  it('a second push in the same wary look startles it: trust slips, no berry is taken', () => {
    const t = BEFRIEND.twigjack;
    const s = createBefriend('twigjack', 6, 4);
    toWaryBack(s);
    offer(s);
    const before = s.trust;
    const ev = offer(s);
    const hit = ev.find((e) => e.type === 'startle');
    expect(hit?.type === 'startle' && hit.why).toBe('pushed');
    expect(hit?.type === 'startle' && hit.loss).toBeCloseTo(Math.min(before, t.slip), 2);
    expect(s.mood).toBe('startled');
    expect(s.trust).toBeLessThan(before);
    expect(s.berries).toBe(4);
    expect(s.streak).toBe(0);
    expect(s.startles).toBe(1);
  });

  it('offering while it is startled costs trust, takes no berry and keeps it startled', () => {
    const s = createBefriend('twigjack', 6, 4);
    toWaryBack(s);
    s.trust = 0.5;
    offer(s);
    offer(s);
    expect(s.mood).toBe('startled');
    run(s, input(), (x) => x.moodFor < 0.3);
    const before = s.trust;
    const berries = s.berries;
    const ev = offer(s);
    expect(ev).toEqual([{ type: 'shied', loss: BEFRIEND_RULES.shy }]);
    expect(s.trust).toBeCloseTo(before - BEFRIEND_RULES.shy, 6);
    expect(s.berries).toBe(berries);
    expect(s.moodFor).toBeGreaterThanOrEqual(BEFRIEND_RULES.shyHold - DT);
  });

  it('out of reach nothing happens and nothing is spent', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4);
      toMood(s, 'curious');
      const trust = s.trust;
      const far = BEFRIEND[keeper].reach + BEFRIEND[keeper].come * 60 + 400;
      expect(inReach(s, far)).toBe(false);
      expect(offer(s, far)).toEqual([{ type: 'tooFar' }]);
      expect(s.berries).toBe(4);
      expect(s.trust).toBe(trust);
      expect(s.mood).toBe('curious');
    }
  });

  it('the close one wants you nearer than the rest', () => {
    expect(BEFRIEND.tumblemoss.reach).toBeLessThan(BEFRIEND.twigjack.reach - 50);
    const s = createBefriend('tumblemoss', 6, 4);
    toMood(s, 'curious');
    expect(offer(s, 220)).toEqual([{ type: 'tooFar' }]);
    expect(offer(s, 150).some((e) => e.type === 'glad')).toBe(true);
  });

  it('with an empty pack an open hand still counts, for about a third', () => {
    const t = BEFRIEND.twigjack;
    const s = createBefriend('twigjack', 4, 0);
    toMood(s, 'curious');
    const ev = offer(s);
    expect(ev).toContainEqual({
      type: 'glad',
      gain: t.good * BEFRIEND_RULES.openHand,
      streak: 0,
      hand: true,
    });
    // An open hand is not a berry in the row.
    expect(s.streak).toBe(0);
    expect(s.berriesSpent).toBe(0);
    expect(s.berries).toBe(0);
    expect(s.gladHand).toBe(true);
  });

  it('a well-timed berry is worth about three open hands, and only a berry grows with the streak', () => {
    for (const keeper of KEEPERS) {
      // The same looks, the same presses: one pack full, one empty.
      const gains = (berries: number): number[] => {
        const s = createBefriend(keeper, 11, berries);
        const out: number[] = [];
        const far = BEFRIEND[keeper].reach + BEFRIEND_RULES.stepOut + 40;
        while (out.length < 4 && !s.done && s.elapsed < 90) {
          toMood(s, 'curious');
          for (const e of offer(s)) if (e.type === 'glad') out.push(e.gain);
          // The one that will not eat from the hand: step back and it comes.
          if (s.laid) {
            for (const e of stepBefriend(s, input({ gap: far }), DT)) {
              if (e.type === 'glad') out.push(e.gain);
            }
          }
          run(s, input(), (x) => x.mood === 'wary');
        }
        return out;
      };
      const berry = gains(9);
      const hand = gains(0);
      expect(berry.length, keeper).toBeGreaterThanOrEqual(3);
      // The first is worth about three hands, and a player can read the difference off the bar.
      const first = berry[0]! / hand[0]!;
      expect(first, keeper).toBeGreaterThanOrEqual(2.7);
      expect(first, keeper).toBeLessThanOrEqual(3.3);
      expect(Math.round(berry[0]! * 100) - Math.round(hand[0]! * 100)).toBeGreaterThanOrEqual(8);
      for (let i = 1; i < Math.min(berry.length, hand.length); i++) {
        // Berries in a row are worth more each time; the open hand stays what it was.
        expect(berry[i]!, `${keeper} ${i}`).toBeGreaterThan(berry[i - 1]!);
        expect(hand[i]!, `${keeper} ${i}`).toBeCloseTo(hand[0]!, 6);
      }
    }
  });

  it('never spends more than the pack holds', () => {
    for (const keeper of KEEPERS) {
      for (const policy of [ATTENTIVE, CLUMSY, HAMMER, MASHER]) {
        const r = runBefriend(keeper, 3, policy, 2);
        expect(r.berriesSpent).toBeLessThanOrEqual(2);
        expect(r.done).toBe(true);
      }
    }
  });
});

describe('one look, one truth', () => {
  it('everything shown is read from the look: face, thought, word and window agree', () => {
    const v = createBefriendView();
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 21, 2);
      const inp = input();
      let step = 0;
      while (!s.done && s.elapsed < 60) {
        // A traveller who offers now and then, well or badly, and sometimes walks.
        inp.offer = step % 37 === 0;
        inp.moving = step % 200 > 180;
        stepBefriend(s, inp, DT);
        viewBefriend(s, v);
        step += 1;
        if (s.done) break;
        expect(v.look).toBe(s.mood);
        expect(v.faces).toBe(s.mood !== 'wary');
        // It thinks of a berry only while there is one to give; with none, of an open hand.
        const berry = s.laid ? !s.laidHand : s.berries > 0;
        expect(v.thought === 'berry').toBe(s.mood === 'curious' && berry);
        expect(v.thought === 'hand').toBe(s.mood === 'curious' && !berry);
        expect(v.thought === 'heart').toBe(s.mood === 'glad');
        expect(v.open).toBe(s.mood === 'curious' && !s.laid);
        // Whatever shows an open window, an offer is taken.
        if (v.open) expect(takes(s)).toBe(true);
        expect(v.left).toBeGreaterThanOrEqual(0);
        expect(v.left).toBeLessThanOrEqual(1);
        expect(v.tell > 0).toBe(s.turning);
      }
      viewBefriend(s, v);
      if (s.done) {
        expect(v.look).toBe('friends');
        expect(v.open).toBe(false);
        expect(v.thought).toBe('none');
      }
    }
  });

  it('the view is filled in place: no new object per step', () => {
    const v = createBefriendView();
    const s = createBefriend('twigjack', 3, 1);
    expect(viewBefriend(s, v)).toBe(v);
  });

  it('while the window shows open, an offer on any step of the look is taken gladly', () => {
    for (const keeper of KEEPERS) {
      const t = BEFRIEND[keeper];
      // Every step of the first curious look, each tried on a meadow of its own.
      const steps = Math.floor(t.curious[0] / DT);
      for (let k = 0; k < steps; k += 3) {
        const s = createBefriend(keeper, 5, 3);
        toMood(s, 'curious');
        for (let i = 0; i < k; i++) stepBefriend(s, input(), DT);
        if (s.mood !== 'curious') break;
        const ev = offer(s);
        expect(
          ev.some((e) => e.type === 'glad' || e.type === 'laid'),
          `${keeper} step ${k}`,
        ).toBe(true);
        expect(s.wasted).toBe(0);
      }
    }
  });

  it('grace at the front edge: a press a moment before it looks turns it and lands', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 8, 3);
      toWaryBack(s);
      run(s, input(), (x) => x.moodFor <= BEFRIEND_RULES.grace - DT / 2);
      expect(s.mood).toBe('wary');
      expect(takes(s)).toBe(true);
      const ev = offer(s);
      expect(ev).toContainEqual({ type: 'mood', mood: 'curious' });
      expect(
        ev.some((e) => e.type === 'glad' || e.type === 'laid'),
        keeper,
      ).toBe(true);
      expect(s.wasted).toBe(0);
      expect(s.startles).toBe(0);
    }
  });

  it('grace at the back edge: a press a moment after it looked away still lands', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 8, 3);
      toMood(s, 'curious');
      run(s, input(), (x) => x.mood === 'wary');
      expect(s.late).toBeCloseTo(BEFRIEND_RULES.grace, 6);
      // Three steps late (0.1 s).
      stepBefriend(s, input(), DT);
      stepBefriend(s, input(), DT);
      const ev = offer(s);
      expect(
        ev.some((e) => e.type === 'glad' || e.type === 'laid'),
        keeper,
      ).toBe(true);
      expect(s.wasted).toBe(0);
      expect(s.berriesSpent).toBe(1);
    }
  });

  it('with nothing in the pack it never thinks of a berry', () => {
    const v = createBefriendView();
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 21, 0);
      const inp = input();
      let step = 0;
      let hands = 0;
      while (!s.done && s.elapsed < 60) {
        inp.offer = step % 37 === 0;
        stepBefriend(s, inp, DT);
        viewBefriend(s, v);
        step += 1;
        expect(v.thought, keeper).not.toBe('berry');
        if (v.thought === 'hand') hands += 1;
      }
      expect(hands, keeper).toBeGreaterThan(0);
    }
  });

  it('the grace is short: past it, a berry pushed at its back is not taken', () => {
    const s = createBefriend('twigjack', 8, 3);
    toMood(s, 'curious');
    run(s, input(), (x) => x.mood === 'wary');
    run(s, input(), (x) => x.late === 0);
    expect(BEFRIEND_RULES.grace).toBeGreaterThanOrEqual(0.1);
    expect(BEFRIEND_RULES.grace).toBeLessThanOrEqual(0.2);
    expect(s.moodLen - s.moodFor).toBeLessThan(BEFRIEND_RULES.grace + 2 * DT);
    expect(offer(s)).toEqual([{ type: 'kept', hand: false }]);
    expect(s.berries).toBe(3);
  });

  it('no grace after it chewed or startled: only a curious look running out leaves one', () => {
    const s = createBefriend('twigjack', 8, 3);
    toMood(s, 'curious');
    offer(s);
    expect(s.mood).toBe('glad');
    run(s, input(), (x) => x.mood === 'wary');
    expect(s.late).toBe(0);
    expect(takes(s)).toBe(false);
  });
});

describe('before it is time', () => {
  it('until it has looked once, a press does nothing and spends nothing', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4);
      expect(s.looks).toBe(0);
      for (let i = 0; i < 6; i++) {
        expect(offer(s), keeper).toEqual([{ type: 'early', why: 'arriving' }]);
      }
      expect(s.berries).toBe(4);
      expect(s.berriesSpent).toBe(0);
      expect(s.offers).toBe(0);
      expect(s.trust).toBeLessThan(0.02);
      expect(s.startles).toBe(0);
      expect(s.mood).toBe('wary');
      expect(s.pushed).toBe(false);
      toMood(s, 'curious');
      expect(s.looks).toBe(1);
    }
  });

  it('on arrival, far off, a press is still "not yet" rather than "too far"', () => {
    const s = createBefriend('twigjack', 6, 4);
    expect(offer(s, BEFRIEND_RULES.startGap)).toEqual([{ type: 'early', why: 'arriving' }]);
    toMood(s, 'curious');
    expect(offer(s, BEFRIEND_RULES.startGap)).toEqual([{ type: 'tooFar' }]);
    expect(s.berries).toBe(4);
  });

  it('while it is turning back ("not yet") a press is free, however many', () => {
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 6, 4);
      toWaryBack(s);
      run(s, input(), (x) => x.turning);
      expect(s.mood).toBe('wary');
      // Not yet inside the grace.
      expect(takes(s)).toBe(false);
      expect(offer(s)).toEqual([{ type: 'early', why: 'turning' }]);
      expect(offer(s)).toEqual([{ type: 'early', why: 'turning' }]);
      expect(s.berries).toBe(4);
      expect(s.wasted).toBe(0);
      expect(s.startles).toBe(0);
      expect(s.mood).toBe('wary');
    }
  });

  it('counts what went wrong, for the plate: mistimed offers, and berries snatched', () => {
    const s = createBefriend('twigjack', 6, 1);
    toWaryBack(s);
    offer(s);
    expect(s.wasted).toBe(0);
    expect(s.mistimed).toBe(1);
    toWaryBack(s);
    offer(s);
    expect(s.mistimed).toBe(2);
    expect(s.berries).toBe(1);
    expect(runBefriend('twigjack', 3, ATTENTIVE, 4).mistimed).toBe(0);
    expect(runBefriend('twigjack', 3, CLUMSY, 4).mistimed).toBeGreaterThan(0);
    // Only the one that will not eat from the hand can waste a berry: left underfoot.
    for (const keeper of KEEPERS) {
      if (BEFRIEND[keeper].quirk === 'setDown') continue;
      for (const policy of [CLUMSY, HAMMER, MASHER]) {
        expect(runBefriend(keeper, 3, policy, 4).wasted, keeper).toBe(0);
      }
    }
  });
});

describe('approach', () => {
  it('walking while it is wary startles it once its nerve runs out', () => {
    for (const keeper of KEEPERS) {
      const t = BEFRIEND[keeper];
      const s = createBefriend(keeper, 9, 0);
      s.trust = 0.4;
      toMood(s, 'curious');
      toMood(s, 'wary');
      const before = s.trust;
      const began = s.elapsed;
      const ev = run(s, input({ moving: true }), (x) => x.mood === 'startled');
      expect(s.mood).toBe('startled');
      expect(s.elapsed - began).toBeCloseTo(t.nerve, 1);
      expect(ev).toContainEqual({ type: 'startle', why: 'rushed', loss: t.slip });
      expect(s.trust).toBeCloseTo(before - t.slip, 6);
      expect(s.streak).toBe(0);
    }
  });

  it('a step or two is forgiven, and walking while it is curious is free', () => {
    const s = createBefriend('twigjack', 9, 0);
    toMood(s, 'curious');
    run(s, input({ moving: true }), (x) => x.turning);
    expect(s.mood).toBe('curious');
    expect(s.startles).toBe(0);
    toMood(s, 'wary');
    for (let i = 0; i < 10; i++) stepBefriend(s, input({ moving: true }), DT);
    expect(s.mood).toBe('wary');
    expect(s.startles).toBe(0);
  });

  it('it settles by itself after a startle, into a short wary look', () => {
    for (const keeper of KEEPERS) {
      const t = BEFRIEND[keeper];
      const s = createBefriend(keeper, 9, 0);
      run(s, input({ moving: true }), (x) => x.mood === 'startled');
      const began = s.elapsed;
      run(s, input(), (x) => x.mood !== 'startled');
      expect(s.mood).toBe('wary');
      expect(s.elapsed - began).toBeCloseTo(t.settle, 1);
      expect(s.moodLen).toBeLessThanOrEqual(t.wary[1] * BEFRIEND_RULES.afterStartle);
    }
  });

  it('standing still while it is wary earns a little; walking earns nothing', () => {
    for (const keeper of KEEPERS) {
      const t = BEFRIEND[keeper];
      const still = createBefriend(keeper, 2, 0);
      for (let i = 0; i < 30; i++) stepBefriend(still, input(), DT);
      expect(still.trust).toBeCloseTo(t.patience, 3);
      const walking = createBefriend(keeper, 2, 0);
      for (let i = 0; i < 6; i++) stepBefriend(walking, input({ moving: true }), DT);
      expect(walking.trust).toBe(0);
    }
  });

  it('the drawn one comes to a still lantern and goes back at a footstep', () => {
    const t = BEFRIEND.glimmoth;
    expect(t.quirk).toBe('drawn');
    const s = createBefriend('glimmoth', 2, 0);
    const gap = t.reach + 150;
    expect(inReach(s, gap)).toBe(false);
    run(s, input({ gap }), (x) => inReach(x, gap), 10);
    expect(inReach(s, gap)).toBe(true);
    expect(s.come).toBeGreaterThan(100);
    expect(s.come).toBeLessThanOrEqual(gap - BEFRIEND_RULES.comeTo);
    toMood(s, 'curious');
    const came = s.come;
    for (let i = 0; i < 8; i++) stepBefriend(s, input({ gap, moving: true }), DT);
    expect(s.come).toBeLessThan(came);
    for (const keeper of KEEPERS) {
      if (keeper !== 'glimmoth') expect(BEFRIEND[keeper].come).toBe(0);
    }
  });
});

describe('the one that will not eat from the hand', () => {
  const t = BEFRIEND.grubble;
  const inside = 150;
  const outside = t.reach + BEFRIEND_RULES.stepOut + 20;

  it('a berry offered is set down, and eaten gladly once you step back', () => {
    const s = createBefriend('grubble', 5, 4);
    toMood(s, 'curious');
    expect(offer(s, inside)).toEqual([{ type: 'laid' }]);
    expect(s.laid).toBe(true);
    expect(s.berries).toBe(3);
    expect(s.mood).toBe('curious');
    expect(offer(s, inside)).toEqual([{ type: 'busy' }]);
    expect(s.berries).toBe(3);
    const ev = [...stepBefriend(s, input({ gap: outside, moving: true }), DT)];
    expect(ev).toContainEqual({ type: 'glad', gain: t.good, streak: 1, hand: false });
    expect(s.laid).toBe(false);
    expect(s.mood).toBe('glad');
  });

  it('standing over the berry, it is snatched without thanks as the look ends', () => {
    const s = createBefriend('grubble', 5, 4);
    s.streak = 2;
    toMood(s, 'curious');
    offer(s, inside);
    const before = s.trust;
    const ev = run(s, input({ gap: inside }), (x) => x.mood !== 'curious');
    expect(ev).toContainEqual({ type: 'grudging', gain: t.grudging, hand: false });
    expect(s.trust).toBeCloseTo(before + t.grudging, 2);
    expect(s.streak).toBe(0);
    expect(s.laid).toBe(false);
    expect(s.mood).toBe('wary');
  });

  it('a berry set down late still leaves time to step back', () => {
    const s = createBefriend('grubble', 5, 4);
    toMood(s, 'curious');
    run(s, input({ gap: inside }), (x) => x.moodFor < 0.2);
    offer(s, inside);
    expect(s.moodFor).toBeGreaterThanOrEqual(BEFRIEND_RULES.laidWindow - DT);
    expect(s.turning).toBe(false);
  });
});

describe('trust', () => {
  it('reads full only once they are friends', () => {
    for (const keeper of KEEPERS) {
      for (const policy of [ATTENTIVE, CLUMSY, PATIENT]) {
        const s = createBefriend(keeper, 17, 3);
        const inp = input();
        let presses = 0;
        while (!s.done && s.elapsed < 200) {
          presses += DT;
          inp.offer = policy.offers && s.mood === 'curious' && presses > 0.6;
          if (inp.offer) presses = 0;
          stepBefriend(s, inp, DT);
          expect(s.trust).toBeGreaterThanOrEqual(0);
          expect(s.trust).toBeLessThanOrEqual(1);
          if (!s.done) {
            expect(s.trust).toBeLessThan(1);
            expect(trustPercent(s)).toBeLessThanOrEqual(99);
          }
        }
        expect(s.done).toBe(true);
        expect(trustPercent(s)).toBe(100);
        expect(s.trust).toBe(1);
      }
    }
  });

  it('shows 99 at most a hair short of friends, and whole percents below', () => {
    const s = createBefriend('twigjack', 1, 0);
    s.trust = 0.999;
    expect(trustPercent(s)).toBe(99);
    s.trust = 0.456;
    expect(trustPercent(s)).toBe(45);
    s.trust = 0;
    expect(trustPercent(s)).toBe(0);
  });

  it('never falls below nothing, however badly it goes', () => {
    const s = createBefriend('glimmoth', 1, 9);
    const inp = input({ moving: true, offer: true });
    for (let i = 0; i < 600; i++) {
      stepBefriend(s, inp, DT);
      expect(s.trust).toBeGreaterThanOrEqual(0);
    }
  });

  it('it gets used to you: the least trust rises to full whatever is done', () => {
    expect(usedTo(0)).toBe(0);
    expect(usedTo(BEFRIEND_RULES.usedFrom)).toBe(0);
    expect(usedTo(BEFRIEND_RULES.usedFull)).toBe(1);
    expect(usedTo((BEFRIEND_RULES.usedFrom + BEFRIEND_RULES.usedFull) / 2)).toBeCloseTo(0.5, 6);
    expect(BEFRIEND_RULES.usedFull).toBeLessThanOrEqual(120);
  });

  it('once friends, nothing more happens', () => {
    const s = createBefriend('twigjack', 1, 9);
    toMood(s, 'curious');
    s.trust = 0.95;
    const ev = offer(s);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
    expect(s.done).toBe(true);
    const spent = s.berriesSpent;
    expect(offer(s)).toEqual([]);
    expect(s.berriesSpent).toBe(spent);
  });
});

describe('whole meadows', () => {
  const stats = (keeper: (typeof KEEPERS)[number], policy: typeof ATTENTIVE, berries: number) => {
    const runs = SEEDS.map((seed) => runBefriend(keeper, seed, policy, berries));
    const secs = runs.map((r) => r.seconds);
    return {
      runs,
      min: Math.min(...secs),
      max: Math.max(...secs),
      mean: secs.reduce((a, b) => a + b, 0) / secs.length,
    };
  };

  it('an attentive traveller makes a friend in about half a minute, with no startle', () => {
    for (const keeper of KEEPERS) {
      const a = stats(keeper, ATTENTIVE, 4);
      expect(a.runs.every((r) => r.done)).toBe(true);
      expect(a.min, keeper).toBeGreaterThanOrEqual(22);
      expect(a.max, keeper).toBeLessThanOrEqual(45);
      for (const r of a.runs) {
        expect(r.startles).toBe(0);
        expect(r.berriesSpent).toBeLessThanOrEqual(4);
        expect(r.wellTimed, keeper).toBe(r.offers);
      }
    }
  });

  it('a clumsy one takes longer with the same pack, startles it, and still gets there', () => {
    for (const keeper of KEEPERS) {
      const a = stats(keeper, ATTENTIVE, 3);
      const c = stats(keeper, CLUMSY, 3);
      expect(c.runs.every((r) => r.done)).toBe(true);
      expect(c.min, keeper).toBeGreaterThan(a.max + 10);
      expect(c.max, keeper).toBeLessThanOrEqual(BEFRIEND_RULES.usedFull + 1);
      expect(c.runs.every((r) => r.startles > 0)).toBe(true);
    }
  });

  it('pushing costs time and startles, never a berry: every berry that left the pack was eaten', () => {
    for (const keeper of KEEPERS) {
      const a = stats(keeper, ATTENTIVE, 99);
      const c = stats(keeper, CLUMSY, 99);
      expect(a.mean, keeper).toBeLessThan(c.mean);
      for (const policy of [CLUMSY, HAMMER, MASHER]) {
        for (const r of stats(keeper, policy, 3).runs) {
          // Taken gladly, or (set down and) snatched: no berry goes anywhere else.
          expect(r.berriesSpent, keeper).toBeLessThanOrEqual(r.wellTimed + r.wasted);
        }
      }
    }
  });

  it('no berries at all: an open hand and good timing still make a friend, in well over a minute', () => {
    for (const keeper of KEEPERS) {
      const a = stats(keeper, ATTENTIVE, 0);
      expect(a.runs.every((r) => r.done && r.berriesSpent === 0)).toBe(true);
      // About 100 s, a little under the creature simply getting used to you.
      expect(a.mean, keeper).toBeGreaterThanOrEqual(78);
      expect(a.max, keeper).toBeLessThanOrEqual(BEFRIEND_RULES.usedFull);
      expect(a.min, keeper).toBeGreaterThan(stats(keeper, ATTENTIVE, 4).max);
    }
  });

  it('berries are the quick way: a full pack beats an empty hand by a wide margin', () => {
    for (const keeper of KEEPERS) {
      const full = stats(keeper, ATTENTIVE, 99);
      const four = stats(keeper, ATTENTIVE, 4);
      const two = stats(keeper, ATTENTIVE, 2);
      const none = stats(keeper, ATTENTIVE, 0);
      // About 30 s with berries; about three times as long with none.
      expect(full.mean, keeper).toBeGreaterThanOrEqual(22);
      expect(full.mean, keeper).toBeLessThanOrEqual(36);
      expect(four.mean, keeper).toBeLessThanOrEqual(42);
      expect(none.mean / full.mean, keeper).toBeGreaterThanOrEqual(2.5);
      // Every berry carried in shortens it.
      expect(two.mean, keeper).toBeGreaterThan(four.mean);
      expect(two.mean, keeper).toBeLessThan(none.mean);
      // The open hand takes about twice as many offers.
      const offers = (x: typeof full) => x.runs.reduce((n, r) => n + r.offers, 0);
      expect(offers(none), keeper).toBeGreaterThanOrEqual(offers(full) * 1.4);
    }
  });

  it('patience alone makes a friend: never an offer, never past two minutes', () => {
    for (const keeper of KEEPERS) {
      const p = stats(keeper, PATIENT, 4);
      for (const r of p.runs) {
        expect(r.done).toBe(true);
        expect(r.offers).toBe(0);
        expect(r.berriesSpent).toBe(0);
        expect(r.seconds).toBeLessThanOrEqual(BEFRIEND_RULES.usedFull + 1);
      }
    }
  });

  it('it cannot be failed: hammering the button, walking or not, ends inside two minutes', () => {
    for (const keeper of KEEPERS) {
      for (const policy of [MASHER, HAMMER]) {
        for (const berries of [0, 4]) {
          const m = stats(keeper, policy, berries);
          expect(m.runs.every((r) => r.done)).toBe(true);
          expect(m.max, keeper).toBeLessThanOrEqual(120);
          expect(m.min, keeper).toBeGreaterThan(stats(keeper, ATTENTIVE, 4).max);
        }
      }
    }
  });

  it('the first friend is the gentlest', () => {
    const first = BEFRIEND.twigjack;
    expect(first.quirk).toBe('plain');
    for (const keeper of KEEPERS) {
      if (keeper === 'twigjack') continue;
      const t = BEFRIEND[keeper];
      if (t.quirk !== 'close') {
        expect(first.curious[0]).toBeGreaterThan(t.curious[1]);
        expect(first.nerve).toBeGreaterThan(t.nerve);
      }
      expect(first.slip).toBeLessThanOrEqual(t.slip);
    }
  });

  it('the same seed and policy play out the same', () => {
    for (const keeper of KEEPERS) {
      expect(runBefriend(keeper, 77, CLUMSY, 3)).toEqual(runBefriend(keeper, 77, CLUMSY, 3));
    }
  });
});
