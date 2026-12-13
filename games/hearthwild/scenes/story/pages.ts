/**
 * Story pages: the shape the reader shows, and where chapters come from.
 *
 * The chapters are written in `content/lines/story.ts` (`STORY_PAGES`). A chapter id that is
 * not in the book opens the prologue, so the reader never shows an empty page.
 */

/** One page of a chapter. `title` and `body` hold line ids (`content/lines`). */
export interface StoryPage {
  id: string;
  /** Names a picture for the plate area; drawn by the art module when present. */
  plate?: string;
  /** Small heading above the title. */
  kicker?: string;
  title?: string;
  /** Small type under the title. */
  sub?: string;
  body: readonly string[];
  /** A closing line set apart from the body. */
  closing?: string;
}

/** Chapter id → its pages, in reading order. */
export type StoryBook = Readonly<Record<string, readonly StoryPage[]>>;

const isPage = (v: unknown): v is StoryPage =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as StoryPage).id === 'string' &&
  Array.isArray((v as StoryPage).body);

/** Pull a StoryBook out of whatever the story module exports; bad chapters are dropped. */
export function readStoryBook(modules: Readonly<Record<string, unknown>>): StoryBook {
  const book: Record<string, readonly StoryPage[]> = {};
  for (const mod of Object.values(modules)) {
    const pages = (mod as { STORY_PAGES?: unknown } | null)?.STORY_PAGES;
    if (typeof pages !== 'object' || pages === null) continue;
    for (const [chapter, list] of Object.entries(pages)) {
      if (Array.isArray(list) && list.length > 0 && list.every(isPage)) book[chapter] = list;
    }
  }
  return book;
}

const WRITTEN: StoryBook = readStoryBook(
  import.meta.glob('../../content/lines/story.ts', { eager: true }) as Record<string, unknown>,
);

/** The pages of `chapter`. An unknown chapter reads as the prologue. */
export function chapterPages(chapter: string, written: StoryBook = WRITTEN): readonly StoryPage[] {
  return written[chapter] ?? written.prologue ?? [];
}

/** Where a chapter leads when its last page is turned. */
export type ChapterLeads = 'play' | 'credits' | 'hearth';

/**
 * Where `chapter` leads, so the last page's button can say it: the prologue and a road's chapter
 * page begin play ("Begin"); a page where the story turns, and the credits, go back to the
 * hearth; an ending is followed by the credits the first time, and by the hearth after that.
 */
export function chapterLeads(chapter: string, creditsRead: boolean): ChapterLeads {
  if (chapter === 'credits' || chapter.startsWith('turn.')) return 'hearth';
  if (chapter === 'mend' || chapter === 'keep') return creditsRead ? 'hearth' : 'credits';
  return 'play';
}
