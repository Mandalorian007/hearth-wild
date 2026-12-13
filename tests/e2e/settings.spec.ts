import { expect, test } from './fixtures';
import { action, boot, panel, startStory } from './helpers';

test.describe('settings', () => {
  test('settings persist across a reload', async ({ page }) => {
    await boot(page);
    await action(page, 'settings').click();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();

    await settings.locator('[data-scale="130"]').click();
    await expect(settings.locator('[data-scale="130"]')).toHaveAttribute('aria-pressed', 'true');
    await settings.getByLabel('Reduce motion').check();
    await settings.getByLabel('Screen shake').uncheck();
    await settings.getByLabel('Music').fill('0.3');
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-reduced-motion', '');
    await settings.getByRole('button', { name: 'Close' }).click();
    await expect(settings).toHaveCount(0);

    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-reduced-motion', '');
    await action(page, 'settings').click();
    await expect(settings.locator('[data-scale="130"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(settings.locator('[data-scale="100"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(settings.getByLabel('Reduce motion')).toBeChecked();
    await expect(settings.getByLabel('Screen shake')).not.toBeChecked();
    await expect(settings.getByLabel('Music')).toHaveValue('0.3');
  });

  test('text size makes text larger', async ({ page }) => {
    await boot(page);
    // Body-sized text scales fully; large display text only grows when it would fall behind.
    const label = action(page, 'how-to-play');
    const size = () => label.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    const before = await size();
    await action(page, 'settings').click();
    await panel(page, 'hw-settings-panel').locator('[data-scale="150"]').click();
    await page.keyboard.press('Escape');
    expect(await size()).toBeGreaterThan(before * 1.3);
  });

  test('reset story asks, erases the story and keeps settings', async ({ page }) => {
    await boot(page);
    await startStory(page);
    await page.keyboard.press('Escape');
    await panel(page, 'hw-pause-panel').getByRole('button', { name: 'Settings' }).click();
    const settings = panel(page, 'hw-settings-panel');
    await settings.locator('[data-scale="115"]').click();
    await action(page, 'reset-story').click();
    const confirm = panel(page, 'hw-confirm');
    await expect(confirm.getByRole('button', { name: 'Keep my story' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Erase the story' }).click();

    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(page.locator('.hw-screen[data-screen="title"]')).toBeVisible();
    await expect(action(page, 'continue')).toHaveCount(0);
    await action(page, 'settings').click();
    await expect(settings.locator('[data-scale="115"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('how to play shows the rule and the controls', async ({ page }) => {
    await boot(page);
    await action(page, 'how-to-play').click();
    const how = panel(page, 'hw-how-panel');
    await expect(how.locator('.hw-rule')).toContainText('lantern');
    await expect(how.locator('.hw-controls tbody tr')).toHaveCount(9);
    await expect(how.locator('.hw-controls')).toContainText('Lantern strike');
    await page.keyboard.press('Escape');
    await expect(how).toHaveCount(0);
  });
});
