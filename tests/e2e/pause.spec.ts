import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, screen, startStory, stub, tap } from './helpers';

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
    await expect(stub(page, 'hearth')).toBeVisible();

    await page.waitForTimeout(400);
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
});
