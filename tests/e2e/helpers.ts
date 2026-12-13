/** Shared steps for the specs: boot the game, find things, take screenshots. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { DEV_URL, PREVIEW_URL } from './ports';

export { DEV_URL, PREVIEW_URL };

/** Where screenshots for humans go (git-ignored). */
export const SCREENS_DIR = join(process.cwd(), 'docs', 'design', 'screens', 'local');

/** Open the game and wait until boot has finished (the title or a dev route is up). */
export async function boot(page: Page, url: string = PREVIEW_URL): Promise<void> {
  await page.goto(url);
  await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
}

/**
 * Press a game key the way a hand does: held across at least two frames. The game polls input
 * once a frame, so a zero-length press can fall between frames on a loaded machine.
 */
export async function tap(page: Page, key: string): Promise<void> {
  const frames = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.keyboard.down(key);
  await frames();
  await page.keyboard.up(key);
  await frames();
}

/** A full-frame scene root by name: title, story, stub, kit. */
export const screen = (page: Page, name: string): Locator =>
  page.locator(`.hw-screen[data-screen="${name}"]`);

/** A stub scene's root by scene name: hearth, map, expedition, befriend, ending. */
export const stub = (page: Page, name: string): Locator =>
  page.locator(`.hw-screen[data-stub="${name}"]`);

/** A button by its `data-action`. */
export const action = (page: Page, id: string): Locator => page.locator(`[data-action="${id}"]`);

/** The open modal panel with this class (hw-pause-panel, hw-settings-panel, hw-how-panel, …). */
export const panel = (page: Page, className: string): Locator =>
  page.locator(`.tc-panel.${className}`);

/** Turn pages until the open story chapter closes. */
export async function readStory(page: Page): Promise<void> {
  const story = screen(page, 'story');
  for (let i = 0; i < 12 && (await story.count()) > 0; i++) {
    const turn = action(page, 'turn-page');
    const last = (await turn.textContent()) === 'Close the chapter';
    await turn.click();
    if (last) break;
  }
  await expect(story).toHaveCount(0);
}

type DevGame = { __hw: { flow: { completeTutorial(): void; toHearth(): void; openMap(): void } } };

/**
 * Dev server only. Mark the first visit done and come back to the hearth, for specs that are
 * about what comes after it. The first visit itself is played by hand in hearth.spec.ts.
 */
export async function skipTutorial(page: Page): Promise<void> {
  await expect(screen(page, 'hearth')).toHaveAttribute('data-step', 'carryFlame');
  await page.evaluate(() => {
    const { flow } = (window as unknown as DevGame).__hw;
    flow.completeTutorial();
    flow.toHearth();
  });
  await expect(screen(page, 'hearth')).not.toHaveAttribute('data-step', 'carryFlame');
}

/** Dev server only. Open the map from the hearth, as the road sign does. */
export async function openMap(page: Page): Promise<void> {
  await expect(screen(page, 'hearth')).toBeVisible();
  await page.evaluate(() => (window as unknown as DevGame).__hw.flow.openMap());
  await expect(screen(page, 'map')).toBeVisible();
}

/** Title → New story → the prologue pages → the hearth (first visit). */
export async function startStory(page: Page): Promise<void> {
  await action(page, 'new-story').click();
  await expect(screen(page, 'story')).toBeVisible();
  await readStory(page);
  await expect(screen(page, 'hearth')).toBeVisible();
}

/** Save a PNG of the page to docs/design/screens/local/<name>.png once it has settled. */
export async function shot(page: Page, name: string): Promise<string> {
  mkdirSync(SCREENS_DIR, { recursive: true });
  const path = join(SCREENS_DIR, `${name}.png`);
  // Two frames so the canvas and any panel animation have painted.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForTimeout(350);
  await page.screenshot({ path });
  return path;
}
