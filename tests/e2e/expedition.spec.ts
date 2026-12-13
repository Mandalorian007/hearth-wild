/**
 * The expedition, played: a glade cleared, a fall, a walk home, a Warden and the Ringworks.
 *
 * The long fights are played by the rules bot (`?bot=1`, dev only), which holds the same
 * controls a player does; the fall, the walk home and the first steps use the real keyboard.
 */
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { GATHER } from '../../games/hearthwild/content/gather';
import { expect, test } from './fixtures';
import { boot, DEV_URL, PREVIEW_URL, panel, SCREENS_DIR, screen, shot, tap } from './helpers';

const expedition = (page: Page) => screen(page, 'expedition');
const url = (query: string) => `${DEV_URL}?scene=expedition&${query}`;

/** A number the scene publishes on its root (`data-flame`, `data-tx`, `data-hollows`…). */
async function fact(page: Page, name: string): Promise<number> {
  return Number(await expedition(page).getAttribute(`data-${name}`));
}

test.describe('expedition', () => {
  test('the HUD says where you are, what to do and what you carry', async ({ page }) => {
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-destination', 'highDraught');
    await expect(root).toHaveAttribute('data-stage', '1');
    await expect(root).toHaveAttribute('data-status', 'active');
    await expect(root.locator('.hw-objective')).toHaveCount(1);
    await expect(root.locator('.hw-objective')).not.toBeEmpty();
    await expect(root.locator('.hw-meter')).toBeVisible();
    await expect(root.locator('.hwx-slot[data-act="strike"] .hw-key').first()).toBeVisible();
    await expect(root.locator('.hwx-where')).toContainText('1');
  });

  test('a first trip shows all four blessing slots, none of them open yet', async ({ page }) => {
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    const slots = root.locator('.hwx-slot[data-kind="blessing"]');
    await expect(slots).toHaveCount(4);
    await expect(root.locator('.hwx-slot[data-kind="blessing"][data-state="shut"]')).toHaveCount(4);
    await expect(root.locator('.hwx-blessings')).toHaveAttribute('data-open', '0');
    // A shut slot says so in words and offers no key.
    await expect(slots.first()).toContainText('Not open');
    await expect(slots.first().locator('.hw-key')).toHaveCount(0);
    await expect(root.locator('.hwx-blessings-label')).toContainText('keepers');
    await shot(page, 'expedition-first-slots');
  });

  test('the first Hollow teaches the strike, and its frost the sidestep', async ({ page }) => {
    test.setTimeout(60_000);
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 20_000 }).toBeGreaterThan(0);
    // One prompt, and it is the strike, with its key.
    await expect(root).toHaveAttribute('data-prompt', 'lesson.strike');
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await expect(root.locator('.hwx-prompt')).toContainText('Strike');
    // Stand and read, as a new player does. Frost on the ground takes the prompt while it
    // lies there.
    await page.keyboard.up('KeyD');
    await expect(root).toHaveAttribute('data-prompt', 'hint.sidestep', { timeout: 30_000 });
    await expect(root.locator('.hwx-prompt')).toContainText('Sidestep');
  });

  test('a gamepad plays the glade and the page shows its buttons', async ({ page }) => {
    test.setTimeout(60_000);
    // A stand-in pad with the standard mapping: the game reads it as it would a real one.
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
      const w = window as unknown as Record<string, unknown>;
      w.padAxis = (x: number) => {
        pad.axes[0] = x;
        pad.timestamp = performance.now();
      };
      w.padButton = (i: number, on: boolean) => {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
      };
      navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
    });
    const padAxis = (x: number) =>
      page.evaluate((v) => (window as unknown as { padAxis(v: number): void }).padAxis(v), x);
    const padButton = (i: number, on: boolean) =>
      page.evaluate(
        ([b, v]) =>
          (window as unknown as { padButton(b: number, v: boolean): void }).padButton(
            b as number,
            v as boolean,
          ),
        [i, on] as const,
      );
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    // The stick walks.
    const x0 = await fact(page, 'tx');
    await padAxis(1);
    await expect.poll(() => fact(page, 'tx')).toBeGreaterThan(x0 + 150);
    // The page now names the pad's buttons, not the keys.
    await expect(page.locator('.tc-overlay[data-device="gamepad"]')).toHaveCount(1);
    const strike = root.locator('.hwx-slot[data-act="strike"] .hw-key:visible');
    await expect(strike).toHaveCount(1);
    await expect(strike).toHaveText('X');
    await expect(root.locator('.hwx-slot[data-act="sidestep"] .hw-key:visible')).toHaveText('B');
    // The first Hollow comes to you: X strikes it.
    await expect.poll(() => fact(page, 'hollows'), { timeout: 20_000 }).toBeGreaterThan(0);
    await padAxis(0);
    await expect(root.locator('.hwx-prompt .hw-key:visible').first()).toHaveText('X');
    await expect(async () => {
      await padButton(2, true);
      await page.waitForTimeout(120);
      await padButton(2, false);
      await page.waitForTimeout(120);
      expect(await fact(page, 'hits')).toBeGreaterThan(0);
    }).toPass({ timeout: 30_000 });
    // B sidesteps the way the stick points.
    const x1 = await fact(page, 'tx');
    await padAxis(-1);
    await padButton(1, true);
    await expect.poll(() => fact(page, 'tx')).toBeLessThan(x1 - 60);
    await padButton(1, false);
    await padAxis(0);
    // Start pauses.
    await padButton(9, true);
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await padButton(9, false);
  });

  test('the keyboard moves, strikes and sidesteps the traveller', async ({ page }) => {
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    await expect(expedition(page)).toBeVisible();
    const x0 = await fact(page, 'tx');
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'tx')).toBeGreaterThan(x0 + 150);
    await page.keyboard.up('KeyD');
    const x1 = await fact(page, 'tx');
    await tap(page, 'Space');
    await expect.poll(() => fact(page, 'tx')).toBeGreaterThan(x1 + 60);
    await tap(page, 'KeyJ');
    await expect(expedition(page)).toHaveAttribute('data-status', 'active');
    // The mouse aims: a click to the left of the traveller turns and strikes that way.
    await page.mouse.move(120, 400);
    await page.mouse.down();
    await expect(expedition(page)).toHaveAttribute('data-face', 'left');
    await page.mouse.up();
    // Just right of the traveller (who stands left of the middle of the page).
    await page.mouse.move(720, 400);
    await page.mouse.down();
    await expect(expedition(page)).toHaveAttribute('data-face', 'right');
    await page.mouse.up();
  });

  test('a strike turns to the Hollow beside you, whichever way you face', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.keyboard.up('KeyD');
    // It comes to you; once it is in reach it wears the warm mark (`data-target` is its id).
    await expect.poll(() => fact(page, 'target'), { timeout: 30_000 }).toBeGreaterThan(-1);
    // Face one way and strike, then the other way and strike: both land, so one of them
    // landed on a Hollow that was behind the traveller.
    for (const key of ['KeyA', 'KeyD']) {
      const before = await fact(page, 'hits');
      await expect(async () => {
        if ((await fact(page, 'hollows')) === 0) return;
        await tap(page, key);
        await tap(page, 'KeyJ');
        await page.waitForTimeout(250);
        expect(await fact(page, 'hits')).toBeGreaterThan(before);
      }).toPass({ timeout: 20_000 });
    }
    expect(await fact(page, 'hits')).toBeGreaterThan(0);
  });

  test('a warm glow in a glade is gathered by holding: a tap picks nothing', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    const nodes = await fact(page, 'nodes');
    expect(nodes).toBeGreaterThan(1);
    const keys = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' } as const;
    const held = new Set<string>();
    const hold = async (key: string, on: boolean) => {
      if (on === held.has(key)) return;
      if (on) held.add(key);
      else held.delete(key);
      await (on ? page.keyboard.down(key) : page.keyboard.up(key));
    };
    /** Walk toward the nearest thing left to gather until `done` (or we stand on it). */
    const toNode = async (done: () => Promise<boolean>) => {
      await expect(async () => {
        if (!(await done())) {
          const dx = (await fact(page, 'nodex')) - (await fact(page, 'tx'));
          const dy = (await fact(page, 'nodey')) - (await fact(page, 'ty'));
          await hold(keys.left, dx < -50);
          await hold(keys.right, dx > 50);
          await hold(keys.up, dy < -50);
          await hold(keys.down, dy > 50);
          expect(Math.abs(dx)).toBeLessThanOrEqual(50);
          expect(Math.abs(dy)).toBeLessThanOrEqual(50);
        }
      }).toPass({ timeout: 30_000, intervals: [50] });
      for (const key of [...held]) await hold(key, false);
    };
    await toNode(async () => false);
    // The prompt says the key and the thing, and that it is a hold.
    await expect(root).toHaveAttribute('data-prompt', 'gather');
    await expect(root.locator('.hwx-prompt')).toContainText(/Hold .+ to gather \w+/);
    // The key is drawn as a key, where the words name it.
    await expect(root.locator('.hwx-prompt .hw-key[data-for="keys"]')).toBeVisible();
    await shot(page, 'expedition-gather');

    // A tap alone picks nothing: the ring starts, then drains away.
    await tap(page, 'KeyE');
    await page.waitForTimeout(700);
    expect(await fact(page, 'nodes')).toBe(nodes);
    await expect(root).toHaveAttribute('data-hold', '0');

    // Holding fills the ring, and no sooner than the one hold time (the hearth's) it is picked.
    const t0 = Date.now();
    await page.keyboard.down('KeyE');
    await expect.poll(() => fact(page, 'hold'), { intervals: [20] }).toBeGreaterThan(0.1);
    await page.screenshot({ path: join(SCREENS_DIR, 'expedition-gather-hold.png') });
    await expect.poll(() => fact(page, 'nodes'), { intervals: [30] }).toBe(nodes - 1);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(GATHER.hold * 1000 * 0.8);

    // Keep holding and walk on: the next one in reach is picked without letting go.
    await toNode(async () => (await fact(page, 'nodes')) <= nodes - 2);
    await expect.poll(() => fact(page, 'nodes')).toBe(nodes - 2);
    await page.keyboard.up('KeyE');
  });

  test('High Draught glade 1 is cleared and the way leads on', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=1&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-bot', '1');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 60_000 }).toBeGreaterThan(0);
    await shot(page, 'expedition-fight');
    await expect.poll(() => fact(page, 'telegraphs'), { timeout: 60_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'docs/design/screens/local/expedition-telegraph.png' });
    await expect(root).toHaveAttribute('data-status', 'cleared', { timeout: 180_000 });
    await shot(page, 'expedition-clear');
    // Through the exit: the flow opens the next glade.
    await expect(root).toHaveAttribute('data-stage', '2', { timeout: 60_000 });
    await expect(root).toHaveAttribute('data-status', 'active');
  });

  test('standing in the cold too long is a fall, and you wake at the hearth', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=stormfield&stage=1&seed=5'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    // Walk into the blight and do nothing about it.
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 60_000 }).toBeGreaterThan(0);
    await page.keyboard.up('KeyD');
    await expect(root).toHaveAttribute('data-status', 'fell', { timeout: 200_000 });
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(screen(page, 'hearth')).toBeAttached({ timeout: 15_000 });
  });

  test('the pause menu walks you home, after asking', async ({ page }) => {
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    await expect(expedition(page)).toBeVisible();
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask).toBeVisible();
    // The question tells the true cost: the days that pass, and the stage begun again.
    await expect(ask).toContainText('2 days pass at the hearth');
    await expect(ask).toContainText('this stage starts again');
    await ask.getByRole('button', { name: 'Stay' }).click();
    await expect(ask).toHaveCount(0);
    await expect(expedition(page)).toBeVisible();

    // Staying closes the question and the menu: you are back in the glade.
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await page.waitForTimeout(300);
    await tap(page, 'Escape');
    await expect(pause).toBeVisible();
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await page
      .locator('.tc-panel[data-confirm="retreat"]')
      .getByRole('button', { name: 'Walk home' })
      .click();
    // Home, under the report of the walk.
    await expect(screen(page, 'hearth')).toBeAttached();
    await expect(expedition(page)).toHaveCount(0);
  });

  test('a Warden is met, named and has a ring to break', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=highDraught&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 60_000 });
    await expect(root.locator('.hwx-pip').first()).toBeVisible();
    // One strip says it all: the name, the round and the bar in one card, and the objective
    // chip steps aside while it shows.
    await expect(root.locator('.hwx-warden')).toHaveCount(1);
    await expect(root.locator('.hwx-warden .hwx-guard')).toBeVisible();
    await expect(root.locator('.hwx-warden .hwx-round')).toHaveText(/^Round \d of \d$/);
    await expect(root.locator('.hw-objective')).toBeHidden();
    await expect.poll(() => fact(page, 'telegraphs'), { timeout: 60_000 }).toBeGreaterThan(0);
    // Gale's dash is drawn as its own frost lane before it comes.
    await expect(root).toHaveAttribute('data-attack', 'wardenDash', { timeout: 60_000 });
    await shot(page, 'expedition-warden');
  });

  test('a second round starts on a full bar', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root.locator('.hwx-round')).toHaveText('Round 2 of 2', { timeout: 200_000 });
    const bar = root.locator('.hwx-guard > span');
    const width = async () => {
      const [inner, outer] = await Promise.all([
        bar.evaluate((el) => el.getBoundingClientRect().width),
        root.locator('.hwx-guard').evaluate((el) => el.clientWidth),
      ]);
      return inner / outer;
    };
    // A new round says so, and its bar begins whole (or near it: the bot may already land one).
    await expect(root.locator('.hwx-round')).toHaveAttribute('data-new', '');
    await expect.poll(width).toBeGreaterThan(0.75);
  });

  test('a blessing pressed while it cools says it is not ready yet', async ({ page }) => {
    await boot(page, url('dest=shalefall&stage=1&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const slot = root.locator('.hwx-slot[data-slot="0"]');
    await expect(slot).toHaveAttribute('data-state', 'ready');
    await tap(page, 'Digit1');
    await expect(slot).toHaveAttribute('data-state', 'cooling');
    await page.waitForTimeout(600);
    await tap(page, 'Digit1');
    await expect(root).toHaveAttribute('data-prompt', 'expedition.slot.cooling');
    await expect(root.locator('.hwx-prompt')).toContainText('is not ready yet');
  });

  test('a dimmed blessing looks dimmed, still casts, and says why the first time', async ({
    page,
  }) => {
    await boot(page, url('dest=shalefall&stage=1&seed=7&dim=1'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const slot = root.locator('.hwx-slot[data-slot="0"]');
    // Dimmed is its own mark: the slot is still ready, its picture greyed, and the tag says so.
    await expect(slot).toHaveAttribute('data-dimmed', '');
    await expect(slot).toHaveAttribute('data-state', 'ready');
    await expect(slot.locator('.hwx-slot-tag')).toHaveText('Dimmed');
    await expect(slot.locator('.hwx-slot-tag')).toBeVisible();
    await expect(root.locator('.hwx-slot[data-kind="blessing"][data-dimmed]')).toHaveCount(1);
    await shot(page, 'road-r6-dimmed-slot');
    // The first press casts it and says what dimmed means and what undoes it, with real names.
    await tap(page, 'Digit1');
    await expect(root).toHaveAttribute('data-prompt', 'expedition.slot.dimmed');
    const said = root.locator('.hwx-prompt');
    await expect(said).toContainText('is dimmed: a tier lower');
    await expect(said).toContainText('is cared for');
    await expect(said).not.toContainText('{');
    await expect(slot).toHaveAttribute('data-state', 'cooling');
    await expect(slot).toHaveAttribute('data-dimmed', '');
    await shot(page, 'road-r6-dimmed-said');
    // Said once: the next press, still cooling, only says it is not ready.
    await tap(page, 'Digit1');
    await expect(root).toHaveAttribute('data-prompt', 'expedition.slot.cooling');
    // The step woke a brute. Its lesson waited for the note instead of wiping it, and is still
    // said afterwards.
    await expect(root).toHaveAttribute('data-prompt', 'hint.brute', { timeout: 20_000 });
  });

  test('the Warden wears the gold name, and when the ring breaks it is yours', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root.locator('.hwx-where')).toContainText('Warden');
    await expect(root.locator('.hwx-carry-label')).toHaveText('Light');
    await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 60_000 });
    // The goal is named over the Warden itself, not only in the bar.
    const name = root.locator('.hwx-goal > span');
    await expect(name).toBeVisible({ timeout: 30_000 });
    await expect(name).toContainText('Gale');
    // A short fight: the ring breaks, the bar and the name go, and the ring comes to you.
    await expect(root).toHaveAttribute('data-status', 'cleared', { timeout: 150_000 });
    await expect(root.locator('.hwx-warden')).toBeHidden();
    await expect(name).toBeHidden();
    await expect(root).toHaveAttribute('data-prompt', 'expedition.ring.taken', { timeout: 20_000 });
    await shot(page, 'expedition-ring-taken');
  });

  test('the count of Hollows left only ever falls', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=highDraught&stage=2&bot=1&seed=5'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-objective', 'breakHollows', { timeout: 30_000 });
    const first = await fact(page, 'left');
    expect(first).toBeGreaterThan(3);
    await expect(root.locator('.hw-objective')).toContainText(`${first} left`);
    // Every value the page publishes is written down, so a rise between two looks is seen.
    await page.evaluate(() => {
      const el = document.querySelector('.hw-screen[data-screen="expedition"]') as HTMLElement;
      const seen = [Number(el.dataset.left)];
      (window as unknown as { __left: number[] }).__left = seen;
      new MutationObserver(() => seen.push(Number(el.dataset.left))).observe(el, {
        attributes: true,
        attributeFilter: ['data-left'],
      });
    });
    await expect.poll(() => fact(page, 'left'), { timeout: 90_000 }).toBeLessThanOrEqual(first - 4);
    const seen = await page.evaluate(() => (window as unknown as { __left: number[] }).__left);
    expect(seen.length).toBeGreaterThan(3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeLessThan(seen[i - 1] as number);
    // The words agree with the count.
    const left = await fact(page, 'left');
    if (left > 0) await expect(root.locator('.hw-objective')).toContainText(' left');
  });

  test('a Warden in its stone shell says why hits do nothing', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=shalefall&stage=3&bot=1&seed=4'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-guard', 'shell', { timeout: 90_000 });
    const note = root.locator('.hwx-guard-note');
    await expect(note).toBeVisible();
    await expect(note).toHaveText('Stone shell: land all three swings');
    await expect(root.locator('.hwx-guard')).toHaveAttribute('data-shut', '');
    // The dots beside the bar are named: which round this is, and of how many.
    await expect(root.locator('.hwx-round')).toHaveText(/^Round \d of \d$/);
    // The shell breaks and the bar opens again.
    await expect(root).toHaveAttribute('data-guard', 'open', { timeout: 90_000 });
    await expect(root.locator('.hwx-guard')).not.toHaveAttribute('data-shut', '');
  });

  test('a Warden lit by a cold wick says to snuff it', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=lowFens&stage=3&bot=1&seed=4'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-guard', 'wick', { timeout: 200_000 });
    await expect(root.locator('.hwx-guard-note')).toHaveText('Lit by a cold wick: snuff it');
    await expect(root.locator('.hwx-guard')).toHaveAttribute('data-shut', '');
  });

  test('the Ringworks loads with the Ringwright at its heart', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=ringworks&stage=2&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-destination', 'ringworks');
    await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => fact(page, 'telegraphs'), { timeout: 60_000 }).toBeGreaterThan(0);
    await shot(page, 'ringworks');
  });

  test('the glade before the first Warden teaches the sidestep with a charging Hollow', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=2&bot=1&seed=3'));
    const root = expedition(page);
    // Its long frost lane is drawn before it comes, and the first one is named with its way out.
    await expect(root).toHaveAttribute('data-attack', 'charge', { timeout: 200_000 });
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.charge');
    await expect(root.locator('.hwx-prompt')).toContainText('charges down the long frost lane');
    await expect(root.locator('.hwx-prompt')).toContainText('Space');
    await shot(page, 'road-r6-charger');
  });

  test('the Warden strip says when to step clear and when to strike', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    const note = root.locator('.hwx-guard-note');
    await expect(note).toHaveText(/^It is tired: strike now/, { timeout: 120_000 });
    await shot(page, 'road-r6-warden-tired');
    // While its dash lane is on the ground the strip never says to strike: read in one frame.
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.hw-screen[data-screen="expedition"]');
        const said = el?.querySelector('.hwx-guard-note')?.textContent ?? '';
        if (el?.getAttribute('data-attack') !== 'wardenDash') return false;
        if (said.startsWith('It is tired')) throw new Error('"tired" said over a dash lane');
        return said === 'It is winding up: step clear of the frost';
      },
      undefined,
      { timeout: 120_000 },
    );
    await shot(page, 'road-r6-warden-winding');
    // The one it stilled is named for what it is, off to the side.
    await expect(root.locator('.hwx-down')).toHaveText(/: out of the fight$/, { timeout: 150_000 });
  });

  test('a won glade says what to do next', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=1&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'cleared', { timeout: 200_000 });
    await expect(root).toHaveAttribute('data-prompt', 'next', { timeout: 30_000 });
    await expect(root.locator('.hwx-prompt')).toHaveText(
      'The way is open. Walk on through the gold marker.',
    );
  });

  test('eating is never silent: the pack says a berry is working, and why a second waits', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=stormfield&stage=1&seed=5'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    const berries = () => root.locator('.hwx-pack .hwx-item').first().innerText();
    const before = await berries();
    // Walk into the blight, take some cold, and eat.
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 60_000 }).toBeGreaterThan(0);
    await page.keyboard.up('KeyD');
    const full = await fact(page, 'flame');
    await expect.poll(() => fact(page, 'flame'), { timeout: 120_000 }).toBeLessThan(full * 0.8);
    await tap(page, 'KeyQ');
    await expect(root).toHaveAttribute('data-eating', '1');
    await expect(root.locator('.hwx-pack [data-busy]')).toHaveCount(1);
    await expect(root.locator('.hwx-pack-note')).toHaveText('Eating: the flame is rising');
    await expect.poll(berries).not.toBe(before);
    const after = await berries();
    // A second press while it works takes nothing, and says why.
    await tap(page, 'KeyQ');
    await expect(root.locator('.hwx-pack-note')).toHaveText(
      'Still eating: the last one is still working',
    );
    expect(await berries()).toBe(after);
    await shot(page, 'road-r6-eating');
  });

  test('a fall is not skipped by the keys you were fighting with', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=stormfield&stage=1&seed=5'));
    const root = expedition(page);
    await page.keyboard.down('KeyD');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 60_000 }).toBeGreaterThan(0);
    await page.keyboard.up('KeyD');
    // Mash Strike and Sidestep all the way down, as a player in trouble does.
    await page.keyboard.down('KeyJ');
    await page.keyboard.down('Space');
    await expect(root).toHaveAttribute('data-status', 'fell', { timeout: 200_000 });
    await tap(page, 'KeyJ');
    await tap(page, 'Space');
    await tap(page, 'KeyQ');
    // The page that says what happened is still up: it goes in its own time.
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(screen(page, 'hearth')).toHaveCount(0);
    await page.keyboard.up('KeyJ');
    await page.keyboard.up('Space');
    await expect(screen(page, 'hearth')).toBeAttached({ timeout: 15_000 });
  });

  test('the bot and the seed are dev tools: a production build ignores them', async ({ page }) => {
    await boot(page, `${PREVIEW_URL}?scene=expedition&dest=highDraught&stage=1&bot=1`);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(expedition(page)).toHaveCount(0);
  });
});

