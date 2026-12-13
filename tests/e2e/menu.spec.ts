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

interface HearthHook {
  state(): {
    stock: Record<string, number>;
    gear: Record<string, number>;
    gearQueue: { gear: string }[];
    loadout: (string | null)[];
    buildings: { kind: string; level: number }[];
    plans: string[];
  };
  changed(): void;
}
type Stock = Record<string, number>;

/** A later day at the hearth (dev build): the first visit done, Twigjack home, this in the store. */
async function laterDay(page: Page, stock: Stock): Promise<void> {
  await boot(page, DEV_URL);
  await page.evaluate(() => {
    const ctx = (
      window as unknown as {
        __hw: {
          save: {
            update(
              fn: (d: {
                progress: { tutorialDone: boolean; freed: string[]; befriended: string[] };
              }) => void,
            ): void;
            flush(): void;
          };
        };
      }
    ).__hw;
    ctx.save.update((d) => {
      d.progress.tutorialDone = true;
      d.progress.freed = ['highDraught'];
      d.progress.befriended = ['twigjack'];
    });
    ctx.save.flush();
  });
  await boot(page, `${DEV_URL}?scene=hearth`);
  await expect(screen(page, 'hearth')).toHaveAttribute('data-lit', '1');
  await page.evaluate((have) => {
    const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
    Object.assign(hook.state().stock, have);
    hook.changed();
  }, stock);
}

const hearthState = (page: Page): Promise<ReturnType<HearthHook['state']>> =>
  page.evaluate(() =>
    JSON.parse(
      JSON.stringify((window as unknown as { __hwHearth: HearthHook }).__hwHearth.state()),
    ),
  );

const tabIds = (page: Page): Promise<(string | null)[]> =>
  menu(page)
    .getByRole('tab')
    .evaluateAll((tabs) => tabs.map((t) => t.getAttribute('data-tab')));
const pageBody = (page: Page, id: string): Locator => menu(page).locator(`[data-page="${id}"]`);
const up = (page: Page, id: string): Locator => menu(page).locator(`.hw-up[data-up="${id}"]`);

/** Open the book on a page, as the scene's guide and its chips do. */
async function ctxPause(page: Page, id: string): Promise<void> {
  await page.evaluate((to) => {
    (window as unknown as { __hw: { panels: { pause(page?: string): void } } }).__hw.panels.pause(
      to,
    );
  }, id);
  await expect(menu(page)).toBeVisible();
}

/** A plan is in hand in the meadow. */
const placing = (page: Page): Promise<boolean> =>
  page.evaluate(
    () =>
      (window as unknown as { __hwHearth: { scene: { placing: unknown } } }).__hwHearth.scene
        .placing != null,
  );

/**
 * The five-second test (docs/design/menus.md §3): the book opens, and without moving a
 * first-time player reads what can be improved now and what to work toward.
 */
async function fiveSeconds(page: Page, name: string): Promise<void> {
  await expect(selected(page)).toHaveText(/Gear/);
  // "What can I improve right now?": the line under the tabs, by name.
  const ready = action(page, 'ready');
  await expect(ready).toHaveText(/^Ready now: Bound staff/);
  await expect(ready).toBeInViewport({ ratio: 1 });
  // The dot on the tab says where, and how many.
  await expect(selected(page)).toHaveAccessibleName('Gear, 1 ready');
  await expect(selected(page).locator('.hw-frame-dot')).toHaveText('1');
  // The row itself, with its button, is on the first screen.
  const start = up(page, 'gear:staff').locator('.hw-up-start');
  await expect(start).toHaveText('Start it');
  await expect(start).toBeInViewport({ ratio: 1 });
  // "What should I work toward?": the first row with no button names one good and one place.
  // (Here the pack waits on the store; a row short of goods says "2 more wood" and where from.)
  const next = menu(page)
    .locator('.hw-up[data-state="short"], .hw-up[data-state="locked"]')
    .first();
  await expect(next.locator('button')).toHaveCount(0);
  await expect(next).toContainText('Not yet');
  await expect(next.locator('.hw-up-line').last()).toHaveText(/^(\d+ more \w+|Needs .+)\. .+/);
  await expectNoFrost(page);
  await expectFits(page);
  await shot(page, `menus-r8/${name}-five-seconds`);
}

