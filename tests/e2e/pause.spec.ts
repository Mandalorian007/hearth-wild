import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, screen, startStory, tap } from './helpers';

test.describe('pause', () => {
  test('Esc pauses and resumes; the title has no pause', async ({ page }) => {
    await boot(page);
    await tap(page, 'Escape');
    await page.waitForTimeout(200);
    await expect(page.locator('.tc-panel')).toHaveCount(0);

    await startStory(page);
    const pause = panel(page, 'hw-pause-panel');
    await tap(page, 'Escape');
    await expect(pause).toBeVisible();
    await expect(pause.getByRole('button', { name: 'Resume' })).toBeFocused();
    await tap(page, 'Escape');
    await expect(pause).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();

    // At once, with no wait: the press that closed the menu is spent when the key comes up,
    // and the next press is a new one. (A timer here used to eat it on a slow machine.)
    for (let i = 0; i < 3; i++) {
      await tap(page, 'Escape');
      await expect(pause).toBeVisible();
      await tap(page, 'Escape');
      await expect(pause).toHaveCount(0);
    }
    await tap(page, 'Escape');
    await expect(pause).toBeVisible();
    await pause.getByRole('button', { name: 'Resume' }).click();
    await expect(pause).toHaveCount(0);
  });

  test('the pause menu is keyboard navigable and leads to the title', async ({ page }) => {
    await boot(page);
    await startStory(page);
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause.getByRole('button', { name: 'Resume' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(pause.getByRole('button', { name: 'Settings' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(panel(page, 'hw-settings-panel')).toBeVisible();
    await tap(page, 'Escape');
    await expect(panel(page, 'hw-settings-panel')).toHaveCount(0);
    await expect(pause).toBeVisible();

    await pause.getByRole('button', { name: 'Close the book' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(action(page, 'continue')).toBeVisible();
  });

  test('on an expedition the pause menu offers the walk home', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    // Walking home gives up the stage, so it asks first.
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'Walk home' }).click();
    await expect(page.locator('.tc-panel[data-confirm="retreat"]')).toHaveCount(0);
    await expect(screen(page, 'expedition')).toHaveCount(0);
  });

  // The pause panel owns the question. A scene on the road may still put its own in front of
  // `flow.retreat` (the seam this replaces); these take that away, as the scene will.
  type Hw = {
    flow: { retreat?: unknown };
    panels: { pause(): void; walkHome(q: { body?: string; result?(): undefined }): () => void };
  };
  const dropSceneQuestion = (page: Page): Promise<boolean> =>
    page.evaluate(() => {
      const hw = (window as unknown as { __hw: Hw }).__hw;
      delete hw.flow.retreat;
      return typeof hw.flow.retreat === 'function';
    });

  // The menu again, without a key press: these tests are about the question, not the Esc key.
  const openPause = (page: Page): Promise<void> =>
    page.evaluate(() => (window as unknown as { __hw: Hw }).__hw.panels.pause());

  test('the pause panel asks before the walk home, once, in its own words', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await expect(screen(page, 'expedition')).toBeVisible();
    expect(await dropSceneQuestion(page)).toBe(true);
    const pause = panel(page, 'hw-pause-panel');
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');

    await tap(page, 'Escape');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await expect(ask).toBeVisible();
    await expect(page.locator('.hw-confirm')).toHaveCount(1);
    await expect(ask).toContainText('Walk home now? You keep what you carry.');
    // And what it costs, in one more line, before the answer.
    await expect(ask.locator('[data-role="cost"]')).toContainText(
      '2 days pass at the hearth, and this stage starts again.',
    );
    // The safe answer has the focus, and it goes back to play: no menu left to close.
    await expect(ask.getByRole('button', { name: 'Stay' })).toBeFocused();
    await ask.getByRole('button', { name: 'Stay' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'expedition')).toBeVisible();

    // Esc is "stay" too.
    await openPause(page);
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await expect(ask).toBeVisible();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'expedition')).toBeVisible();

    await openPause(page);
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await ask.getByRole('button', { name: 'Walk home', exact: true }).click();
    await expect(ask).toHaveCount(0);
    await expect(screen(page, 'expedition')).toHaveCount(0);
    await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
  });

  test('a scene gives the walk-home question its words and its result', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await expect(screen(page, 'expedition')).toBeVisible();
    await dropSceneQuestion(page);
    await page.evaluate(() => {
      const w = window as unknown as { __hw: Hw; __asked: number; __release: () => void };
      w.__asked = 0;
      w.__release = w.__hw.panels.walkHome({
        body: 'Walk home now? Twigjack will wait here in the meadow.',
        result: () => {
          w.__asked += 1;
          return undefined;
        },
      });
    });
    const pause = panel(page, 'hw-pause-panel');
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await tap(page, 'Escape');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await expect(ask).toContainText('Twigjack will wait here in the meadow.');
    await ask.getByRole('button', { name: 'Walk home', exact: true }).click();
    await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(1);
    // Released, the question is the panel's own again (calling the release twice is fine).
    await page.evaluate(() => {
      const w = window as unknown as { __release: () => void };
      w.__release();
      w.__release();
    });
  });

  test('a scene that still asks for itself is the only one that asks', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await tap(page, 'Escape');
    await panel(page, 'hw-pause-panel')
      .getByRole('button', { name: 'Walk home to the hearth' })
      .click();
    await expect(page.locator('.tc-panel[data-confirm="retreat"]')).toBeVisible();
    await expect(page.locator('.tc-panel[data-confirm="retreat"]')).toHaveCount(1);
    await expect(page.locator('.hw-confirm')).toHaveCount(1);
    // The scene's own question still says what the walk costs, once, and Stay has the focus.
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask.locator('[data-role="cost"]')).toHaveCount(1);
    await expect(ask.locator('[data-role="cost"]')).toContainText('2 days pass at the hearth');
    await expect(ask.getByRole('button', { name: 'Stay' })).toBeFocused();
    await expect(ask.getByRole('button', { name: 'Stay' })).toBeInViewport({ ratio: 1 });
  });
});
