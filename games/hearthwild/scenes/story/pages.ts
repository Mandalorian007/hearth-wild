/**
 * Story pages: the shape the reader shows, and where chapters come from.
 *
 * The real chapters belong to the story-audio workstream. When its module
 * `content/lines/story.ts` exists and exports `STORY_PAGES: StoryBook`, those pages are used.
 * Until then (and for any chapter it does not define) the short placeholders below stand in.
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

const page = (chapter: string, n: number, lines: string[], plate?: string): StoryPage => ({
  id: `${chapter}.${n}`,
  plate,
  title: `shell.placeholder.${chapter}.${n}.title`,
  body: lines.map((l) => `shell.placeholder.${chapter}.${n}.${l}`),
});

export const PLACEHOLDER_BOOK: StoryBook = {
  prologue: [
    page('prologue', 1, ['a', 'b'], 'ringDark'),
    page('prologue', 2, ['a', 'b'], 'hearth'),
  ],
  mend: [page('mend', 1, ['a'], 'endingWarm')],
  keep: [page('keep', 1, ['a'], 'endingCold')],
};

const UNWRITTEN: readonly StoryPage[] = [page('chapter', 1, ['a'])];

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

/** The pages of `chapter`: the written ones, else a placeholder. Never empty. */
export function chapterPages(chapter: string, written: StoryBook = WRITTEN): readonly StoryPage[] {
  return written[chapter] ?? PLACEHOLDER_BOOK[chapter] ?? UNWRITTEN;
}
