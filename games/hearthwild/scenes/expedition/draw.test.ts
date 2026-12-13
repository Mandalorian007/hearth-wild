import { describe, expect, it } from 'vitest';
import type { Hollow } from '../../rules/combat';
import { boldFrost, flinches, HIT_FLASH } from './draw';

const ALL: Hollow['state'][] = [
  'rising',
  'approach',
  'circle',
  'windup',
  'attack',
  'recover',
  'stagger',
  'hesitate',
  'channel',
  'still',
  'kneel',
  'warmed',
];

describe('a Hollow that is hit shows it', () => {
  it('flinches on the blow while it walks, waits or reels', () => {
    for (const state of ['approach', 'circle', 'recover', 'hesitate', 'stagger'] as const) {
      expect(flinches(state, 1), state).toBe(true);
    }
  });

  it('never covers a warning: no flinch while it winds up, strikes or channels', () => {
    for (const state of ['windup', 'attack', 'channel'] as const) {
      expect(flinches(state, 1), state).toBe(false);
    }
  });

  it('does not flinch when it is out of the fight, or rising', () => {
    for (const state of ['still', 'kneel', 'warmed', 'rising'] as const) {
      expect(flinches(state, 1), state).toBe(false);
    }
  });

  it('is short: over before the flash has faded, and not at all without a hit', () => {
    for (const state of ALL) expect(flinches(state, 0), state).toBe(false);
    expect(flinches('approach', 0.2)).toBe(false);
    // Long enough to see (several frames at 60 fps), short enough not to hide the next move.
    expect(HIT_FLASH).toBeGreaterThanOrEqual(0.15);
    expect(HIT_FLASH).toBeLessThanOrEqual(0.3);
  });
});

describe('every Warden attack is drawn as boldly as the dash lane', () => {
  it('a Warden blow and the charge wear the bold frost edge', () => {
    for (const a of [
      'wardenDash',
      'charge',
      'rootPatch',
      'lash',
      'wave',
      'wardenSlam',
      'boulder',
      'flameCone',
      'ember',
      'chain',
      'bolt',
    ])
      expect(boldFrost(a), a).toBe(true);
  });
  it('an ordinary Hollow blow keeps the thin one, so the bold edge means "this costs a lot"', () => {
    for (const a of ['lunge', 'peck', 'shard', 'slam', 'gust']) expect(boldFrost(a), a).toBe(false);
  });
});
