import { describe, expect, it } from 'vitest';
import { hasLine } from '../../content/lines';
import { chapterPages, PLACEHOLDER_BOOK, readStoryBook } from './pages';

describe('story pages', () => {
  it('has a two-page placeholder prologue and both endings', () => {
    expect(chapterPages('prologue', {})).toHaveLength(2);
    expect(chapterPages('mend', {})).toHaveLength(1);
    expect(chapterPages('keep', {})).toHaveLength(1);
  });

  it('never returns an empty chapter', () => {
    expect(chapterPages('not-written-yet', {}).length).toBeGreaterThan(0);
  });

  it('has copy for every placeholder line', () => {
    const all = [...Object.values(PLACEHOLDER_BOOK).flat(), ...chapterPages('nope', {})];
    for (const p of all) {
      for (const id of [p.title, ...p.body]) expect(id && hasLine(id), id).toBe(true);
    }
  });

  it('prefers the story module when it defines the chapter', () => {
    const book = readStoryBook({
      './story.ts': {
        STORY_PAGES: {
          prologue: [{ id: 'p1', body: ['story.p1.a'] }],
          broken: [{ nope: true }],
          empty: [],
        },
      },
      './other.ts': { LINES: {} },
    });
    expect(Object.keys(book)).toEqual(['prologue']);
    expect(chapterPages('prologue', book)[0]?.id).toBe('p1');
    expect(chapterPages('mend', book)).toBe(PLACEHOLDER_BOOK.mend);
  });
});
