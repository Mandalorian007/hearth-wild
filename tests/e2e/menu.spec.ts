/**
 * The menu: one book, opened one way in every place (docs/design/menus.md, section 2).
 *
 * Esc, the pad's Start and the Menu button at the top right all open it; it closes the top
 * thing. Its pages turn with Tab and Shift+Tab, LB and RB, or a tap on a tab, and the focus is
 * never lost on the way. On the road it opens on its Close button and carries the walk home; on
 * the title it is two pages with no story to close; the map has no menu at all.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, screen, shot, startStory, tap } from './helpers';

const LB = 4;
const RB = 5;
const B = 1;
const START = 9;

interface PadWindow {
  __pad: { button(i: number, on: boolean): void };
}

/** A stand-in pad with the standard mapping; the page sees it once a button has been touched. */
async function plugPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const button = (on: boolean) => ({ pressed: on, touched: on, value: on ? 1 : 0 });
    const pad = {
      id: 'Stand-in pad (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => button(false)),
    };
    let seen = false;
    (window as unknown as PadWindow).__pad = {
      button(i, on) {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
        seen = true;
      },
    };
    navigator.getGamepads = () =>
      seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
  });
}

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function press(page: Page, i: number): Promise<void> {
  await page.evaluate((b) => (window as unknown as PadWindow).__pad.button(b, true), i);
  await frames(page);
  await page.evaluate((b) => (window as unknown as PadWindow).__pad.button(b, false), i);
  await frames(page);
}

const menu = (page: Page): Locator => panel(page, 'hw-menu-panel');
const tab = (page: Page, name: string): Locator => menu(page).getByRole('tab', { name });
const selected = (page: Page): Locator => menu(page).locator('[role="tab"][aria-selected="true"]');
const menuButton = (page: Page): Locator => page.locator('[data-hud="menu"]:visible');

/** The focus is on something the player can see, inside the book. */
async function expectFocusInBook(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        const book = document.querySelector('.tc-panel.hw-menu-panel');
        if (!a || !book?.contains(a)) return 'outside';
        const r = a.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? 'inside' : 'hidden';
      }),
    )
    .toBe('inside');
}

/** Nothing in the book is frost: cold light is harm, and a menu harms no one. */
async function expectNoFrost(page: Page): Promise<void> {
  const cold = await page.evaluate(() => {
    const book = document.querySelector('.tc-panel.hw-menu-panel');
    if (!book) return ['no book'];
    const frost = 'rgb(191, 238, 230)';
    const out: string[] = [];
    for (const el of [book, ...book.querySelectorAll('*')]) {
      const s = getComputedStyle(el);
      for (const p of ['color', 'backgroundColor', 'borderTopColor', 'outlineColor'] as const) {
        if (s[p] === frost) out.push(`${el.className}: ${p}`);
      }
    }
    return out;
  });
  expect(cold).toEqual([]);
}

