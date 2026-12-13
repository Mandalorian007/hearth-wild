import { describe, expect, it } from 'vitest';
import { KEEPERS } from '../../rules/types';
import { LINES } from './befriend';
import { hasLine, line } from './index';

describe('befriend lines', () => {
  it('are registered, short, and tidy', () => {
    for (const [id, text] of Object.entries(LINES)) {
      expect(hasLine(id), id).toBe(true);
      expect(line(id), id).toBe(text);
      expect(text.length, id).toBeLessThanOrEqual(72);
      expect(text, id).toBe(text.trim());
      expect(text.includes('  '), id).toBe(false);
    }
  });

  it('every creature has its hint and its plate', () => {
    for (const keeper of KEEPERS) {
      expect(hasLine(`befriend.hint.${keeper}`)).toBe(true);
      expect(hasLine(`befriend.plate.${keeper}`)).toBe(true);
    }
  });

  it('a prompt with a button says what the button does, as a tap', () => {
    for (const [id, text] of Object.entries(LINES)) {
      if (!text.includes('{key}')) continue;
      // The touch Use button takes its word from "to <verb>" and must not read "hold".
      expect(text, id).toMatch(/\{key\} to [a-z]{2,9}\b/);
      expect(/\bhold\b/i.test(text), id).toBe(false);
    }
  });
});
