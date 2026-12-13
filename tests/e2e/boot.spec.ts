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
    const scripts: string[] = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname);
    });
    // Every dev route: a dev scene, a real scene with its dev extras, the no-WebGPU switch.
    const routes = [
      '?scene=ui&nogpu',
      '?scene=gallery',
      '?scene=audio',
      '?scene=expedition&dest=highDraught&stage=2&bot=1&seed=7',
      '?scene=befriend&region=highDraught&bot=1',
      '?scene=hearth&woke',
      '?dev',
    ];
    for (const route of routes) {
      await boot(page, `${PREVIEW_URL}${route}`);
      await expect(screen(page, 'title'), route).toBeVisible();
      await expect(page.locator('.hw-screen'), route).toHaveCount(1);
      await expect(page.locator('.engine-msg'), route).toHaveCount(0);
      // The only game global is the layout probe the e2e guard reads.
      const handles = await page.evaluate(() =>
        Object.keys(window).filter((k) => k.startsWith('__hw')),
      );
      expect(handles, route).toEqual(['__hwOverflows']);
    }
    // No dev scene was fetched: the build has no such chunk (scripts/check-dist.mjs).
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((s) => /gallery|audio-scene|ui-kit/i.test(s))).toEqual([]);
  });

  test('every build says which version it is', async ({ page }) => {
    // `__APP_VERSION__` (vite.config.ts): package.json version, then the short commit.
    const version = /^\d+\.\d+\.\d+\+(?:[0-9a-f]{7}|dev)$/;
    await boot(page);
    const built = await page.locator('#app').getAttribute('data-version');
    expect(built).toMatch(version);
    await boot(page, DEV_URL);
    const dev = (await page.locator('#app').getAttribute('data-version')) ?? '';
    expect(dev).toMatch(version);
    // The same release. The commit may differ: dist/ is reused across commits that do not
    // change the game (playwright.config.ts refuses a dist/ whose game has changed).
    expect(dev.split('+')[0]).toBe(built?.split('+')[0]);
  });

  test('the dev server exposes the ctx and jumps to scenes', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=2`);
    await expect(screen(page, 'expedition')).toHaveAttribute('data-stage', '2');
    expect(await page.evaluate(() => '__hw' in window)).toBe(true);
  });

  test('without WebGPU the player gets a message, not a blank page', async ({ page }) => {
    await page.goto(`${DEV_URL}?nogpu`);
    await expect(page.locator('.engine-msg')).toBeVisible();
    await expect(page.locator('.hw-screen')).toHaveCount(0);
  });
});