test.describe('the menu, by keys at 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('Esc opens it and closes it; Tab and Shift+Tab turn its pages', async ({ page }) => {
    await boot(page);
    await startStory(page);
    // One Menu button, at the top right, named with its key.
    const button = menuButton(page);
    await expect(button).toHaveCount(1);
    await expect(button).toContainText('Menu');
    await expect(button).toContainText('Esc');
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThan(1280 - 40);
    expect(box?.y ?? 99).toBeLessThan(40);
    await shot(page, 'menus-r8/1280-keys-hearth-button');

    await tap(page, 'Escape');
    await expect(menu(page)).toBeVisible();
    await expect(menuButton(page)).toHaveCount(0);
    await expect(menu(page)).toHaveAttribute('data-place', 'home');
    await expectFocusInBook(page);
    await expect(menu(page).locator('.hw-frame-hints')).toContainText('next page');
    await expect(menu(page).locator('.hw-frame-hints')).toContainText('close');

    // The two pages every book has, in their fixed order, last.
    const names = await menu(page).getByRole('tab').allTextContents();
    expect(names.slice(-2).map((n) => n.trim())).toEqual(['How to play', 'Settings']);

    await tab(page, 'How to play').click();
    await expect(selected(page)).toHaveText(/How to play/);
    await expect(menu(page)).toContainText('The one rule');
    await expectNoFrost(page);
    await shot(page, 'menus-r8/1280-keys-howto');

    await page.keyboard.press('Tab');
    await expect(selected(page)).toHaveText(/Settings/);
    await expectFocusInBook(page);
    await expect(menu(page).locator('[data-group="sound"]')).toBeVisible();
    await expect(menu(page).locator('[data-group="story"]')).toBeVisible();
    await expectNoFrost(page);
    await shot(page, 'menus-r8/1280-keys-settings');
    await page.keyboard.press('Shift+Tab');
    await expect(selected(page)).toHaveText(/How to play/);
    await expectFocusInBook(page);

    // Esc closes the book, and the game is there again.
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(menuButton(page)).toHaveCount(1);

    // It opens again where it was last read, in this sitting.
    await menuButton(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(selected(page)).toHaveText(/How to play/);
    // Close, at the top right, is the same way out.
    await action(page, 'close').click();
    await expect(menu(page)).toHaveCount(0);
  });

  test('Settings ends with the story: close the book, behind its question', async ({ page }) => {
    await boot(page);
    await startStory(page);
    await tap(page, 'Escape');
    await tab(page, 'Settings').click();
    const story = menu(page).locator('[data-group="story"]');
    await expect(story.getByRole('button')).toHaveText(['Close the book', 'Reset story']);
    // Sound, Comfort, then the story: the order the page is read in.
    const groups = await menu(page)
      .locator('[data-group]')
      .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.group));
    expect(groups).toEqual(['sound', 'comfort', 'story']);

    await action(page, 'close-book').click();
    const ask = page.locator('.tc-panel[data-confirm="close-book"]');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('Your story is kept as it is now.');
    // No goes back to the page it was asked on.
    await ask.getByRole('button', { name: 'Keep reading' }).click();
    await expect(ask).toHaveCount(0);
    await expect(selected(page)).toHaveText(/Settings/);
    await expectFocusInBook(page);

    await action(page, 'close-book').click();
    await ask.getByRole('button', { name: 'Close the book' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(action(page, 'continue')).toBeVisible();
  });

  test('the title has the same book with two pages and no story to close', async ({ page }) => {
    await boot(page);
    await expect(menuButton(page)).toHaveCount(0);
    await action(page, 'how-to-play').click();
    await expect(menu(page)).toBeVisible();
    await expect(menu(page)).toHaveAttribute('data-place', 'title');
    await expect(menu(page).getByRole('tab')).toHaveText([/How to play/, /Settings/]);
    await expect(selected(page)).toHaveText(/How to play/);
    await page.keyboard.press('Tab');
    await expect(selected(page)).toHaveText(/Settings/);
    await expect(menu(page).locator('[data-group="story"]')).toHaveCount(0);
    await expect(action(page, 'close-book')).toHaveCount(0);
    await expectFocusInBook(page);
    await shot(page, 'menus-r8/1280-keys-title-settings');
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'title')).toBeVisible();

    await action(page, 'settings').click();
    await expect(selected(page)).toHaveText(/Settings/);
    await action(page, 'close').click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
  });

  test('on the road it opens on Close and carries the walk home', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await expect(screen(page, 'expedition')).toBeVisible();
    await expect(menuButton(page)).toHaveCount(1);
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveAttribute('data-place', 'road');
    // Nothing is one press away from leaving: the focus starts on Close.
    await expect(menu(page).locator('.hw-frame-close')).toBeFocused();
    const walk = action(page, 'walk-home');
    await expect(walk).toHaveText('Walk home to the hearth');
    await shot(page, 'menus-r8/1280-keys-road');
    await page.keyboard.press('Tab');
    await expect(walk).toHaveCount(1);
    await expectFocusInBook(page);

    await walk.click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask.getByRole('button', { name: 'Stay' })).toBeFocused();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(screen(page, 'expedition')).toBeVisible();
  });

  test('the map has no menu: Esc walks back to the hearth', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(screen(page, 'hearth')).toBeVisible();
    await openMap(page);
    await expect(menuButton(page)).toHaveCount(0);
    await tap(page, 'Escape');
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(screen(page, 'map')).toHaveCount(0);
    // And the press that left the map does not open the book at home.
    await page.waitForTimeout(250);
    await expect(page.locator('.tc-panel')).toHaveCount(0);
  });
});

