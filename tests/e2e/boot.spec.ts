import { expect, test } from './fixtures';
import { action, boot, DEV_URL, PREVIEW_URL, screen } from './helpers';

test.describe('boot and title', () => {
  test('the production build boots to the title with WebGPU', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#app canvas')).toBeVisible();
    await expect(page.locator('.engine-msg')).toHaveCount(0);
    const title = screen(page, 'title');
    await expect(title.locator('h1')).toHaveText('Hearthwild');
    await expect(title.locator('.hw-tagline')).toBeVisible();
    await expect(action(page, 'new-story')).toBeFocused();
    await expect(action(page, 'continue')).toHaveCount(0);
    await expect(action(page, 'how-to-play')).toBeVisible();
    await expect(action(page, 'settings')).toBeVisible();
    expect(await page.evaluate(() => !!navigator.gpu)).toBe(true);
  });

  test('the title menu works from the keyboard', async ({ page }) => {
    await boot(page);
    await page.keyboard.press('ArrowDown');
    await expect(action(page, 'how-to-play')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(action(page, 'new-story')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(action(page, 'settings')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.tc-panel.hw-settings-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(action(page, 'settings')).toBeFocused();
  });

  test('dev routes and handles are inert in the production build', async ({ page }) => {
    await boot(page, `${PREVIEW_URL}?scene=ui&nogpu`);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(screen(page, 'kit')).toHaveCount(0);
    expect(await page.evaluate(() => '__hw' in window)).toBe(false);
  });

  test('the dev server exposes the ctx and jumps to scenes', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=2`);
    await expect(page.locator('.hw-screen[data-stub="expedition"] h3')).toContainText(
      'stage 2 of 3',
    );
    expect(await page.evaluate(() => '__hw' in window)).toBe(true);
  });

  test('without WebGPU the player gets a message, not a blank page', async ({ page }) => {
    await page.goto(`${DEV_URL}?nogpu`);
    await expect(page.locator('.engine-msg')).toBeVisible();
    await expect(page.locator('.hw-screen')).toHaveCount(0);
  });
});
