import { expect, test } from './fixtures';
import { action, boot, DEV_URL, screen } from './helpers';
import {
  clearStage,
  closeHomecoming,
  freeRegion,
  REGIONS,
  readChapter,
  setOut,
  toFirstHearth,
} from './journey-steps';

test.describe('new story', () => {
  test('new story → prologue → hearth', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'new-story').click();
    const story = screen(page, 'story');
    await expect(story).toHaveAttribute('data-chapter', 'prologue');
    await expect(story.locator('.hw-page-count')).toHaveText('Page 1 of 3');
    await expect(story.locator('h2')).toHaveText('The Ringwright');
    await expect(story.locator('.hw-page-body p').first()).not.toBeEmpty();
    await expect(action(page, 'turn-page')).toHaveText('Turn the page');

    await action(page, 'turn-page').click();
    await expect(story.locator('.hw-page-count')).toHaveText('Page 2 of 3');
    await action(page, 'turn-page').click();
    await expect(story.locator('.hw-page-closing')).not.toBeEmpty();
    await expect(action(page, 'turn-page')).toHaveText('Close the chapter');

    await action(page, 'turn-page').click();
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(screen(page, 'hearth')).toHaveAttribute('data-step', 'carryFlame');
    await expect(story).toHaveCount(0);
  });

  test('pages turn from the keyboard, back and forth', async ({ page }) => {
    await boot(page, DEV_URL);
    await page.keyboard.press('Enter');
    const count = screen(page, 'story').locator('.hw-page-count');
    await expect(count).toHaveText('Page 1 of 3');
    await page.keyboard.press('ArrowRight');
    await expect(count).toHaveText('Page 2 of 3');
    await page.keyboard.press('ArrowLeft');
    await expect(count).toHaveText('Page 1 of 3');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(count).toHaveText('Page 3 of 3');
    await page.keyboard.press('Enter');
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('the prologue can be skipped', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'new-story').click();
    await action(page, 'skip-story').click();
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('the whole story clicks through to an ending', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    // Each region: its chapter page, three stages, the keeper, the report, the turned page.
    for (const region of REGIONS) await freeRegion(page, region);
    // The Ringworks has two stages, then the last page (the real ending scene).
    await setOut(page, 'ringworks');
    await clearStage(page);
    await clearStage(page);
    await expect(screen(page, 'ending')).toBeVisible();
    await action(page, 'ending-mend').click();
    await readChapter(page, 'mend');
    await readChapter(page, 'credits');
    // Home from the Ringworks: the report, then the hearth with the page to turn back.
    await closeHomecoming(page, null);
    await expect(screen(page, 'hearth')).toBeVisible();
    // The road sign now offers to turn the last page back.
    await expect(screen(page, 'hearth')).toHaveAttribute('data-ended', 'true');
  });
});
