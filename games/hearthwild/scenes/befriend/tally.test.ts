import { describe, expect, it } from 'vitest';
import { ATTENTIVE, type BefriendState, createBefriend, stepBefriend } from '../../rules/befriend';
import { type TallyFacts, tallyLines } from './tally';

const facts = (over: Partial<TallyFacts> = {}): TallyFacts => ({
  startles: 0,
  berriesSpent: 0,
  wasted: 0,
  mistimed: 0,
  offers: 0,
  elapsed: 30,
  ...over,
});
const text = (over: Partial<TallyFacts> = {}) => tallyLines(facts(over)).join(' ');

describe('the plate tells the truth', () => {
  it('praises a clean read only when nothing went wrong', () => {
    expect(text({ berriesSpent: 4, offers: 4 })).toBe(
      'You read it well. Not one startle. 4 berries given. Friends in 30 seconds.',
    );
    // No startle, but a berry set down and left underfoot.
    const wasted = text({ berriesSpent: 2, wasted: 1, offers: 7, elapsed: 60.4 });
    expect(wasted).not.toContain('You read it well');
    expect(wasted).toBe(
      'Not one startle. 2 berries given, one snatched from under your feet. Friends in 60 seconds.',
    );
    expect(text({ mistimed: 1, offers: 5 })).not.toContain('You read it well');
    expect(text({ startles: 1, berriesSpent: 1, offers: 1 })).not.toContain('Not one startle');
  });

  it('has a line for each count of startles', () => {
    expect(text({ startles: 1 })).toContain('One startle on the way.');
    expect(text({ startles: 3 })).toContain('3 startles on the way.');
    expect(text({ wasted: 1, berriesSpent: 1, offers: 1 })).toMatch(/^Not one startle\./);
  });

  it('has a line for each way the berries went', () => {
    expect(text({ offers: 3 })).toContain('No berries given.');
    expect(text({ berriesSpent: 1, offers: 1 })).toContain('One berry given.');
    expect(text({ berriesSpent: 3, offers: 3 })).toContain('3 berries given.');
    expect(text({ berriesSpent: 1, wasted: 1, offers: 1 })).toContain(
      'One berry given, and snatched: you stood too close.',
    );
    expect(text({ berriesSpent: 4, wasted: 1, offers: 4 })).toContain(
      '4 berries given, one snatched from under your feet.',
    );
    expect(text({ berriesSpent: 4, wasted: 2, offers: 4 })).toContain(
      '4 berries given, 2 snatched from under your feet.',
    );
    expect(text({ berriesSpent: 2, wasted: 2, offers: 2 })).toContain(
      '2 berries given, all snatched from under your feet.',
    );
  });

  it('names offers at the wrong moment, and waiting alone', () => {
    expect(text({ mistimed: 1, offers: 4 })).toContain('One offer came at the wrong moment.');
    expect(text({ mistimed: 3, offers: 4 })).toContain('3 offers came at the wrong moment.');
    expect(text({ elapsed: 100 })).toBe(
      'You read it well. Not one startle. No berries given. You only waited, and that was enough. Friends in 100 seconds.',
    );
    expect(text({ offers: 2 })).not.toContain('You only waited');
  });

  it('always ends on the time, in whole seconds', () => {
    for (const elapsed of [0.2, 28.6, 43, 99.5]) {
      const lines = tallyLines(facts({ elapsed }));
      expect(lines.at(-1)).toBe(`Friends in ${Math.max(1, Math.round(elapsed))} seconds.`);
    }
  });

  it('reads a real meadow: a berry pushed at its back is kept, and never earns the praise', () => {
    const s: BefriendState = createBefriend('twigjack', 9, 2);
    const inp = { offer: false, moving: false, gap: 150 };
    const dt = 1 / 30;
    let pushed = false;
    let since = 0;
    let mood = s.mood;
    while (!s.done && s.elapsed < 200) {
      since = s.mood === mood ? since + dt : 0;
      mood = s.mood;
      inp.offer = false;
      if (s.mood === 'wary' && s.looks > 0 && !pushed && since > 1 && !s.turning) {
        inp.offer = true;
        pushed = true;
      } else if (
        s.mood === 'curious' &&
        since > ATTENTIVE.reaction &&
        since < ATTENTIVE.reaction + dt
      ) {
        inp.offer = true;
      }
      stepBefriend(s, inp, dt);
    }
    expect(s.done).toBe(true);
    expect(s.wasted).toBe(0);
    expect(s.mistimed).toBe(1);
    expect(s.startles).toBe(0);
    // Both berries were eaten gladly: the push cost none.
    expect(s.berriesSpent).toBe(2);
    const said = tallyLines(s).join(' ');
    expect(said).not.toContain('You read it well');
    expect(said).toContain('2 berries given.');
    expect(said).toContain('One offer came at the wrong moment.');
    expect(said).toContain(`Friends in ${Math.round(s.elapsed)} seconds.`);
  });

  it('reads a real meadow: a berry left underfoot is the only one that is wasted', () => {
    const s: BefriendState = createBefriend('grubble', 9, 1);
    const inp = { offer: false, moving: false, gap: 150 };
    const dt = 1 / 30;
    while (!s.done && s.elapsed < 200) {
      // Sets the berry down on the first curious look and never steps back.
      inp.offer = s.mood === 'curious' && !s.laid && s.berries > 0;
      stepBefriend(s, inp, dt);
    }
    expect(s.done).toBe(true);
    expect(s.wasted).toBe(1);
    expect(tallyLines(s).join(' ')).toContain(
      'One berry given, and snatched: you stood too close.',
    );
  });
});
