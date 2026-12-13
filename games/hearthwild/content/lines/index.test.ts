import { describe, expect, it } from 'vitest';
import { SHELL_LINES } from '../../ui/lines';
import { collectLines, hasLine, line, lineIds, registerLines } from './index';

describe('line registry', () => {
  it('returns shell copy by id', () => {
    expect(line('shell.title')).toBe('Hearthwild');
    expect(hasLine('shell.newStory')).toBe(true);
  });

  it('fills parameters and leaves unknown ones visible', () => {
    expect(line('shell.story.page', { n: 2, total: 5 })).toBe('Page 2 of 5');
    expect(line('shell.story.page', { n: 2 })).toBe('Page 2 of {total}');
  });

  it('returns the id for a missing line', () => {
    expect(line('nope.missing')).toBe('nope.missing');
    expect(hasLine('nope.missing')).toBe(false);
  });

  it('accepts modules that export LINES or a default record, and ignores the rest', () => {
    collectLines({
      './a.ts': { LINES: { 'test.a': 'A {x}' }, other: 3 },
      './b.ts': { default: { 'test.b': 'B' } },
      './c.ts': { nothing: true },
      './d.ts': null,
    });
    expect(line('test.a', { x: 1 })).toBe('A 1');
    expect(line('test.b')).toBe('B');
  });

  it('later registrations win', () => {
    registerLines({ 'test.dup': 'one' });
    registerLines({ 'test.dup': 'two' });
    expect(line('test.dup')).toBe('two');
  });

  it('has every shell line, none empty, none with a stray brace', () => {
    for (const [id, text] of Object.entries(SHELL_LINES)) {
      expect(lineIds()).toContain(id);
      expect(text.trim().length, id).toBeGreaterThan(0);
      expect(text.replace(/\{\w+\}/g, ''), id).not.toMatch(/[{}]/);
    }
  });
});
