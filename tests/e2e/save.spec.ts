import { expect, test } from './fixtures';
import { action, boot, DEV_URL, screen, skipTutorial, startStory } from './helpers';

const SAVE_KEY_PART = 'hearthwild';

test.describe('save and continue', () => {
  test('progress survives a reload and Continue returns to the hearth', async ({ page }) => {
    await boot(page, DEV_URL);
    await startStory(page);
    await skipTutorial(page);
    await expect(screen(page, 'hearth')).toBeVisible();

    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await expect(action(page, 'continue')).toBeFocused();
    await action(page, 'continue').click();
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(screen(page, 'hearth')).not.toHaveAttribute('data-step', 'carryFlame');

    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.some((k) => k.includes(SAVE_KEY_PART))).toBe(true);
  });

  test('a new story over an old one asks first', async ({ page }) => {
    await boot(page, DEV_URL);
    await startStory(page);
    await page.reload();
    await action(page, 'new-story').click();
    const confirm = page.locator('.tc-panel.hw-confirm');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Keep my story' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(action(page, 'continue')).toBeVisible();

    await action(page, 'new-story').click();
    await confirm.getByRole('button', { name: 'Begin again' }).click();
    await expect(page.locator('.hw-screen[data-screen="story"]')).toBeVisible();
  });

  test('a corrupt save is repaired and the player is told', async ({ page }) => {
    await boot(page, DEV_URL);
    await startStory(page);
    const key = await page.evaluate(
      (part) => Object.keys(localStorage).find((k) => k.includes(part) && !k.endsWith(':audio')),
      SAVE_KEY_PART,
    );
    expect(key).toBeTruthy();
    // Corrupt it as the next page loads: the game writes its save once more as this one closes.
    await page.addInitScript((k) => {
      if (sessionStorage.getItem('e2e-corrupted')) return;
      sessionStorage.setItem('e2e-corrupted', '1');
      localStorage.setItem(k as string, '{broken');
    }, key);
    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await expect(page.locator('.tc-toast')).toContainText('could not be read');
    await expect(action(page, 'continue')).toHaveCount(0);
    await expect(action(page, 'new-story')).toBeVisible();
  });
});
