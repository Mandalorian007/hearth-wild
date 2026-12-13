/** Steps shared by the journey and story specs: read a chapter, play a region through the stubs. */
import { expect, type Page } from '@playwright/test';
import { action, panel, screen } from './helpers';

export const REGIONS = [
  'highDraught',
  'greenwake',
  'lowFens',
  'shalefall',
  'cinderSteps',
  'stormfield',
] as const;
export type Region = (typeof REGIONS)[number];

/** Regions whose homecoming is followed by a "the story turns" page. */
const TURNS: readonly string[] = ['greenwake', 'lowFens', 'shalefall', 'cinderSteps', 'stormfield'];

/** Hold a polled game key across two frames, so the game's input sees it. */
export async function tap(page: Page, key: string): Promise<void> {
  const frames = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.keyboard.down(key);
  await frames();
  await page.keyboard.up(key);
  await frames();
}

/** Read the open chapter (which must be `chapter`) to its last page and close it. */
export async function readChapter(page: Page, chapter: string): Promise<void> {
  const story = page.locator(`.hw-screen[data-screen="story"][data-chapter="${chapter}"]`);
  await expect(story).toBeVisible();
  for (let i = 0; i < 12; i++) {
    const turn = story.locator('[data-action="turn-page"]');
    const last = (await turn.textContent()) === 'Close the chapter';
    await turn.click();
    if (last) break;
  }
  await expect(story).toHaveCount(0);
}

/** Title → New story → skip the prologue → finish the tutorial: the hearth, with the map open to use. */
export async function toFirstHearth(page: Page): Promise<void> {
  await action(page, 'new-story').click();
  await action(page, 'skip-story').click();
  await action(page, 'finish-tutorial').click();
  await expect(action(page, 'open-map')).toBeVisible();
}

/** Hearth → map → Set out for `dest` (reading its chapter page if this is the first time). */
export async function setOut(page: Page, dest: string, firstTime = true): Promise<void> {
  await action(page, 'open-map').click();
  await expect(screen(page, 'map')).toBeVisible();
  await action(page, `place-${dest}`).click();
  await action(page, `embark-${dest}`).click();
  if (firstTime) await readChapter(page, dest === 'ringworks' ? 'ringworks' : `chapter.${dest}`);
}

/** Close the homecoming report and read the page the story turns to, if this region has one. */
export async function closeHomecoming(page: Page, region: string | null): Promise<void> {
  await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
  await action(page, 'close-homecoming').click();
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  if (region && TURNS.includes(region)) await readChapter(page, `turn.${region}`);
}

/** A whole region through the stubs: three stages, the keeper, the report, the turned page. */
export async function freeRegion(page: Page, region: Region): Promise<void> {
  await setOut(page, region);
  for (let stage = 1; stage <= 3; stage++) {
    await expect(page.locator('.hw-screen[data-stub="expedition"] h3')).toContainText(
      `stage ${stage} of 3`,
    );
    await action(page, 'clear-stage').click();
  }
  await action(page, 'finish-befriend').click();
  await closeHomecoming(page, region);
  await expect(action(page, 'open-map')).toBeVisible();
}