test.describe('expedition on a small phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('the arrow to the way on never hides under pause or a blessing', async ({ page }) => {
    // Four blessings on the smallest phone: pause sits right on top of the buttons' corner, so
    // no height on that edge is free and the arrow has to stand beside them.
    await boot(page, url('dest=ringworks&stage=2&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const overlay = page.locator('.tc-overlay');
    await expect(overlay.locator('.hw-tb[data-touch="pause"]')).toBeVisible();
    await expect(overlay.locator('.hw-tb[data-touch="blessing4"]')).toBeVisible();
    const arrow = root.locator('.hwx-arrow');
    await expect(arrow).toBeVisible();
    /** The controls the arrow's box touches, by name. */
    const covered = () =>
      page.evaluate(() => {
        const a = document.querySelector('.hwx-arrow')?.getBoundingClientRect();
        if (!a || a.width === 0) return ['no arrow'];
        const hit: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('.hw-tb, .hw-touch-stick')) {
          if (el.offsetParent === null) continue;
          const b = el.getBoundingClientRect();
          if (b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top)
            hit.push(el.dataset.touch ?? 'stick');
        }
        return hit;
      });
    await expect.poll(covered).toEqual([]);
    await shot(page, 'road-r6-arrow-667-right');
    // The same with the buttons under the left thumb.
    await page.evaluate(() =>
      (
        window as unknown as { __hw: { settings: { set(v: { touchLeft: boolean }): void } } }
      ).__hw.settings.set({ touchLeft: true }),
    );
    await expect(overlay.locator('.hw-tb[data-touch="strike"]')).toBeVisible();
    await expect.poll(covered).toEqual([]);
    await expect(arrow).toBeVisible();
    await shot(page, 'road-r6-arrow-667-left');
  });
});
