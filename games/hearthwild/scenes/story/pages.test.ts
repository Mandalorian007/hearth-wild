import { describe, expect, it } from 'vitest';
import { hasLine } from '../../content/lines';
import { STORY_SEQUENCES } from '../../content/lines/story';
import { chapterLeads, chapterPages, readStoryBook } from './pages';

describe('story pages', () => {
  it('reads every written chapter, and both endings by the names the flow uses', () => {
    for (const name of Object.keys(STORY_SEQUENCES)) {
      expect(chapterPages(name).length, name).toBeGreaterThan(0);
    }
    expect(chapterPages('prologue')).toHaveLength(3);
    expect(chapterPages('mend')).toHaveLength(3);
    expect(chapterPages('keep')).toHaveLength(1);
  });

  it('opens the prologue for a chapter that is not in the book', () => {
    expect(chapterPages('not-written')).toBe(chapterPages('prologue'));
  });

  it('has copy for every line of every page', () => {
    for (const name of [...Object.keys(STORY_SEQUENCES), 'mend', 'keep']) {
      for (const p of chapterPages(name)) {
        for (const id of [p.kicker, p.title, p.sub, ...p.body, p.closing]) {
          if (id !== undefined) expect(hasLine(id), id).toBe(true);
        }
      }
    }
  });

  it('drops chapters that are not lists of pages', () => {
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
    expect(chapterPages('mend', book)).toBe(book.prologue);
  });
});

describe('where a chapter leads', () => {
  it("begins play after the prologue and a road's chapter page", () => {
    expect(chapterLeads('prologue', false)).toBe('play');
    expect(chapterLeads('chapter.greenwake', true)).toBe('play');
  });

  it('goes home after a page where the story turns, and after the credits', () => {
    expect(chapterLeads('turn.greenwake', false)).toBe('hearth');
    expect(chapterLeads('credits', false)).toBe('hearth');
    expect(chapterLeads('credits', true)).toBe('hearth');
  });

  it('turns to the credits after an ending the first time, and home after that', () => {
    expect(chapterLeads('mend', false)).toBe('credits');
    expect(chapterLeads('keep', false)).toBe('credits');
    expect(chapterLeads('mend', true)).toBe('hearth');
    expect(chapterLeads('keep', true)).toBe('hearth');
  });
});
