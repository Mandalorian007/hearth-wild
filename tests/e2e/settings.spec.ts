import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, startStory } from './helpers';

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
    // Tab walks every control in the panel and never leaves it.
    const seen = new Set<string>();
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab');
      const f = await focused();
      expect(f?.inPanel).toBe(true);
      expect(f?.marked).toBe(true);
      if (f) seen.add(f.text || f.action);
    }
    expect(seen.has('Close')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(settings).toHaveCount(0);
    await expect(action(page, 'settings')).toBeFocused();
  });
});
