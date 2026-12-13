/**
 * Making a friend, by hand: walk up, hold to offer, let go when it startles, until friends.
 * The keyboard here is the real one; the test reads the keeper's mood the way a player does
 * (the scene publishes it on its root as `data-mood`).
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, PREVIEW_URL, panel, screen, shot, tap } from './helpers';

const meadow = (page: Page) => screen(page, 'befriend');
const mood = (page: Page) => meadow(page).getAttribute('data-mood');
const trust = async (page: Page) => Number(await meadow(page).getAttribute('data-trust'));

test.describe('befriend', () => {
  test('a friend is made with a berry and a patient hand', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4`);
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-keeper', 'twigjack');
    // One prompt at a time: first, walk up.
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await expect(root).toHaveAttribute('data-prompt', 'meadow.walk');
    await page.keyboard.down('KeyD');
    await expect(root).toHaveAttribute('data-near', '');
    await page.keyboard.up('KeyD');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.objective');

    // Hold through the calm, let go on the startle, wait for it to settle.
    let shown = false;
    let startles = 0;
    const end = Date.now() + 150_000;
    while (Date.now() < end) {
      const now = await mood(page);
      if (now === 'friends' || now === null) break;
      if (now === 'calm') {
        await page.keyboard.down('KeyE');
        await page.waitForFunction(
          () =>
            document
              .querySelector('.hw-screen[data-screen="befriend"]')
              ?.getAttribute('data-mood') !== 'calm',
          undefined,
          { timeout: 60_000 },
        );
        if (!shown && (await trust(page)) >= 30) {
          shown = true;
          await page.screenshot({ path: 'docs/design/screens/local/befriend-startle.png' });
        }
      } else {
        startles += 1;
        await page.keyboard.up('KeyE');
        await expect(root).toHaveAttribute('data-prompt', 'befriend.startled');
        await expect(root).not.toHaveAttribute('data-mood', 'startled', { timeout: 20_000 });
        if (startles === 1) await shot(page, 'befriend');
      }
    }
    await page.keyboard.up('KeyE');
    expect(startles).toBeGreaterThan(0);
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(root).toHaveAttribute('data-trust', '100');
    await shot(page, 'befriend-friends');
    // The flow takes everyone home.
    await expect(screen(page, 'hearth')).toBeAttached({ timeout: 15_000 });
    await expect(meadow(page)).toHaveCount(0);
  });

  test('holding through a startle springs the ring, and it can still be won', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4`);
    const root = meadow(page);
    await page.keyboard.down('KeyD');
    await expect(root).toHaveAttribute('data-near', '');
    await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyE');
    await expect(root).toHaveAttribute('data-mood', 'startled', { timeout: 30_000 });
    const before = await trust(page);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.sprung', { timeout: 10_000 });
    expect(await trust(page)).toBeLessThan(before);
    await page.keyboard.up('KeyE');
    // Nothing is lost for good: it settles and the offer stands.
    await expect(root).toHaveAttribute('data-mood', 'calm', { timeout: 20_000 });
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
  });

  test('the berries offered come out of the pack, one for each try', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4`);
    const root = meadow(page);
    await expect(root).toBeVisible();
    const berries = async () => Number(await root.getAttribute('data-berries'));
    const start = await berries();
    expect(start).toBeGreaterThan(0);
    await expect(root.locator('.hwm-pack')).toContainText(String(start));
    await page.keyboard.down('KeyD');
    await expect(root).toHaveAttribute('data-near', '');
    await page.keyboard.up('KeyD');
    // Walking up costs nothing; holding one out takes one.
    expect(await berries()).toBe(start);
    await page.keyboard.down('KeyE');
    await expect.poll(berries).toBe(start - 1);
    await expect(root.locator('.hwm-pack')).toContainText(String(start - 1));
    // It stays one berry for the whole of that try, startle and all.
    await expect(root).toHaveAttribute('data-mood', 'startled', { timeout: 30_000 });
    await page.keyboard.up('KeyE');
    expect(await berries()).toBe(start - 1);
  });

  test('walking home from the meadow asks first', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4`);
    const root = meadow(page);
    await expect(root).toBeVisible();
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('Twigjack');
    await ask.getByRole('button', { name: 'Stay' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(root).toBeVisible();

    await page.waitForTimeout(300);
    await tap(page, 'Escape');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await page
      .locator('.tc-panel[data-confirm="retreat"]')
      .getByRole('button', { name: 'Walk home' })
      .click();
    await expect(screen(page, 'hearth')).toBeAttached();
    await expect(meadow(page)).toHaveCount(0);
  });

  test('the meadow route is a dev tool: a production build ignores it', async ({ page }) => {
    await boot(page, `${PREVIEW_URL}?scene=befriend&region=highDraught&bot=1`);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(meadow(page)).toHaveCount(0);
  });
});