/** Everything the player can press in the book is inside the screen. */
async function expectFits(page: Page): Promise<void> {
  const size = page.viewportSize();
  const sheet = await menu(page).boundingBox();
  expect(sheet).not.toBeNull();
  expect(sheet?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect(sheet?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((sheet?.x ?? 0) + (sheet?.width ?? 0)).toBeLessThanOrEqual((size?.width ?? 0) + 0.5);
  expect((sheet?.y ?? 0) + (sheet?.height ?? 0)).toBeLessThanOrEqual((size?.height ?? 0) + 0.5);
  // Nothing in the page is wider than the page: it scrolls one way only.
  const wide = await menu(page)
    .locator('.hw-frame-page')
    .evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(wide).toBeLessThanOrEqual(1);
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

  test('Gear: what you wear cannot be pressed; "Start it" turns its row to being made', async ({
    page,
  }) => {
    // Two places are booted here: home, then the road.
    test.slow();
    await laterDay(page, { wood: 9, fibre: 2 });
    await tap(page, 'Escape');
    // The first page, the first time: Gear.
    await expect(selected(page)).toHaveText(/Gear/);
    const gear = pageBody(page, 'gear');
    const wear = gear.locator('[data-box="wear"]');
    await expect(wear).toContainText('You wear');
    await expect(wear.locator('[data-wear="staff"]')).toContainText('Untempered staff');
    await expect(wear.locator('[data-wear="staff"]')).toContainText('Strike hits for 12');
    await expect(wear.locator('[data-wear="cloak"]')).toContainText('Flame 100');
    await expect(wear.locator('[data-wear="pack"]')).toContainText('Holds 4');
    await expect(wear).toContainText('Flame is how much harm you can take.');
    // Have and can make are two boxes; nothing in the first can be pressed.
    await expect(wear.locator('button, [role="button"], a, input')).toHaveCount(0);
    const make = gear.locator('[data-box="make"]');
    await expect(make).toContainText('Can be made');
    const staff = up(page, 'gear:staff');
    await expect(staff).toHaveAttribute('data-state', 'ready');
    await expect(staff).toContainText('Bound staff');
    await expect(staff).toContainText('Strike hits for 14 (now 12)');
    await expect(staff).toContainText('9 of 6');
    // The focus opens on the first thing that can be done.
    const start = staff.getByRole('button', { name: 'Start it: Bound staff' });
    await expect(start).toBeFocused();
    // A row that cannot be started has no button, and says the one thing in the way.
    const pack = up(page, 'gear:pack');
    await expect(pack.locator('button')).toHaveCount(0);
    await expect(pack).toContainText('Not yet');
    await expectNoFrost(page);
    await expectFits(page);
    await shot(page, 'menus-r8/1280-keys-gear');

    await page.keyboard.press('Enter');
    await expect(staff).toHaveAttribute('data-state', 'making');
    await expect(staff.locator('button')).toHaveCount(0);
    await expect(staff).toContainText('Strike will hit for 14');
    await expect(make.getByRole('button', { name: /Start it/ })).toHaveCount(0);
    await expectFocusInBook(page);
    const s = await hearthState(page);
    expect(s.gearQueue.map((q) => q.gear)).toEqual(['staff']);
    expect(s.stock.wood).toBe(3);
    await shot(page, 'menus-r8/1280-keys-gear-making');

    // On the road the same page is read only: what is being made at home, and no button.
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveCount(0);
    // The hearth keeps what was started (it saves within a second of the book closing).
    type Kept = { __hw: { flow: { hearth(): { gearQueue: unknown[] } }; save: { flush(): void } } };
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as Kept).__hw.flow.hearth().gearQueue.length),
      )
      .toBe(1);
    await page.evaluate(() => (window as unknown as Kept).__hw.save.flush());
    await boot(page, `${DEV_URL}?scene=expedition`);
    await expect(screen(page, 'expedition')).toBeVisible();
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveAttribute('data-place', 'road');
    await expect(selected(page)).toHaveText(/Gear/);
    const away = pageBody(page, 'gear');
    await expect(away.locator('[data-box="wear"]')).toContainText('Untempered staff');
    await expect(away.locator('[data-box="making"]')).toContainText('Being made at home');
    await expect(away.locator('[data-box="making"]')).toContainText('Bound staff');
    await expect(away.locator('[data-box="making"]')).toContainText('when you come home');
    await expect(away.locator('button')).toHaveCount(0);
    await expect(menu(page).getByRole('tab')).toHaveCount(3);
    await expect(action(page, 'walk-home')).toHaveText('Walk home to the hearth');
    await expectNoFrost(page);
    await shot(page, 'menus-r8/1280-keys-road-gear');
  });

  test('the opening has three pages; a later day has all six, and Tab walks them', async ({
    page,
  }) => {
    await boot(page);
    await startStory(page);
    await tap(page, 'Escape');
    // A page appears only once it works: no keeper, no plans, a cold hearth.
    expect(await tabIds(page)).toEqual(['gear', 'howto', 'settings']);
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveCount(0);

    await laterDay(page, { wood: 40, stone: 40 });
    await tap(page, 'Escape');
    expect(await tabIds(page)).toEqual(['gear', 'hearth', 'keepers', 'plans', 'howto', 'settings']);
    // Tab goes right through every page and round again; the focus is never lost.
    for (const name of ['Hearth', 'Keepers', 'Plans', 'How to play', 'Settings', 'Gear']) {
      await page.keyboard.press('Tab');
      await expect(selected(page)).toHaveText(new RegExp(name));
      await expectFocusInBook(page);
      await expectNoFrost(page);
      await expectFits(page);
    }
    for (const name of ['Settings', 'How to play', 'Plans']) {
      await page.keyboard.press('Shift+Tab');
      await expect(selected(page)).toHaveText(new RegExp(name));
      await expectFocusInBook(page);
    }
    // The key that opened the old ledger does nothing now. (B still opens the old plans until
    // the hearth scene lets go of its own binding: lane B's.)
    await tap(page, 'Escape');
    await expect(menu(page)).toHaveCount(0);
    for (const key of ['Tab']) {
      await tap(page, key);
      await page.waitForTimeout(150);
      await expect(page.locator('.hw-panel')).toHaveCount(0);
    }
  });

  test('Hearth: the level, one button a blessing, and rest until morning', async ({ page }) => {
    await laterDay(page, {});
    await ctxPause(page, 'hearth');
    await expect(selected(page)).toHaveText(/Hearth/);
    const hearth = pageBody(page, 'hearth');
    await expect(hearth.locator('[data-role="level"]')).toHaveText('Hearth level 1');
    // The next level is a row like any other, and it is never bought.
    await expect(up(page, 'hearth')).toContainText('Warmth');
    await expect(up(page, 'hearth').locator('button')).toHaveCount(0);
    await expect(hearth.locator('[data-box="carried"]')).toContainText(
      'You carry no blessing yet.',
    );
    const waiting = hearth.locator('[data-box="waiting"]');
    await expect(waiting.locator('.hw-bl')).toHaveCount(1);
    await expect(waiting.locator('[data-role="room"]')).toContainText('You can carry 1.');
    await expect(waiting.locator('[data-role="room"]')).toContainText('A second at hearth level');
    await expectNoFrost(page);
    await expectFits(page);
    await shot(page, 'menus-r8/1280-keys-hearth');

    const carry = waiting.getByRole('button', { name: /^Carry / });
    await carry.focus();
    await page.keyboard.press('Enter');
    // It moved up to what you carry, and the focus went with it.
    const carried = hearth.locator('[data-box="carried"] .hw-bl');
    await expect(carried).toHaveCount(1);
    await expect(waiting.locator('.hw-bl')).toHaveCount(0);
    await expect(carried.getByRole('button', { name: /^Set down / })).toBeFocused();
    expect((await hearthState(page)).loadout[0]).not.toBeNull();
    await shot(page, 'menus-r8/1280-keys-hearth-carried');
    await page.keyboard.press('Enter');
    await expect(waiting.getByRole('button', { name: /^Carry / })).toBeFocused();
    expect((await hearthState(page)).loadout[0]).toBeNull();
    await waiting.getByRole('button', { name: /^Carry / }).click();
    await expect(carried).toHaveCount(1);

    // Rest is in the foot: it closes the book and the morning is read.
    await action(page, 'rest').click();
    await expect(menu(page)).toHaveCount(0);
    await expect(panel(page, 'hw-morning-panel')).toBeVisible();
    // What was carried was kept through the book closing.
    expect((await hearthState(page)).loadout[0]).not.toBeNull();
  });

  test('Keepers: a row a keeper, and the row opens its place', async ({ page }) => {
    await laterDay(page, {});
    await ctxPause(page, 'keepers');
    await expect(selected(page)).toHaveText(/Keepers/);
    const keepers = pageBody(page, 'keepers');
    const row = keepers.locator('[data-keeper="twigjack"]');
    await expect(row).toContainText('Twigjack');
    await expect(row).toBeFocused();
    await expect(keepers.locator('[data-role="note"]')).toHaveText(
      "Each row opens that keeper's place.",
    );
    await expectNoFrost(page);
    await expectFits(page);
    await shot(page, 'menus-r8/1280-keys-keepers');
    await page.keyboard.press('Enter');
    await expect(page.locator('.tc-panel [data-place]')).toBeVisible();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel [data-place]')).toHaveCount(0);
    // Back on the page, on the row that was opened.
    await expect(menu(page)).toBeVisible();
    await expect(selected(page)).toHaveText(/Keepers/);
    await expectFocusInBook(page);
  });

  test('Plans: "Set it down" closes the book with the plan in hand; Esc puts it away', async ({
    page,
  }) => {
    await laterDay(page, { wood: 40, stone: 40 });
    await ctxPause(page, 'plans');
    await expect(selected(page)).toHaveText(/Plans/);
    const plans = pageBody(page, 'plans');
    const build = plans.locator('[data-box="build"]');
    await expect(build).toContainText('Can be built');
    await expect(up(page, 'plan:nest')).toHaveAttribute('data-state', 'ready');
    await expect(up(page, 'plan:sawmill')).toContainText('40 of 12');
    const better = plans.locator('[data-box="better"]');
    await expect(better).toContainText('Can be made better');
    // A row that cannot be started says the one thing in the way, and has no button.
    await expect(better.locator('.hw-up').first()).toContainText('Not yet');
    await expect(better.locator('button')).toHaveCount(0);
    const set = up(page, 'plan:nest').getByRole('button', { name: /^Set it down: / });
    await expect(set).toBeFocused();
    await expectNoFrost(page);
    await expectFits(page);
    await shot(page, 'menus-r8/1280-keys-plans');

    await page.keyboard.press('Enter');
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => placing(page)).toBe(true);
    await shot(page, 'menus-r8/1280-keys-plans-placing');
    // Esc is the way out of placing: the plan is put away and the book stays shut.
    await tap(page, 'Escape');
    await expect.poll(() => placing(page)).toBe(false);
    await expect(menu(page)).toHaveCount(0);
    expect((await hearthState(page)).buildings.some((b) => b.kind === 'nest')).toBe(false);
    // The next Esc opens the book, on Plans again.
    await tap(page, 'Escape');
    await expect(menu(page)).toBeVisible();
    await expect(selected(page)).toHaveText(/Plans/);
  });

  test('the five-second test: "Ready now" names it, the dots say where, the line goes there', async ({
    page,
  }) => {
    await laterDay(page, { wood: 9, fibre: 2 });
    // The Menu button wears a gold dot: something in the book is ready.
    await expect(menuButton(page).locator('.hw-menu-dot')).toBeVisible();
    await tap(page, 'Escape');
    await fiveSeconds(page, '1280-keys');

    // The line is on every page, in the same place, and goes to the row it names.
    await tab(page, 'How to play').click();
    await expect(action(page, 'ready')).toHaveText(/^Ready now: Bound staff/);
    await action(page, 'ready').click();
    await expect(selected(page)).toHaveText(/Gear/);
    const start = up(page, 'gear:staff').locator('.hw-up-start');
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(up(page, 'gear:staff')).toHaveAttribute('data-state', 'making');
    // The line and the dots move on at once: the nest is what is ready now, on Plans.
    await expect(action(page, 'ready')).toHaveText('Ready now: Nest for Twigjack\u203a');
    await expect(selected(page)).toHaveAccessibleName('Gear');
    await expect(selected(page).locator('.hw-frame-dot')).toHaveCount(0);
    await expect(menu(page).locator('[role="tab"][data-tab="plans"]')).toHaveAccessibleName(
      'Plans, 1 ready',
    );
    await expectFocusInBook(page);
    await action(page, 'ready').click();
    await expect(selected(page)).toHaveText(/Plans/);
    await expect(up(page, 'plan:nest').locator('.hw-up-start')).toBeFocused();
  });

  test('with nothing ready the line names the nearest thing and the one good it wants', async ({
    page,
  }) => {
    await laterDay(page, { wood: 3 });
    await page.evaluate(() => {
      const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
      hook.state().plans.length = 0;
      hook.changed();
    });
    await page.waitForTimeout(700);
    await expect(menuButton(page).locator('.hw-menu-dot')).toBeHidden();
    await tap(page, 'Escape');
    await expect(action(page, 'ready')).toHaveText('Nearest: Bound staff, 3 more wood\u203a');
    await expect(menu(page).locator('.hw-frame-dot')).toHaveCount(0);
    const short = up(page, 'gear:staff');
    await expect(short).toHaveAttribute('data-state', 'short');
    await expect(short).toContainText('Not yet');
    await expect(short.locator('.hw-up-line').last()).toHaveText(/^3 more wood\. .+/);
    await tab(page, 'Settings').click();
    await action(page, 'ready').click();
    await expect(selected(page)).toHaveText(/Gear/);
    await expectFocusInBook(page);
    await expectNoFrost(page);
    await shot(page, 'menus-r8/1280-keys-nearest');
  });

  test('the opening: nothing is ready, so no dot; the line says what to gather first', async ({
    page,
  }) => {
    await boot(page);
    await startStory(page);
    await expect(menuButton(page).locator('.hw-menu-dot')).toBeHidden();
    await tap(page, 'Escape');
    await expect(menu(page)).toBeVisible();
    // The same row the Gear page shows below it: the line never names what the page does not.
    await expect(action(page, 'ready')).toHaveText('Nearest: Bound staff, 6 more wood\u203a');
    await expect(up(page, 'gear:staff')).toHaveAttribute('data-state', 'short');
    await expect(menu(page).locator('.hw-frame-dot')).toHaveCount(0);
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
    await expect(menu(page).locator('.hw-frame-strip :focus, .hw-frame-page :focus')).toHaveCount(
      1,
    );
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
    // Select opened the old ledger: it does nothing now.
    for (const old of [8]) {
      await press(page, old);
      await expect(page.locator('.hw-panel')).toHaveCount(0);
    }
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

  test('the five-second test on a phone: all of it on the first screen', async ({ page }) => {
    await laterDay(page, { wood: 9, fibre: 2 });
    await expect(menuButton(page).locator('.hw-menu-dot')).toBeVisible();
    await menuButton(page).tap();
    await fiveSeconds(page, '667-touch');
    const line = await action(page, 'ready').boundingBox();
    expect(line?.height ?? 0).toBeGreaterThanOrEqual(44);
    // Every page of the home book, read on the phone.
    for (const id of ['hearth', 'keepers', 'plans']) {
      await menu(page).locator(`[role="tab"][data-tab="${id}"]`).tap();
      await expect(pageBody(page, id)).toBeVisible();
      await expectNoFrost(page);
      await expectFits(page);
      await shot(page, `menus-r8/667-touch-${id}`);
    }
    await menu(page).locator('[role="tab"][data-tab="gear"]').tap();
    await shot(page, 'menus-r8/667-touch-gear');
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