test.describe('the menu, by pad', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('Start opens and closes it; LB and RB turn its pages; B closes', async ({ page }) => {
    await plugPad(page);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(screen(page, 'hearth')).toBeVisible();
    await press(page, START);
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-device', 'gamepad');
    await expectFocusInBook(page);
    await tab(page, 'How to play').click();
    // A click is the mouse; the pad takes the page back with its next press.
    await press(page, RB);
    await expect(selected(page)).toHaveText(/Settings/);
    await expectFocusInBook(page);
    await press(page, LB);
    await expect(selected(page)).toHaveText(/How to play/);
    await expectFocusInBook(page);
    await expect(menu(page).locator('.hw-frame-hints')).toContainText('page');
    await shot(page, 'menus-r8/1280-pad-howto');

    // Down from a tab goes into the page, not along the top row to Close; up comes back to
    // the tab; left and right on a tab turn the page.
    await press(page, RB);
    await expect(selected(page)).toBeFocused();
    await press(page, 13);
    await expect(menu(page).locator('.hw-frame-page :focus')).toHaveCount(1);
    await press(page, 12);
    await expect(selected(page)).toBeFocused();
    await expect(selected(page)).toHaveText(/Settings/);
    await press(page, 14);
    await expect(selected(page)).toHaveText(/How to play/);
    await expect(selected(page)).toBeFocused();
    await press(page, 15);
    await expect(selected(page)).toHaveText(/Settings/);

    await press(page, START);
    await expect(menu(page)).toHaveCount(0);
    await press(page, START);
    await expect(menu(page)).toBeVisible();
    await press(page, B);
    await expect(menu(page)).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();
  });
});

test.describe('the menu, by touch at 667×375', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('the Menu button opens it; tabs and Close are thumb sized', async ({ page }) => {
    await boot(page);
    await action(page, 'new-story').tap();
    for (let i = 0; i < 12 && (await screen(page, 'story').count()) > 0; i++) {
      await action(page, 'turn-page').tap();
      await page.waitForTimeout(120);
    }
    await expect(screen(page, 'hearth')).toBeVisible();

    const button = menuButton(page);
    await expect(button).toHaveCount(1);
    await expect(button).toHaveAttribute('data-touch', 'pause');
    await expect(button).toHaveAccessibleName('Menu');
    await expect(button).toContainText('Menu');
    const at = await button.boundingBox();
    expect(at?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(at?.height ?? 0).toBeGreaterThanOrEqual(44);
    await shot(page, 'menus-r8/667-touch-hearth-button');

    await button.tap();
    await expect(menu(page)).toBeVisible();
    await expect(menuButton(page)).toHaveCount(0);
    // The sheet fills the phone.
    const sheet = await menu(page).boundingBox();
    expect(sheet?.width ?? 0).toBeGreaterThan(667 - 40);
    expect(sheet?.height ?? 0).toBeGreaterThan(375 - 40);

    for (const name of ['How to play', 'Settings'] as const) {
      await tab(page, name).tap();
      await expect(selected(page)).toHaveText(new RegExp(name));
      const t = await tab(page, name).boundingBox();
      expect(t?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(t?.width ?? 0).toBeGreaterThanOrEqual(44);
      await expectNoFrost(page);
      await shot(page, `menus-r8/667-touch-${name === 'Settings' ? 'settings' : 'howto'}`);
    }
    // Touch has its own rows in Settings, first.
    await expect(menu(page).locator('.hw-touch-settings')).toBeVisible();
    // The page scrolls under a thumb to its last group.
    await action(page, 'close-book').scrollIntoViewIfNeeded();
    await expect(action(page, 'close-book')).toBeVisible();
    await shot(page, 'menus-r8/667-touch-settings-story');

    const close = menu(page).locator('.hw-frame-close');
    const c = await close.boundingBox();
    expect(c?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(c?.height ?? 0).toBeGreaterThanOrEqual(44);
    await close.tap();
    await expect(menu(page)).toHaveCount(0);
    await expect(menuButton(page)).toHaveCount(1);
  });

  test('on the road the same button opens the same book', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition`);
    await expect(screen(page, 'expedition')).toBeVisible();
    await page.touchscreen.tap(300, 120);
    await menuButton(page).tap();
    await expect(menu(page)).toHaveAttribute('data-place', 'road');
    await expect(action(page, 'walk-home')).toBeVisible();
    await shot(page, 'menus-r8/667-touch-road');
    await menu(page).locator('.hw-frame-close').tap();
    await expect(menu(page)).toHaveCount(0);
  });
});
