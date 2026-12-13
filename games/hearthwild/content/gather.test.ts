import { describe, expect, it } from 'vitest';
import { GATHER } from './gather';
import { line } from './lines';

describe('gathering reads the same in a glade and at the hearth', () => {
  it('one set of numbers', () => {
    expect(GATHER).toEqual({ hold: 0.5, drain: 0.3, reach: 150 });
  });

  it('one wording: hold the key to gather the thing', () => {
    const glade = line('expedition.prompt.gather', { key: 'E', what: 'wood' });
    expect(glade).toBe('Hold E to gather wood');
    // The hearth's HUD puts the key glyph in for `{key}` itself.
    expect(line('hearthScene.prompt.gather', { what: 'wood' })).toBe(glade.replace('E', '{key}'));
    expect(line('tutorial.prompt.gather')).toBe('Hold {key} to pick berries');
    expect(line('hearthScene.prompt.packFull')).toBe('Pack full. Hold {key} to pick for the store');
  });
});
