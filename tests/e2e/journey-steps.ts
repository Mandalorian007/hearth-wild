/** Steps shared by the journey and story specs: read a chapter, play a region through the stubs. */
import { expect, type Page } from '@playwright/test';
import { action, openMap, panel, screen, skipTutorial } from './helpers';

export { tap } from './helpers';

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

type DevFlow = { stageCleared(): void; fall(): void; finishBefriend(): void };
const devFlow = (page: Page, call: keyof DevFlow): Promise<void> =>
  page.evaluate((name) => {
    (window as unknown as { __hw: { flow: DevFlow } }).__hw.flow[name]();
  }, call);

/**
 * These specs are about the road between the scenes, not the fight, so on the dev server they
 * end a stage or the meadow through the flow the scenes themselves call. The fight and the
 * meadow are played for real in expedition.spec.ts, befriend.spec.ts and full-run.spec.ts.
 */
export async function clearStage(page: Page, stage?: number): Promise<void> {
  const fight = screen(page, 'expedition');
  await expect(fight).toBeVisible();
  if (stage) await expect(fight).toHaveAttribute('data-stage', String(stage));
  await devFlow(page, 'stageCleared');
}

export async function fallInStage(page: Page): Promise<void> {
  await expect(screen(page, 'expedition')).toBeVisible();
  await devFlow(page, 'fall');
}

export async function finishBefriend(page: Page): Promise<void> {
  await expect(screen(page, 'befriend')).toBeVisible();
  await devFlow(page, 'finishBefriend');
}

/** Read the open chapter (which must be `chapter`) to its last page and close it. */
export async function readChapter(page: Page, chapter: string): Promise<void> {
  const story = page.locator(`.hw-screen[data-screen="story"][data-chapter="${chapter}"]`);
  await expect(story).toBeVisible();
  for (let i = 0; i < 12; i++) {
    const turn = story.locator('[data-action="turn-page"]');
    // The reader marks its last page (`data-last`): the button's words differ by chapter.
    const last = (await turn.getAttribute('data-last')) === 'true';
    await turn.click();
    if (last) break;
  }
  await expect(story).toHaveCount(0);
}

/** Title → New story → skip the prologue → finish the tutorial: the hearth, with the map open to use. */
export async function toFirstHearth(page: Page): Promise<void> {
  await action(page, 'new-story').click();
  await action(page, 'skip-story').click();
  await skipTutorial(page);
  await expect(screen(page, 'hearth')).toBeVisible();
}

/** Hearth → map → Set out for `dest` (reading its chapter page if this is the first time). */
export async function setOut(page: Page, dest: string, firstTime = true): Promise<void> {
  await openMap(page);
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

/** A whole region by the road: three stages, the keeper, the report, the turned page. */
export async function freeRegion(page: Page, region: Region): Promise<void> {
  await setOut(page, region);
  for (let stage = 1; stage <= 3; stage++) await clearStage(page, stage);
  await finishBefriend(page);
  await closeHomecoming(page, region);
  await expect(screen(page, 'hearth')).toBeVisible();
}
