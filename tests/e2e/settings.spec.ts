import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, SCREENS_DIR, shot, startStory } from './helpers';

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
    await settings.locator('[data-effects="light"]').click();
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-effects', 'light');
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
    // Effects: light is kept, and the road is told again at boot.
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-effects', 'light');
    await expect(settings.locator('[data-effects="light"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(settings.locator('[data-effects="full"]')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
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
    await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'Settings' }).click();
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
    await expect(how.locator('.hw-controls tbody tr')).toHaveCount(10);
    await expect(how.locator('.hw-controls')).toContainText('Lantern strike');
    await page.keyboard.press('Escape');
    await expect(how).toHaveCount(0);
  });

  test('how to play keeps the rule, the controls and Close on one page at the largest text', async ({
    page,
  }) => {
    await boot(page, DEV_URL);
    await page.evaluate(() => {
      (window as unknown as { __hw: { settings: { set(p: object): void } } }).__hw.settings.set({
        textScale: 1.5,
      });
    });
    await action(page, 'how-to-play').click();
    const how = panel(page, 'hw-how-panel');
    await expect(how.locator('.hw-rule')).toBeVisible();
    await expect(how.locator('.hw-controls tbody tr')).toHaveCount(10);
    await expect(how.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
    const scrolls = await how.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(scrolls).toBeLessThanOrEqual(1);
  });

  test('each volume shows its level and goes all the way to silent', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'settings').click();
    const settings = panel(page, 'hw-settings-panel');
    const volume = (bus: string) =>
      page.evaluate(
        (b) =>
          (
            window as unknown as {
              __hw: { audio: { settings: Record<string, { volume: number }> } };
            }
          ).__hw.audio.settings[b]?.volume,
        bus,
      );
    for (const [label, bus] of [
      [/^Everything/, 'master'],
      [/^Music/, 'music'],
      [/^Sounds/, 'sfx'],
      [/^Page and menu sounds/, 'ui'],
    ] as const) {
      const row = settings.locator('label').filter({ hasText: label });
      await settings.getByLabel(label).fill('0');
      expect(await volume(bus)).toBe(0);
      await expect(row.locator('output')).toHaveText('0%');
      await settings.getByLabel(label).fill('0.5');
      expect(await volume(bus)).toBe(0.5);
      await expect(row.locator('output')).toHaveText('50%');
    }
  });

  test('the keyboard alone opens settings, changes one and closes it, with focus in sight', async ({
    page,
  }) => {
    await boot(page);
    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        return {
          action: el.dataset.action ?? '',
          text: (el.textContent ?? '').trim(),
          inPanel: !!el.closest('.tc-panel'),
          marked: cs.outlineStyle !== 'none' || cs.boxShadow !== 'none',
        };
      });
    await page.keyboard.press('ArrowUp');
    await expect(action(page, 'settings')).toBeFocused();
    expect((await focused())?.marked).toBe(true);
    await page.keyboard.press('Enter');
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();
    // The arrows walk every control on the page and never leave the book. (Tab turns the
    // page: the book's pages are its tabs.)
    const seen = new Set<string>();
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('ArrowDown');
      const f = await focused();
      expect(f?.inPanel).toBe(true);
      expect(f?.marked).toBe(true);
      if (f) seen.add(f.text || f.action);
    }
    // Past the last control the walk comes round to the page's own tab.
    expect([...seen].some((t) => t.includes('Settings'))).toBe(true);
    expect(seen.has('Light (faster)')).toBe(true);
    await page.keyboard.press('Tab');
    await expect(panel(page, 'hw-how-panel')).toBeVisible();
    expect((await focused())?.inPanel).toBe(true);
    await page.keyboard.press('Shift+Tab');
    await expect(settings).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settings).toHaveCount(0);
    await expect(action(page, 'settings')).toBeFocused();
  });

  test('a keyboard and mouse player has no touch rows to tab through', async ({ page }) => {
    await boot(page);
    await action(page, 'settings').click();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();
    await expect(settings.locator('[data-touch-settings]')).toHaveCount(0);
    await expect(settings.getByText('Touch', { exact: true })).toHaveCount(0);
  });
});

