/**
 * Screenshots for humans, written to docs/design/screens/local/ (git-ignored): the title, a
 * story page, pause, settings, how to play and the kit page. They assert nothing about pixels;
 * the fixtures still fail them on console errors and layout overflow.
 */
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, screen, shot, startStory } from './helpers';

test.describe('screenshots', () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test('title', async ({ page }) => {
    await boot(page);
    await expect(screen(page, 'title')).toBeVisible();
    await shot(page, 'title');
  });

  test('story page', async ({ page }) => {
    await boot(page);
    await action(page, 'new-story').click();
    await expect(screen(page, 'story')).toBeVisible();
    await shot(page, 'story-page');
  });

  test('pause', async ({ page }) => {
    await boot(page);
    await startStory(page);
    await page.keyboard.press('Escape');
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await shot(page, 'pause');
  });

  test('settings', async ({ page }) => {
    await boot(page);
    await action(page, 'settings').click();
    await expect(panel(page, 'hw-settings-panel')).toBeVisible();
    await shot(page, 'settings');
  });

  test('how to play', async ({ page }) => {
    await boot(page);
    await action(page, 'how-to-play').click();
    await expect(panel(page, 'hw-how-panel')).toBeVisible();
    await shot(page, 'how-to-play');
  });

  test('ui kit', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=ui`);
    await expect(screen(page, 'kit')).toBeVisible();
    await shot(page, 'ui-kit');
  });

  test('hearth, first visit', async ({ page }) => {
    await boot(page);
    await startStory(page);
    await shot(page, 'hearth-first-visit');
  });
});
