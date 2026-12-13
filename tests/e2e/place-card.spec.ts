/**
 * One card per place (docs/design/menus.md §5): at home the gold button says "Look" at
 * everything that stands, and looking spends nothing. A building and its keeper open the same
 * card; a site's card has "Help raise it" (one press, and the traveller works until it stands
 * or walks away) and "Take it back up"; a standing building's has "Move it".
 *
 * On the dev server (`?scene=hearth`), a later day with Twigjack home: the scene's dev hook
 * says where things stand, and everything else is real keys.
 */
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, SCREENS_DIR, screen, tap } from './helpers';
import { hearthFact, promptIs, walk } from './play-steps';

const hud = (page: Page): Locator => screen(page, 'hearth');
const prompt = (page: Page): Locator => hud(page).locator('.hw-hearth-prompt');
const card = (page: Page): Locator => page.locator('.tc-panel [data-place]');

interface Hook {
  state(): {
    stock: Record<string, number>;
    buildings: { uid: number; kind: string; built: boolean; x: number; y: number }[];
  };
  changed(): void;
  panels: { host: { startPlacing(kind: string): void } };
  scene: { spots: { kind: string; x: number; y: number }[]; spotN: number };
}

async function laterDay(page: Page): Promise<void> {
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
  await expect(hud(page)).toHaveAttribute('data-lit', '1');
}

/** Where the nearest spot of a kind stands right now. */
const spotAt = (page: Page, kind: string): Promise<[number, number]> =>
  page.evaluate((kind) => {
    const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
    const spot = hook.scene.spots.slice(0, hook.scene.spotN).find((s) => s.kind === kind);
    return spot ? [spot.x, spot.y] : [0, 0];
  }, kind);

const buildings = (page: Page): Promise<{ kind: string; built: boolean }[]> =>
  page.evaluate(() =>
    (window as unknown as { __hwHearth: Hook }).__hwHearth
      .state()
      .buildings.map((b) => ({ kind: b.kind, built: b.built })),
  );

const stock = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(() => ({
    ...(window as unknown as { __hwHearth: Hook }).__hwHearth.state().stock,
  }));

/** Take a nest's plan in hand and set it down in the warm light. */
async function setDownNest(page: Page): Promise<void> {
  await page.evaluate(() => {
    const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
    Object.assign(hook.state().stock, { wood: 40, fibre: 20, stone: 20 });
    hook.changed();
    hook.panels.host.startPlacing('nest');
  });
  await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
  await expect(async () => {
    await walk(page, [-450, 420], promptIs(page, 'place'));
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '', { timeout: 1500 });
  }).toPass({ timeout: 60_000 });
}

/** Walk to a kind of spot and press Look until its card is up (keepers wander: follow them). */
async function lookAt(page: Page, kind: string): Promise<void> {
  await expect(async () => {
    await walk(page, await spotAt(page, kind), promptIs(page, kind), 12);
    await expect(prompt(page)).toContainText(/to look at/);
    await tap(page, 'e');
    await expect(card(page)).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 60_000 });
}

const picture = (page: Page, name: string): Promise<Buffer> =>
  page.screenshot({ path: join(SCREENS_DIR, 'hearth-r8', `${name}.png`) });

test.describe('one card per place', () => {
  test('the store and a keeper: Look opens the place, and looking spends nothing', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await laterDay(page);
    const before = await stock(page);

    await lookAt(page, 'store');
    await expect(panel(page, 'hw-store-panel')).toBeVisible();
    await expect(card(page)).toHaveAttribute('data-place', /^b:\d+$/);
    await expect(card(page).locator('[data-part="level"]')).toBeVisible();
    await picture(page, 'card-store');
    await tap(page, 'Escape');
    await expect(card(page)).toHaveCount(0);

    // A keeper with no nest and no work building: its card is its own, and it offers Plans.
    await lookAt(page, 'keeper');
    await expect(card(page)).toHaveAttribute('data-place', 'k:twigjack');
    await expect(card(page).locator('[data-part="who"]')).toContainText('Twigjack');
    await expect(card(page).locator('[data-part="lends"]')).toBeVisible();
    await expect(page.locator('.tc-panel [data-action="plans"]')).toBeVisible();
    // Looking is the greeting: it turns to you, once per look.
    expect(Number(await hearthFact(page, 'greeted'))).toBe(1);
    await picture(page, 'card-keeper');
    await action(page, 'close').click();
    await expect(card(page)).toHaveCount(0);

    expect(await stock(page)).toEqual(before);
  });

  test('a site: Help raise it is one press, and the nest that stands can be moved', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await laterDay(page);
    await setDownNest(page);

    await lookAt(page, 'site');
    await expect(card(page).locator('[data-part="site"]')).toBeVisible();
    await expect(action(page, 'help')).toBeVisible();
    await expect(action(page, 'take-up')).toBeVisible();
    await picture(page, 'card-site');

    // One press: the card closes and the traveller works with no key held.
    await action(page, 'help').click();
    await expect(card(page)).toHaveCount(0);
    await expect(hud(page)).toHaveAttribute('data-raising', /\d+/);
    await picture(page, 'card-raising');
    await expect
      .poll(async () => (await buildings(page)).some((b) => b.kind === 'nest' && b.built), {
        timeout: 60_000,
      })
      .toBe(true);
    await expect(hud(page)).not.toHaveAttribute('data-raising', /\d+/);

    // The nest stands: the same button looks at it, and it is Twigjack's.
    await lookAt(page, 'building');
    await expect(card(page).locator('[data-part="who"]')).toContainText('Twigjack');
    await expect(action(page, 'move')).toBeVisible();
    await expect(action(page, 'help')).toHaveCount(0);
    await picture(page, 'card-nest');
    await tap(page, 'Escape');
    await expect(card(page)).toHaveCount(0);

    // Its keeper opens the same card.
    await lookAt(page, 'keeper');
    await expect(card(page)).toHaveAttribute('data-place', /^b:\d+$/);
    await expect(action(page, 'move')).toBeVisible();
  });

  test('a site: walking away stops the work, and Take it back up clears the plan', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await laterDay(page);
    await setDownNest(page);
    const paid = await stock(page);

    await lookAt(page, 'site');
    await action(page, 'help').click();
    await expect(hud(page)).toHaveAttribute('data-raising', /\d+/);
    await page.keyboard.down('s');
    await expect(hud(page)).not.toHaveAttribute('data-raising', /\d+/);
    await page.keyboard.up('s');

    await lookAt(page, 'site');
    await action(page, 'take-up').click();
    const sure = page.locator('.tc-panel.hw-confirm');
    await expect(sure).toBeVisible();
    await picture(page, 'card-take-up');
    await sure.locator('button').first().click();
    await expect(sure).toHaveCount(0);
    await expect
      .poll(async () => (await buildings(page)).some((b) => b.kind === 'nest'))
      .toBe(false);
    await expect(card(page)).toHaveCount(0);
    // A nest takes nothing, so nothing comes back; the store is as it was.
    expect(await stock(page)).toEqual(paid);
  });
});
