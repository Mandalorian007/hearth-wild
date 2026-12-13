import { expect, test } from './fixtures';
import { action, boot, readStory, screen, stub } from './helpers';

test.describe('new story', () => {
  test('new story → prologue → hearth', async ({ page }) => {
    await boot(page);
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
    await expect(stub(page, 'hearth')).toBeVisible();
    await expect(action(page, 'finish-tutorial')).toBeVisible();
    await expect(story).toHaveCount(0);
  });

  test('pages turn from the keyboard, back and forth', async ({ page }) => {
    await boot(page);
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
    await expect(stub(page, 'hearth')).toBeVisible();
  });

  test('the prologue can be skipped', async ({ page }) => {
    await boot(page);
    await action(page, 'new-story').click();
    await action(page, 'skip-story').click();
    await expect(stub(page, 'hearth')).toBeVisible();
  });

  test('the whole story clicks through the stubs to an ending', async ({ page }) => {
    await boot(page);
    await action(page, 'new-story').click();
    await action(page, 'skip-story').click();
    await action(page, 'finish-tutorial').click();
    const regions = [
      'highDraught',
      'greenwake',
      'lowFens',
      'shalefall',
      'cinderSteps',
      'stormfield',
    ];
    for (const region of regions) {
      await action(page, 'open-map').click();
      await action(page, `embark-${region}`).click();
      for (let stage = 1; stage <= 3; stage++) {
        await expect(stub(page, 'expedition').locator('h3')).toContainText(`stage ${stage} of 3`);
        await action(page, 'clear-stage').click();
      }
      await action(page, 'finish-befriend').click();
      await expect(page.locator('.tc-panel.hw-homecoming-panel')).toBeVisible();
      await action(page, 'close-homecoming').click();
      await expect(page.locator('.tc-panel')).toHaveCount(0);
    }
    await action(page, 'open-map').click();
    await action(page, 'embark-ringworks').click();
    for (let stage = 1; stage <= 3; stage++) await action(page, 'clear-stage').click();
    await expect(stub(page, 'ending')).toBeVisible();
    await action(page, 'ending-mend').click();
    await expect(screen(page, 'story')).toHaveAttribute('data-chapter', 'mend');
    await readStory(page);
    await expect(stub(page, 'hearth')).toBeVisible();
    await expect(action(page, 'turn-back')).toBeVisible();
  });
});