test.describe('settings on a phone', () => {
  test.beforeAll(() => {
    mkdirSync(join(SCREENS_DIR, 'shell-polish'), { recursive: true });
  });
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  for (const scale of [100, 150] as const) {
    test(`at ${scale}% text the page fits the glass, scrolls, and Close is in reach`, async ({
      page,
    }) => {
      await boot(page);
      await action(page, 'settings').tap();
      const settings = panel(page, 'hw-settings-panel');
      await expect(settings).toBeVisible();
      if (scale !== 100) {
        const b = settings.locator(`[data-scale="${scale}"]`);
        await b.scrollIntoViewIfNeeded();
        await b.tap();
        await expect(b).toHaveAttribute('aria-pressed', 'true');
      }
      // Once it has opened (it rises into place), the panel is inside the glass, and nothing
      // in it is wider than it.
      await expect
        .poll(() => settings.evaluate((el) => el.getBoundingClientRect().bottom))
        .toBeLessThanOrEqual(390);
      const fit = await settings.evaluate((el) => {
        const r = el.getBoundingClientRect();
        // The page is the one part of the book that scrolls.
        const scroller = el.querySelector<HTMLElement>('.hw-panel-body') ?? el;
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          sideways: Math.max(
            el.scrollWidth - el.clientWidth,
            scroller.scrollWidth - scroller.clientWidth,
          ),
          down: scroller.scrollHeight - scroller.clientHeight,
        };
      });
      expect(fit.left).toBeGreaterThanOrEqual(0);
      expect(fit.top).toBeGreaterThanOrEqual(0);
      expect(fit.right).toBeLessThanOrEqual(844);
      expect(fit.bottom).toBeLessThanOrEqual(390);
      expect(fit.sideways).toBeLessThanOrEqual(1);
      // Played by touch, Touch comes first, then Sound and Comfort, then the row that ends the
      // page; each can be brought into view.
      const heads = await settings.locator('h3').allTextContents();
      expect(heads).toEqual(['Touch', 'Sound', 'Comfort']);
      // On the title there is no story to close or reset: that group is in the book in play.
      await expect(settings.locator('[data-group="story"]')).toHaveCount(0);
      const rows = settings.locator('[data-touch-settings]');
      await rows.scrollIntoViewIfNeeded();
      await expect(rows.locator('h3')).toBeInViewport();
      for (const el of await rows.locator('button, input').all()) {
        await el.scrollIntoViewIfNeeded();
        await expect(el).toBeInViewport({ ratio: 1 });
      }
      await shot(page, `shell-polish/844-settings-touch-${scale}`);
      // Close never leaves: at the top of the page, in the middle and at its foot.
      const close = settings.getByRole('button', { name: 'Close' });
      expect(fit.down).toBeGreaterThan(0);
      for (const part of [0, 0.5, 1]) {
        await settings.evaluate((el, f) => {
          const scroller = el.querySelector<HTMLElement>('.hw-panel-body') ?? el;
          scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) * f;
        }, part);
        await expect(close).toBeInViewport({ ratio: 1 });
      }
      await shot(page, `shell-polish/844-settings-close-${scale}`);
      await close.tap();
      await expect(settings).toHaveCount(0);
    });
  }
});

test.describe('settings on a laptop with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 1280, height: 720 } });

  test('the touch rows make the page taller than the screen, and Close stays', async ({ page }) => {
    await boot(page);
    await action(page, 'settings').tap();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();
    await expect(settings.locator('[data-touch-settings]')).toHaveCount(1);
    const close = settings.getByRole('button', { name: 'Close' });
    await expect(close).toBeInViewport({ ratio: 1 });
    await settings.getByLabel('Buzz on press').scrollIntoViewIfNeeded();
    await expect(settings.getByLabel('Buzz on press')).toBeInViewport({ ratio: 1 });
    await expect(close).toBeInViewport({ ratio: 1 });
  });
});
