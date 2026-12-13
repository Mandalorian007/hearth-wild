import { describe, expect, it } from 'vitest';
import { hasLine, line } from '../../content/lines';
import { LINES } from '../../content/lines/befriend';
import {
  type BefriendState,
  createBefriend,
  stepBefriend,
  trustPercent,
} from '../../rules/befriend';
import { KEEPERS } from '../../rules/types';
import { type StandingFacts, shownDelta, standing, stillTrue, type WhyFacts } from './why';

const facts = (over: Partial<WhyFacts> = {}): WhyFacts => ({
  mood: 'wary',
  done: false,
  looks: 1,
  near: true,
  laid: false,
  ...over,
});
const stand = (over: Partial<StandingFacts> = {}): StandingFacts => ({
  mood: 'wary',
  done: false,
  moving: false,
  hushed: false,
  onFloor: false,
  emptyHanded: false,
  ...over,
});

describe('a said line is cleared when its cause ends', () => {
  it('"it was not looking" goes the moment it looks at you', () => {
    for (const id of ['taught', 'taughtHand', 'kept', 'keptHand', 'notYet', 'snatched']) {
      const full = `befriend.why.${id}`;
      expect(hasLine(full), id).toBe(true);
      expect(stillTrue(full, facts({ mood: 'wary' })), id).toBe(true);
      expect(stillTrue(full, facts({ mood: 'curious' })), id).toBe(false);
      expect(stillTrue(full, facts({ mood: 'glad' })), id).toBe(false);
      expect(stillTrue(full, facts({ mood: 'startled' })), id).toBe(false);
    }
  });

  it('"it has not looked at you yet" goes at its first look', () => {
    expect(stillTrue('befriend.why.early', facts({ looks: 0 }))).toBe(true);
    expect(stillTrue('befriend.why.early', facts({ looks: 1, mood: 'curious' }))).toBe(false);
  });

  it('a startled line goes when it has settled', () => {
    for (const id of ['taughtStartled', 'taughtStartledHand', 'shied']) {
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'startled' })), id).toBe(true);
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'wary' })), id).toBe(false);
    }
    for (const id of ['rushed', 'pushed', 'noLoss']) {
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'startled' })), id).toBe(true);
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'curious' })), id).toBe(false);
    }
  });

  it('"too far" goes in reach; "its mouth is full" when it has eaten; "step back" when taken', () => {
    expect(stillTrue('befriend.why.tooFar', facts({ near: false }))).toBe(true);
    expect(stillTrue('befriend.why.tooFar', facts({ near: true }))).toBe(false);
    expect(stillTrue('befriend.why.busy', facts({ mood: 'glad' }))).toBe(true);
    expect(stillTrue('befriend.why.busy', facts({ mood: 'wary' }))).toBe(false);
    expect(stillTrue('befriend.why.laid', facts({ mood: 'curious', laid: true }))).toBe(true);
    expect(stillTrue('befriend.why.laid', facts({ mood: 'glad', laid: false }))).toBe(false);
    expect(stillTrue('befriend.why.busyLaid', facts({ laid: false }))).toBe(false);
  });

  it('a gain is not left up over the next look or a startle', () => {
    for (const id of ['glad', 'streak', 'hand']) {
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'glad' })), id).toBe(true);
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'curious' })), id).toBe(false);
      expect(stillTrue(`befriend.why.${id}`, facts({ mood: 'startled' })), id).toBe(false);
    }
  });

  it('nothing is left up once they are friends', () => {
    for (const id of Object.keys(LINES)) {
      if (id.startsWith('befriend.why.')) expect(stillTrue(id, facts({ done: true }))).toBe(false);
    }
  });

  it('every line said while it looks away is false once it is curious', () => {
    // The cold review's case: "It was not looking" under a chip that said Curious.
    for (const id of Object.keys(LINES)) {
      if (!id.startsWith('befriend.why.')) continue;
      if (!/not looking|looked away|Not yet|not looked/.test(line(id))) continue;
      expect(stillTrue(id, facts({ mood: 'curious' })), id).toBe(false);
    }
  });
});

