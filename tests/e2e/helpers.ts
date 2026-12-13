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

/** Title → New story → both prologue pages → the hearth stub (tutorial). */
export async function startStory(page: Page): Promise<void> {
  await action(page, 'new-story').click();
  await expect(screen(page, 'story')).toBeVisible();
  await action(page, 'turn-page').click();
  await action(page, 'turn-page').click();
  await expect(stub(page, 'hearth')).toBeVisible();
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