describe('the standing line', () => {
  it('says trust is growing only while it is', () => {
    expect(standing(stand())).toBe('befriend.why.patience');
    expect(standing(stand({ moving: true }))).toBe('befriend.why.steps');
    expect(standing(stand({ hushed: true }))).toBe('befriend.why.hushed');
    expect(standing(stand({ hushed: true, onFloor: true }))).toBe('befriend.why.usedTo');
    expect(standing(stand({ mood: 'curious' }))).toBe('');
    expect(standing(stand({ mood: 'startled', onFloor: true }))).toBe('befriend.why.usedTo');
    expect(standing(stand({ done: true }))).toBe('');
  });

  it('with no berries, says so first, and that an open hand works', () => {
    expect(standing(stand({ emptyHanded: true }))).toBe('befriend.why.noBerries');
    expect(standing(stand({ emptyHanded: true, mood: 'curious' }))).toBe('befriend.why.noBerries');
    expect(line('befriend.why.noBerries')).toMatch(/open hand works too/);
    expect(line('befriend.why.noBerries')).toMatch(/longer/);
  });

  it('never carries a number', () => {
    const moods = ['curious', 'wary', 'startled', 'glad'] as const;
    for (const mood of moods) {
      for (const bits of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
        const id = standing(
          stand({
            mood,
            moving: !!(bits & 1),
            hushed: !!(bits & 2),
            onFloor: !!(bits & 4),
            emptyHanded: !!(bits & 8),
          }),
        );
        if (id === '') continue;
        expect(hasLine(id), id).toBe(true);
        expect(line(id), id).not.toMatch(/\{n\}|[+−-]\s?\d/);
      }
    }
  });

  it('follows the rules through a real meadow: "growing" only on steps where trust grew', () => {
    for (const keeper of KEEPERS) {
      const s: BefriendState = createBefriend(keeper, 17, 2);
      const inp = { offer: false, moving: false, gap: 150 };
      let step = 0;
      while (!s.done && s.elapsed < 19) {
        inp.offer = step % 23 === 0;
        const before = s.trust;
        stepBefriend(s, inp, 1 / 30);
        const id = standing({
          mood: s.mood,
          done: s.done,
          moving: false,
          hushed: s.hushed,
          onFloor: false,
          emptyHanded: false,
        });
        if (id === 'befriend.why.hushed') expect(s.trust, keeper).toBeLessThanOrEqual(before);
        step += 1;
      }
    }
  });
});

describe('the number in a line is what the bar did', () => {
  it('is the change in the whole percent shown', () => {
    expect(shownDelta(24, 40)).toBe(16);
    expect(shownDelta(41, 36)).toBe(5);
    expect(shownDelta(0, 0)).toBe(0);
  });

  it('a mistimed press never moves the bar, so no line about one has a number', () => {
    for (const id of ['kept', 'keptHand', 'taught', 'taughtHand', 'early', 'notYet', 'tooFar']) {
      expect(line(`befriend.why.${id}`), id).not.toMatch(/\{n\}|Trust [+−]/);
    }
    for (const keeper of KEEPERS) {
      const s = createBefriend(keeper, 5, 3);
      const inp = { offer: false, moving: false, gap: 150 };
      let step = 0;
      while (!s.done && s.elapsed < 19) {
        inp.offer = step % 7 === 0;
        const before = trustPercent(s);
        const ev = stepBefriend(s, inp, 1 / 30);
        for (const e of ev) {
          if (
            e.type === 'kept' ||
            e.type === 'early' ||
            e.type === 'tooFar' ||
            e.type === 'taught'
          ) {
            expect(shownDelta(before, trustPercent(s)), `${keeper} ${e.type}`).toBe(0);
          }
          if (e.type === 'glad') {
            // What the line prints is what the bar moved by: never "+0" for something taken.
            expect(shownDelta(before, trustPercent(s)), keeper).toBeGreaterThan(0);
          }
        }
        step += 1;
      }
    }
  });
});
