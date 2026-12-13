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
import { hurryBot, watchRoute } from './play-steps';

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
    // The kite path runs between two drops, and the nearest glow as the crow flies is across
    // one: walk the first straight to the glow that lies on it.
    await walkTo(page, 1000, 1540, 60);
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
    // Walk on until a brute wakes. Its lesson waits for whatever is being said instead of
    // wiping it, and is still said afterwards. (The switchback: along the foot of the first
    // leg, clear of its fall spots, up the turn, and back along the second to the pack.)
    await walkTo(page, 2340, 1900, 60);
    await walkTo(page, 2340, 1000, 60);
    await page.keyboard.down('KeyA');
    await expect.poll(() => fact(page, 'hollows'), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.keyboard.up('KeyA');
    // (On the switchback the pack's first lesson is the brute's or its plate's, whichever the
    // scene owes first; either one proves the point.)
    await expect(root).toHaveAttribute('data-prompt', /^(hint\.brute|twist\.plated)$/, {
      timeout: 30_000,
    });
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
    // The glade mends where you stand (D-064), and the words for the ring come with the page
    // that follows on the same ground: the befriending's caption.
    await expect(root).toHaveAttribute('data-prompt', 'glade.mending');
    await expect(screen(page, 'befriend')).toContainText('You take the cracked ring', {
      timeout: 30_000,
    });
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

  test('the Warden strip says when its guard is closed and when to strike', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=highDraught&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    const note = root.locator('.hwx-guard-note');
    // Closed first: the bar is hatched and says how to open it.
    await expect(note).toHaveText('Guard closed: answer its move', { timeout: 120_000 });
    await expect(root.locator('.hwx-guard')).toHaveAttribute('data-shut', '');
    await shot(page, 'wardens-r7-closed');
    // The bot steps out of its move: open, in gold, with the time left draining under the bar.
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.hw-screen[data-screen="expedition"]');
        const said = el?.querySelector('.hwx-guard-note')?.textContent ?? '';
        const guard = el?.querySelector('.hwx-guard');
        const left = el?.querySelector('.hwx-open');
        return (
          el?.getAttribute('data-guard') === 'open' &&
          said === 'Open: strike now' &&
          guard?.hasAttribute('data-open') === true &&
          !guard.hasAttribute('data-shut') &&
          left?.hasAttribute('data-off') === false
        );
      },
      undefined,
      { timeout: 120_000 },
    );
    await shot(page, 'wardens-r7-open');
    // The strip never says to strike while the guard is closed: read in one frame, many times.
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.hw-screen[data-screen="expedition"]');
        const said = el?.querySelector('.hwx-guard-note')?.textContent ?? '';
        const w = window as unknown as { __closedSeen?: number };
        if (el?.getAttribute('data-guard') !== 'closed') return false;
        if (said.includes('strike now')) throw new Error('"strike now" said on a closed guard');
        w.__closedSeen = (w.__closedSeen ?? 0) + 1;
        return w.__closedSeen > 20;
      },
      undefined,
      { timeout: 120_000, polling: 'raf' },
    );
    // The one it stilled is named for what it is, off to the side.
    await expect(root.locator('.hwx-down')).toHaveText(/: out of the fight$/, { timeout: 150_000 });
  });

  test('a strike on a closed guard knocks, shakes the bar and takes nothing', async ({ page }) => {
    test.setTimeout(240_000);
    // The careless bot holds Strike and never steps: every swing before an opening is refused.
    await boot(page, url('dest=highDraught&stage=3&bot=careless&seed=7'));
    const root = expedition(page);
    await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 60_000 });
    // Every change of the knock and number counts is written down with the guard at that time.
    await page.evaluate(() => {
      const el = document.querySelector('.hw-screen[data-screen="expedition"]') as HTMLElement;
      const log: { knocks: number; numbers: number; guard: string; block: boolean }[] = [];
      (window as unknown as { __knocks: typeof log }).__knocks = log;
      const read = () =>
        log.push({
          knocks: Number(el.dataset.knocks ?? 0),
          numbers: Number(el.dataset.numbers ?? 0),
          guard: el.dataset.guard ?? '',
          block: el.querySelector('.hwx-guard')?.hasAttribute('data-block') ?? false,
        });
      read();
      new MutationObserver(read).observe(el, {
        attributes: true,
        attributeFilter: ['data-knocks', 'data-numbers'],
      });
      // And whether the lesson was said in words.
      const w = window as unknown as { __taught: string };
      w.__taught = '';
      const prompt = el.querySelector('.hwx-prompt');
      new MutationObserver(() => {
        if (el.dataset.prompt === 'hint.warden') w.__taught = prompt?.textContent ?? '';
      }).observe(el, { attributes: true, attributeFilter: ['data-prompt'] });
    });
    await expect.poll(() => fact(page, 'knocks'), { timeout: 120_000 }).toBeGreaterThanOrEqual(3);
    await expect(root.locator('.hwx-guard-note')).toHaveText('Guard closed: answer its move');
    // The lesson is said the first time, in words.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __taught: string }).__taught), {
        timeout: 60_000,
      })
      .toContain('Its guard is closed');
    await shot(page, 'wardens-r7-knock');
    const log = await page.evaluate(
      () =>
        (
          window as unknown as {
            __knocks: { knocks: number; numbers: number; guard: string; block: boolean }[];
          }
        ).__knocks,
    );
    let knocks = 0;
    for (let i = 1; i < log.length; i++) {
      const now = log[i]!;
      const was = log[i - 1]!;
      if (now.knocks === was.knocks) continue;
      knocks += 1;
      // A knock is on a closed guard, shakes the bar at once and raises no number.
      expect(now.guard, `guard at knock ${now.knocks}`).toBe('closed');
      expect(now.block, `bar shaken at knock ${now.knocks}`).toBe(true);
      expect(now.numbers, `no number at knock ${now.knocks}`).toBe(was.numbers);
    }
    expect(knocks).toBeGreaterThanOrEqual(3);
    // Careless still wins the first Warden once it tires: slowly, and hurt.
    await expect(root).toHaveAttribute('data-status', 'cleared', { timeout: 150_000 });
    expect(await fact(page, 'flame')).toBeLessThan(100);
  });

  // Each Warden's duel, played through by the bot: its rounds, every round's line, an opening
  // earned, numbers on its hits, and its words never stopping the fight.
  for (const w of [
    { dest: 'highDraught', stage: 3, id: 'gale', said: ['before', 'phase2', 'after'] },
    { dest: 'greenwake', stage: 3, id: 'briar', said: ['before', 'phase2', 'phase3', 'after'] },
    { dest: 'lowFens', stage: 3, id: 'sluice', said: ['before', 'phase2', 'phase3', 'after'] },
    { dest: 'shalefall', stage: 3, id: 'cairn', said: ['before', 'phase2', 'phase3', 'after'] },
    {
      dest: 'cinderSteps',
      stage: 3,
      id: 'ashmother',
      said: ['before', 'phase2', 'phase3', 'after'],
    },
    { dest: 'stormfield', stage: 3, id: 'glass', said: ['before', 'phase2', 'phase3', 'after'] },
    {
      dest: 'ringworks',
      stage: 2,
      id: 'ringwright',
      said: ['before', 'phase2', 'ring.wind', 'all', 'after'],
    },
  ]) {
    test(`Warden ${w.id}: rounds, lines and openings`, async ({ page }) => {
      test.setTimeout(420_000);
      await boot(page, url(`dest=${w.dest}&stage=${w.stage}&bot=1&seed=7`));
      const root = expedition(page);
      await expect(root).toBeVisible();
      await page.evaluate(() => {
        const el = document.querySelector('.hw-screen[data-screen="expedition"]') as HTMLElement;
        const seen = {
          said: [] as string[],
          at: [] as string[],
          rounds: [] as string[],
          guards: [] as string[],
          together: [] as string[],
          opens: 0,
          numbers: 0,
          done: false,
        };
        (window as unknown as { __duel: typeof seen }).__duel = seen;
        const push = (list: string[], v: string | undefined) => {
          if (v && !list.includes(v)) list.push(v);
        };
        const read = () => {
          push(seen.said, el.dataset.sayId);
          push(seen.at, el.dataset.say ? el.dataset.sayAt : '');
          push(seen.rounds, el.querySelector('.hwx-round')?.textContent ?? '');
          push(seen.guards, el.dataset.guard);
          seen.opens = Math.max(seen.opens, Number(el.dataset.opens ?? 0));
          seen.numbers = Math.max(seen.numbers, Number(el.dataset.numbers ?? 0));
          // Won and spoken for: the ring is broken (the last fight goes on to the choice instead).
          const won = el.dataset.status === 'cleared' || el.dataset.status === 'choice';
          if (won && seen.said.some((id) => id.endsWith('.after'))) seen.done = true;
          // A lesson and the Warden's words are never on the page together.
          const prompt = el.dataset.prompt ?? '';
          if (el.dataset.say && /^(hint|expedition\.lesson)\./.test(prompt))
            push(seen.together, `${prompt} with ${el.dataset.sayId}`);
        };
        read();
        new MutationObserver(read).observe(el, { attributes: true, subtree: true });
      });
      await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 90_000 });
      // The fight goes on under its first words: frost is drawn while a line can still be up.
      await expect.poll(() => fact(page, 'telegraphs'), { timeout: 60_000 }).toBeGreaterThan(0);
      type Duel = { __duel: { done: boolean } };
      await expect
        .poll(() => page.evaluate(() => (window as unknown as Duel).__duel.done), {
          timeout: 330_000,
        })
        .toBe(true);
      const seen = await page.evaluate(
        () =>
          (
            window as unknown as {
              __duel: {
                said: string[];
                at: string[];
                rounds: string[];
                guards: string[];
                together: string[];
                opens: number;
                numbers: number;
              };
            }
          ).__duel,
      );
      for (const kind of w.said) expect(seen.said).toContain(`warden.${w.id}.${kind}`);
      expect(seen.guards).toContain('closed');
      expect(seen.guards).toContain('open');
      expect(seen.together).toEqual([]);
      for (const at of seen.at) expect(['top', 'bottom']).toContain(at);
      // Every round was named in the strip.
      const rounds = seen.rounds.filter((r) => /^(Round|Act) \d of \d$/.test(r));
      expect(rounds.length).toBeGreaterThanOrEqual(w.id === 'gale' ? 2 : 3);
      expect(seen.opens).toBeGreaterThan(0);
      expect(seen.numbers).toBeGreaterThan(0);
    });
  }

  test('a won glade says what to do next', async ({ page }) => {
    test.setTimeout(240_000);
    // The way on is beside the last pack now, and the bot is through it within a second: so
    // the page itself keeps what was said, the moment it is said.
    await page.addInitScript(() => {
      const seen = { next: '' };
      (window as unknown as { __said: typeof seen }).__said = seen;
      new MutationObserver(() => {
        const root = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
        if (root?.dataset.prompt === 'next')
          seen.next = root.querySelector('.hwx-prompt')?.textContent ?? '';
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-prompt'] });
    });
    await boot(page, url('dest=highDraught&stage=1&bot=1&seed=7'));
    await expect
      .poll(
        () => page.evaluate(() => (window as unknown as { __said: { next: string } }).__said.next),
        {
          timeout: 200_000,
        },
      )
      .toBe('The way is open. Walk on through the gold marker.');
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

  // Each Warden's move is named with its frost the first time, with the way out of it, and
  // its Hollow is part of the duel: the Warden's own blow throws it down and opens the guard.
  for (const [dest, stage] of [
    ['highDraught', 3],
    ['greenwake', 3],
    ['lowFens', 3],
    ['shalefall', 3],
    ['cinderSteps', 3],
    ['stormfield', 3],
    ['ringworks', 2],
  ] as const) {
    test(`${dest}: the Warden's move says its answer once, and its blow fells its own Hollow`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      await boot(page, url(`dest=${dest}&stage=${stage}&bot=1&seed=7`));
      const root = expedition(page);
      await expect(root.locator('.hwx-warden')).toBeVisible({ timeout: 60_000 });
      // The first move: its frost is on the ground and the prompt names the way out of it.
      const first = await page.waitForFunction(
        () => {
          const el = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
          const a = el?.dataset.answer ?? '';
          const said = el?.querySelector('.hwx-prompt')?.textContent ?? '';
          const ok =
            a !== '' &&
            el?.dataset.prompt === `expedition.answer.${a}` &&
            Number(el.dataset.telegraphs) > 0 &&
            said.length > 12;
          return ok ? a : false;
        },
        undefined,
        { timeout: 120_000, polling: 'raf' },
      );
      const move = String(await first.jsonValue());
      if (dest === 'shalefall') await shot(page, 'wardens-r8-answer');
      // The Warden's own blow lands on its Hollow: thrown down, and the guard opens for it.
      // (Briar's Hollow keeps out of its reach more often: there its own bramble is the answer.)
      const turned = dest === 'greenwake' ? /\b(caught|snag)\b/ : /\bcaught\b/;
      await expect(root).toHaveAttribute('data-causes', turned, { timeout: 240_000 });
      // Once a move has been answered it is on the list, and its answer is not said again.
      await page.waitForFunction(
        () => {
          const el = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
          const done = (el?.dataset.answered ?? '').split(' ').filter(Boolean);
          if (done.length === 0) return el?.dataset.status !== 'active';
          const w = window as unknown as { __after?: number; __gone?: Record<string, boolean> };
          w.__gone ??= {};
          for (const a of done) {
            if (el?.dataset.answer === a) throw new Error(`${a} is answered and still asked`);
            // Its words may still be fading when it is answered; once gone they never return.
            const said = el?.dataset.prompt === `expedition.answer.${a}`;
            if (said && w.__gone[a]) throw new Error(`the answer to ${a} is said again`);
            if (!said) w.__gone[a] = true;
          }
          w.__after = (w.__after ?? 0) + 1;
          return w.__after > 600 || el?.dataset.status !== 'active';
        },
        undefined,
        { timeout: 240_000, polling: 'raf' },
      );
      expect(move.length).toBeGreaterThan(0);
    });
  }

  test('Sluice’s Hollow carries the cold wick in the last round, and the page says so', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await boot(page, url('dest=lowFens&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-phase', '2', { timeout: 240_000 });
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.carrier', {
      timeout: 60_000,
    });
    await expect(root.locator('.hwx-prompt')).toContainText('carries the cold wick');
    await shot(page, 'wardens-r8-carrier');
  });

  test('the Ringwright calls his Hollow back, and a ring’s own blessing cracks it', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await boot(page, url('dest=ringworks&stage=2&bot=1&seed=7'));
    await expect.poll(() => fact(page, 'rings'), { timeout: 240_000 }).toBeGreaterThan(0);
    await expect.poll(() => fact(page, 'called'), { timeout: 240_000 }).toBeGreaterThan(0);
  });

  test('by hand: the page says which blessing is the ring’s, its slot lights, and casting it cracks the ring', async ({
    page,
  }) => {
    test.setTimeout(330_000);
    const { mkdirSync } = await import('node:fs');
    mkdirSync(join(SCREENS_DIR, 'walls-r8'), { recursive: true });
    // No bot: a player who steps out of frost when it is drawn, drinks when the page says to,
    // reads, and presses what is lit.
    await boot(page, url('dest=ringworks&stage=2&seed=7'));
    const root = expedition(page);
    await expect(root).toBeVisible();
    const lit = root.locator('.hwx-slot[data-kind="blessing"][data-ring]');
    await expect(lit).toHaveCount(0);
    let drunk = 0;
    const play = async (done: () => Promise<boolean>, ms: number, what: string) => {
      const until = Date.now() + ms;
      while (!(await done())) {
        expect(Date.now(), what).toBeLessThan(until);
        expect(await root.getAttribute('data-status'), what).toBe('active');
        if ((await fact(page, 'flame')) < 90 && Date.now() - drunk > 2500) {
          drunk = Date.now();
          await page.keyboard.press('KeyQ');
        }
        if ((await fact(page, 'telegraphs')) > 0) {
          await page.keyboard.down('KeyA');
          await page.keyboard.press('Space');
          await page.waitForTimeout(200);
          await page.keyboard.up('KeyA');
        } else await page.waitForTimeout(50);
      }
    };
    // An opening: one slot lights, gold, for as long as the guard is open, whatever the Warden
    // is saying, and with no second voice (the prompt waits for his line to clear).
    await play(async () => (await fact(page, 'ring-slot')) > 0, 120_000, 'a first opening');
    const n = await fact(page, 'ring-slot');
    await expect(lit).toHaveCount(1);
    await expect(lit).toHaveAttribute('data-slot', String(n - 1));
    await expect(lit).toHaveAttribute('data-blessing', 'galeStep');
    await expect(lit.locator('.hwx-slot-tag')).toHaveText('Cast now');
    await expect(lit.locator('.hw-key:visible')).toHaveText(String(n));
    await shot(page, 'walls-r8/ring-slot-lit');
    // Let it go by and read: the line names the blessing and its key, and it is never on the
    // page with the Warden's words.
    let together = false;
    await play(
      async () => {
        const [line, spoken] = await root.evaluate((el) => [
          el.getAttribute('data-prompt') === 'expedition.lesson.ring',
          el.querySelector('.hwx-caption:not([data-hide])') !== null,
        ]);
        together ||= !!line && !!spoken;
        return !!line;
      },
      60_000,
      'the ring line',
    );
    expect(together).toBe(false);
    await expect(root.locator('.hwx-prompt')).toContainText('Gale Step');
    await expect(root.locator('.hwx-prompt')).toContainText(`(${n})`);
    await shot(page, 'walls-r8/ring-line');
    expect(await fact(page, 'rings')).toBe(0);
    // An opening after that: press the lit slot's key. The ring cracks at once.
    await play(
      async () => {
        const now = await fact(page, 'ring-slot');
        if (now > 0) await page.keyboard.press(`Digit${now}`);
        return (await fact(page, 'rings')) > 0;
      },
      120_000,
      'a ring cracked by its own blessing',
    );
    await expect(lit).toHaveCount(0);
    await shot(page, 'walls-r8/ring-cracked');
  });

  test('the bot and the seed are dev tools: a production build ignores them', async ({ page }) => {
    await boot(page, `${PREVIEW_URL}?scene=expedition&dest=highDraught&stage=1&bot=1`);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(expedition(page)).toHaveCount(0);
  });
});

/** Walk by the keys to a place in the world, by what the scene says of where you stand. */
async function walkTo(page: Page, x: number, y: number, near = 40, ms = 30_000): Promise<void> {
  const keys = [
    ['KeyA', (dx: number, _dy: number) => dx < -near],
    ['KeyD', (dx: number, _dy: number) => dx > near],
    ['KeyW', (_dx: number, dy: number) => dy < -near],
    ['KeyS', (_dx: number, dy: number) => dy > near],
  ] as const;
  const held = new Set<string>();
  try {
    await expect(async () => {
      const dx = x - (await fact(page, 'tx'));
      const dy = y - (await fact(page, 'ty'));
      for (const [key, want] of keys) {
        const on = want(dx, dy);
        if (on === held.has(key)) continue;
        if (on) held.add(key);
        else held.delete(key);
        await (on ? page.keyboard.down(key) : page.keyboard.up(key));
      }
      expect(Math.abs(dx)).toBeLessThanOrEqual(near);
      expect(Math.abs(dy)).toBeLessThanOrEqual(near);
    }).toPass({ timeout: ms, intervals: [40] });
  } finally {
    for (const key of held) await page.keyboard.up(key);
  }
}

/** Lamps lit, of how many, as the page says it ("1/2"). */
const lamps = (page: Page) => expedition(page).getAttribute('data-stones');

test.describe('the shape of the road', () => {
  test.beforeAll(async () => {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(join(SCREENS_DIR, 'road-r8a'), { recursive: true });
  });

  // Each of the six glades, crossed by the bot through the same controls a player holds.
  const GLADES = [
    { dest: 'highDraught', stage: 1, lit: 0, goals: 4 },
    // (Here the bot takes the low room and its pack; the ledge is crossed by thumb below.)
    { dest: 'highDraught', stage: 2, lit: 0, goals: 2 },
    { dest: 'greenwake', stage: 1, lit: 2, goals: 3 },
    { dest: 'greenwake', stage: 2, lit: 3, goals: 1 },
    { dest: 'lowFens', stage: 1, lit: 2, goals: 4 },
    { dest: 'lowFens', stage: 2, lit: 0, goals: 2 },
  ] as const;
  for (const g of GLADES) {
    test(`${g.dest} glade ${g.stage} is crossed and its way leads on`, async ({ page }) => {
      test.setTimeout(240_000);
      await hurryBot(page, 3);
      await boot(page, url(`dest=${g.dest}&stage=${g.stage}&bot=1&seed=7`));
      const root = expedition(page);
      await expect(root).toHaveAttribute('data-bot', '1');
      await shot(page, `road-r8a/${g.dest}-${g.stage}-start`);
      const note = await watchRoute(page, 200_000);
      expect(note.status).toBe('cleared');
      // The gold marker led along the way, a leg at a time, and the lamps it needed are lit.
      expect(note.goals.length).toBeGreaterThanOrEqual(g.goals);
      expect(note.lit).toBeGreaterThanOrEqual(g.lit);
      // The dark never takes the flame past a quarter, and wind and water take none at all.
      expect(note.flameLow).toBeGreaterThan(0);
    });
  }

  test('a headwind only pushes: walking into it still arrives, with a full flame', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await boot(page, url('dest=highDraught&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    await expect(root).toHaveAttribute('data-stones', '0/0');
    // The first straight is the wind lane (420 to 940): nothing else is awake there.
    await walkTo(page, 520, 1430, 60);
    await shot(page, 'road-r8a/wind-lane');
    // Out of its far end, and no further: the first pack wakes from 1090.
    await walkTo(page, 980, 1430, 30);
    expect(await fact(page, 'flame')).toBe(100);
    expect(await fact(page, 'hollows')).toBe(0);
  });

  test('a hedge stays shut until its lamp is lit by a hold, then lets you through', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, url('dest=greenwake&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-objective', 'lightWay');
    await expect(root.locator('.hw-objective')).toContainText('Light the way');
    await expect(root.locator('.hwx-lamps i:not([data-hide])')).toHaveCount(1);
    await expect(root.locator('.hwx-lamps i[data-lit]')).toHaveCount(0);
    expect(await lamps(page)).toBe('0/2');
    // Straight at the hedge: it does not give, and it says what opens it.
    await page.keyboard.down('KeyD');
    await expect(root).toHaveAttribute('data-prompt', 'gateShut', { timeout: 15_000 });
    await page.keyboard.up('KeyD');
    expect(await fact(page, 'tx')).toBeLessThan(620);
    await expect(root.locator('.hwx-prompt')).toContainText('lamps');
    await shot(page, 'road-r8a/hedge-shut');
    // The lamp stands in the same pocket, in plain sight: walk to it, and the prompt offers.
    await walkTo(page, 470, 350);
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await expect(root.locator('.hwx-prompt')).toContainText(/Hold .+ to light the lamp/);
    // A tap lights nothing; a hold does.
    await tap(page, 'KeyE');
    expect(await lamps(page)).toBe('0/2');
    await page.keyboard.down('KeyE');
    await expect.poll(() => lamps(page), { timeout: 8000 }).toBe('1/2');
    await page.keyboard.up('KeyE');
    await shot(page, 'road-r8a/lamp-lit');
    // The hedge draws back and the way is plain walking.
    await walkTo(page, 760, 400, 40, 20_000);
    expect(await fact(page, 'tx')).toBeGreaterThan(700);
    await expect(root).not.toHaveAttribute('data-objective', 'lightWay');
  });

  test('the dark is cold: it bites after a few breaths, and a lit lamp ends it', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, url('dest=lowFens&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    // The first lamp is lit already, and you start in its light: no chill.
    expect(await lamps(page)).toBe('1/5');
    expect(await fact(page, 'chill')).toBe(0);
    const full = await fact(page, 'flame');
    // Out past its ring, and stand there.
    await walkTo(page, 830, 900);
    await expect.poll(() => fact(page, 'chill'), { timeout: 15_000 }).toBe(100);
    await expect(root.locator('.hwx-status[data-status="murk"]')).toBeVisible();
    await shot(page, 'road-r8a/murk-chill');
    // Then it bites: the flame falls, slowly, and nothing else is near to take it.
    await expect.poll(() => fact(page, 'flame'), { timeout: 15_000 }).toBeLessThan(full);
    expect(await fact(page, 'hollows')).toBe(0);
    // Back in the light the cold lifts, and the flame stays where the dark left it (the rules
    // stop the bite at a quarter: `traversal.test.ts`; a pack comes long before that here).
    await walkTo(page, 480, 760);
    await expect.poll(() => fact(page, 'chill'), { timeout: 15_000 }).toBe(0);
    await expect(root.locator('.hwx-status[data-status="murk"]')).toBeHidden();
    const left = await fact(page, 'flame');
    expect(left).toBeGreaterThan(full / 4);
    await expect(root).toHaveAttribute('data-status', 'active');
    await expect.poll(() => fact(page, 'chill')).toBe(0);
    expect(await fact(page, 'flame')).toBe(left);
  });

  test('the wave only pushes and soaks: no flame is lost to it', async ({ page }) => {
    test.setTimeout(60_000);
    await boot(page, url('dest=lowFens&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    // Into the first lock (500 to 1260), short of where the first pack wakes, and wait there.
    await walkTo(page, 640, 650);
    await expect(root.locator('.hwx-status[data-status="soaked"]')).toBeVisible({
      timeout: 20_000,
    });
    await shot(page, 'road-r8a/wave-soaked');
    expect(await fact(page, 'flame')).toBe(full);
    // It carried you the way you were going.
    expect(await fact(page, 'tx')).toBeGreaterThan(640);
  });
});

test.describe('expedition on a small phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('a Warden move’s answer names the button and stands clear of the controls', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await boot(page, url('dest=shalefall&stage=3&bot=1&seed=7'));
    const root = expedition(page);
    await page.waitForFunction(
      () => {
        const el = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
        const a = el?.dataset.answer ?? '';
        return a !== '' && el?.dataset.prompt === `expedition.answer.${a}`;
      },
      undefined,
      { timeout: 120_000, polling: 'raf' },
    );
    const prompt = root.locator('.hwx-prompt');
    await expect(prompt).toContainText('(Sidestep)');
    const hit = await page.evaluate(() => {
      const a = document.querySelector('.hwx-prompt')?.getBoundingClientRect();
      if (!a || a.width === 0) return ['no prompt'];
      const over: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>(
        '.hw-tb, .hw-touch-stick, .hwx-warden',
      )) {
        if (el.offsetParent === null) continue;
        const b = el.getBoundingClientRect();
        if (b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top)
          over.push(el.dataset.touch ?? el.className);
      }
      if (a.left < 0 || a.right > window.innerWidth || a.bottom > window.innerHeight)
        over.push('off the page');
      return over;
    });
    expect(hit).toEqual([]);
    await shot(page, 'wardens-r8-answer-667');
    // Its Hollow is in the duel on a phone too.
    await expect.poll(() => fact(page, 'caught'), { timeout: 200_000 }).toBeGreaterThan(0);
  });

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

  /**
   * Walk by the free stick (a thumb on the left of the glass, leant the way to go) through
   * each place in turn, by what the scene says of where the traveller stands.
   */
  async function thumbWalk(
    page: Page,
    way: readonly (readonly [number, number])[],
    near = 60,
    ms = 60_000,
  ): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const base = { x: 170, y: 210 };
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ id: 0, x, y }],
      });
    await send('touchStart', base.x, base.y);
    try {
      for (const [x, y] of way) {
        await expect(async () => {
          const dx = x - (await fact(page, 'tx'));
          const dy = y - (await fact(page, 'ty'));
          const d = Math.hypot(dx, dy);
          if (d > near) await send('touchMove', base.x + (dx / d) * 50, base.y + (dy / d) * 50);
          expect(d).toBeLessThanOrEqual(near);
        }).toPass({ timeout: ms, intervals: [50] });
      }
    } finally {
      await send('touchEnd');
      await cdp.detach();
    }
  }

  test('a lamp is lit by holding Use under the thumb, and the hedge opens', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, url('dest=greenwake&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-objective', 'lightWay');
    const overlay = page.locator('.tc-overlay');
    const use = overlay.locator('.hw-tb[data-touch="interact"]');
    await thumbWalk(page, [[470, 360]], 40);
    // At the lamp the Use button comes, and says what it does there.
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await expect(use).toBeVisible();
    await expect(use).toHaveAttribute('data-live', '');
    await shot(page, 'road-r8a/phone-lamp');
    const box = await use.boundingBox();
    if (!box) throw new Error('no Use button');
    const cdp = await page.context().newCDPSession(page);
    const at = { id: 3, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await expect(root).toHaveAttribute('data-stones', '1/2', { timeout: 8000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await shot(page, 'road-r8a/phone-lamp-lit');
    // Through where the hedge stood.
    await thumbWalk(page, [[780, 400]], 50, 20_000);
    await expect(root).not.toHaveAttribute('data-objective', 'lightWay');
  });

  test('the windy ledge is crossed by thumb with a full flame', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=highDraught&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    // Up to the ledge and along it, against three gusts, to its far end.
    await thumbWalk(page, [
      [700, 700],
      [760, 330],
      [1140, 310],
    ]);
    await shot(page, 'road-r8a/phone-ledge');
    await thumbWalk(page, [
      [1600, 310],
      [2080, 310],
    ]);
    expect(await fact(page, 'flame')).toBe(100);
    await expect(root).toHaveAttribute('data-status', 'active');
    // The arrow to the way on stands clear of every control the whole way.
    const hit = await page.evaluate(() => {
      const a = document.querySelector('.hwx-arrow')?.getBoundingClientRect();
      if (!a || a.width === 0) return [];
      const hit: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('.hw-tb, .hw-touch-stick')) {
        if (el.offsetParent === null) continue;
        const b = el.getBoundingClientRect();
        if (b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top)
          hit.push(el.dataset.touch ?? 'stick');
      }
      return hit;
    });
    expect(hit).toEqual([]);
  });
  test('a rod lamp is lit under the thumb and its bolt never cracks again', async ({ page }) => {
    test.setTimeout(120_000);
    // Each of slice C's glades opens on a phone with its first thing to read in view.
    for (const [dest, stage] of [
      ['stormfield', 1],
      ['ringworks', 1],
    ] as const) {
      await boot(page, url(`dest=${dest}&stage=${stage}&seed=3`));
      await expect(expedition(page)).toHaveAttribute('data-status', 'active');
      await shot(page, `road-r8c/phone-${dest}-${stage}-start`);
    }
    await boot(page, url('dest=stormfield&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    await expect(root).toHaveAttribute('data-stones', '0/10');
    const full = await fact(page, 'flame');
    // Down to the lamp at the foot of the first pair: it stands clear of the bolt's line.
    await thumbWalk(page, [
      [560, 1000],
      [650, 1216],
    ]);
    const overlay = page.locator('.tc-overlay');
    const use = overlay.locator('.hw-tb[data-touch="interact"]');
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await expect(use).toBeVisible();
    await shot(page, 'road-r8c/phone-rod-lamp');
    const box = await use.boundingBox();
    if (!box) throw new Error('no Use button');
    const cdp = await page.context().newCDPSession(page);
    const at = { id: 3, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await expect(root).toHaveAttribute('data-stones', '1/10', { timeout: 8000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    // Onto the line between the rods, and stand there past a whole beat: warm, not frost.
    await thumbWalk(page, [[760, 1000]], 30);
    await shot(page, 'road-r8c/phone-rod-earthed');
    await page.waitForTimeout(5000);
    expect(await fact(page, 'flame')).toBe(full);
    await expect(root).toHaveAttribute('data-attack', '');
  });
});

test.describe('storm and the hall', () => {
  test.beforeAll(async () => {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(join(SCREENS_DIR, 'road-r8c'), { recursive: true });
  });

  // Each glade, crossed by the bot through the same controls a player holds.
  const GLADES = [
    { dest: 'stormfield', stage: 1, lit: 5, goals: 3 },
    { dest: 'stormfield', stage: 2, lit: 0, goals: 2 },
    { dest: 'ringworks', stage: 1, lit: 6, goals: 5 },
  ] as const;
  for (const g of GLADES) {
    test(`${g.dest} glade ${g.stage} is crossed and its way leads on`, async ({ page }) => {
      test.setTimeout(240_000);
      await hurryBot(page, 3);
      await boot(page, url(`dest=${g.dest}&stage=${g.stage}&bot=1&seed=7`));
      const root = expedition(page);
      await expect(root).toHaveAttribute('data-bot', '1');
      await shot(page, `road-r8c/${g.dest}-${g.stage}-start`);
      const note = await watchRoute(page, 200_000);
      expect(note.status).toBe('cleared');
      expect(note.goals.length).toBeGreaterThanOrEqual(g.goals);
      expect(note.lit).toBeGreaterThanOrEqual(g.lit);
      expect(note.flameLow).toBeGreaterThan(0);
      await shot(page, `road-r8c/${g.dest}-${g.stage}-cleared`);
    });
  }

  test('a bolt shows where it will strike, takes 12 once, and says how to stop it', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=stormfield&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    // Short of the first pair, with nothing awake: the frost shows, cracks, and takes nothing.
    await walkTo(page, 620, 850);
    await expect(root).toHaveAttribute('data-attack', 'bolt', { timeout: 15_000 });
    await shot(page, 'road-r8c/bolt-warn');
    await expect(root).toHaveAttribute('data-attack', '', { timeout: 15_000 });
    expect(await fact(page, 'flame')).toBe(full);
    expect(await fact(page, 'hollows')).toBe(0);
    // Stand on the line: one crack takes twelve, and the page says what a bolt is.
    await walkTo(page, 760, 850, 20);
    await expect.poll(() => fact(page, 'flame'), { timeout: 20_000 }).toBe(full - 12);
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.bolt');
    await expect(root.locator('.hwx-prompt')).toContainText('rod lamp');
    await shot(page, 'road-r8c/bolt-hit');
  });

  test('lighting the lamp on a rod earths that pair for good', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=stormfield&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    expect(await lamps(page)).toBe('0/10');
    const full = await fact(page, 'flame');
    // Round to the lamp at the foot of the pair, off the bolt's line.
    await walkTo(page, 560, 1000);
    // The lamp stands at (760, 1216) and is offered within 150: 110 west of it, to within 20.
    // (To within the default 40 the walk could end 152 away, and did one time in ten.)
    await walkTo(page, 650, 1216, 20);
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await tap(page, 'KeyE');
    expect(await lamps(page)).toBe('0/10');
    await page.keyboard.down('KeyE');
    await expect.poll(() => lamps(page), { timeout: 8000 }).toBe('1/10');
    await page.keyboard.up('KeyE');
    await shot(page, 'road-r8c/rod-earthed');
    // Now the line is only ground: stand on it past a whole beat (4 s) and nothing comes.
    await walkTo(page, 760, 1000, 20);
    await page.waitForTimeout(5000);
    expect(await fact(page, 'flame')).toBe(full);
    await expect(root).toHaveAttribute('data-attack', '');
  });

  test('the moth takes wing after you, and a lit lamp keeps the dark off', async ({ page }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=stormfield&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    // The first lamp is lit and the moth is on it: it follows at once, and the page says so.
    expect(await lamps(page)).toBe('1/8');
    await expect(root).toHaveAttribute('data-stray', 'follow', { timeout: 15_000 });
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.moth');
    await expect(root.locator('.hwx-prompt')).toContainText('moth');
    await shot(page, 'road-r8c/moth-start');
    // On to the second lamp through the dark, and light it: the cold lifts there.
    await walkTo(page, 700, 960);
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await page.keyboard.down('KeyE');
    await expect.poll(() => lamps(page), { timeout: 8000 }).toBe('2/8');
    await page.keyboard.up('KeyE');
    await expect.poll(() => fact(page, 'chill'), { timeout: 15_000 }).toBe(0);
    expect(await fact(page, 'hollows')).toBe(0);
    await shot(page, 'road-r8c/moth-second-lamp');
  });

  test('ring stones lit out of turn go out and say the order; in turn they open the door', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await boot(page, url('dest=ringworks&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    // Down the windy passage (it only pushes) and into the second room, along its west wall.
    await walkTo(page, 640, 850, 40, 60_000);
    expect(await fact(page, 'flame')).toBe(full);
    await walkTo(page, 760, 1010);
    await walkTo(page, 780, 1100);
    await shot(page, 'road-r8c/ring-stones');
    // The stone with two pips, first: it will not stay lit, and the page says why.
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await page.keyboard.down('KeyE');
    await expect(root).toHaveAttribute('data-prompt', 'expedition.order.wrong', {
      timeout: 8000,
    });
    await page.keyboard.up('KeyE');
    await expect(root.locator('.hwx-prompt')).toContainText('in order');
    expect(await lamps(page)).toBe('0/8');
    await shot(page, 'road-r8c/ring-wrong');
    // One pip, two pips, three: round by the walls, clear of the pack asleep in the middle.
    const light = async (x: number, y: number, want: string) => {
      await walkTo(page, x, y);
      await expect(root).toHaveAttribute('data-prompt', 'light');
      await page.keyboard.down('KeyE');
      await expect.poll(() => lamps(page), { timeout: 8000 }).toBe(want);
      await page.keyboard.up('KeyE');
    };
    await walkTo(page, 735, 520, 40);
    await light(1140, 520, '1/8');
    await walkTo(page, 735, 520, 40);
    await light(735, 1100, '2/8');
    await shot(page, 'road-r8c/ring-two-lit');
    await light(735, 620, '3/8');
    await shot(page, 'road-r8c/ring-door-open');
    // The door is open: walk through it, into the dark room beyond.
    await walkTo(page, 1000, 850);
    await walkTo(page, 1460, 850, 50);
    expect(await fact(page, 'tx')).toBeGreaterThan(1400);
  });
});

test.describe('stone and fire', () => {
  test.beforeAll(async () => {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(join(SCREENS_DIR, 'road-r8b'), { recursive: true });
  });

  // Each glade, crossed by the bot through the same controls a player holds.
  const GLADES = [
    { dest: 'shalefall', stage: 1, lit: 0, goals: 2 },
    { dest: 'shalefall', stage: 2, lit: 0, goals: 1 },
    { dest: 'cinderSteps', stage: 1, lit: 0, goals: 2 },
    { dest: 'cinderSteps', stage: 2, lit: 2, goals: 2 },
  ] as const;
  for (const g of GLADES) {
    test(`${g.dest} glade ${g.stage} is crossed and its way leads on`, async ({ page }) => {
      test.setTimeout(240_000);
      await hurryBot(page, 3);
      await boot(page, url(`dest=${g.dest}&stage=${g.stage}&bot=1&seed=7`));
      const root = expedition(page);
      await expect(root).toHaveAttribute('data-bot', '1');
      await shot(page, `road-r8b/${g.dest}-${g.stage}-start`);
      const note = await watchRoute(page, 200_000);
      expect(note.status).toBe('cleared');
      expect(note.goals.length).toBeGreaterThanOrEqual(g.goals);
      expect(note.lit).toBeGreaterThanOrEqual(g.lit);
      expect(note.flameLow).toBeGreaterThan(0);
      await shot(page, `road-r8b/${g.dest}-${g.stage}-cleared`);
    });
  }

  test('Shalefall: a stone falls in its frost ring, takes 10 there and nothing beside it', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=shalefall&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    // Beside the first fall spot (700, 1600; 115 wide), on the way: it is watched, not felt.
    await walkTo(page, 470, 1740);
    await expect(root).toHaveAttribute('data-attack', 'boulder', { timeout: 15_000 });
    await shot(page, 'road-r8b/stone-beside');
    expect(await fact(page, 'flame')).toBe(full);
    expect(await fact(page, 'hollows')).toBe(0);
    // In the ring: the next stone takes ten, once, and the page says what it was.
    await walkTo(page, 700, 1600, 25);
    await expect.poll(() => fact(page, 'flame'), { timeout: 20_000 }).toBe(full - 10);
    await expect(root).toHaveAttribute('data-prompt', 'expedition.hurt.boulder');
    await shot(page, 'road-r8b/stone-hit');
  });

  test('Shalefall: the slide warns, comes down the gully, and passes an alcove by', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=shalefall&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    // Nothing here is broken to win: the glade says where to get to.
    await expect(root).toHaveAttribute('data-reach', '1');
    await expect(root.locator('.hw-objective')).toContainText('Reach the bottom');
    const full = await fact(page, 'flame');
    await walkTo(page, 770, 550);
    await expect(root).toHaveAttribute('data-front', /warn|start/);
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.slide');
    await expect(root.locator('.hwx-prompt')).toContainText('gold doorway');
    await shot(page, 'road-r8b/slide-warn');
    // Into the first alcove (940 to 1260, above the gully), and let it go by.
    await walkTo(page, 1100, 440, 50);
    await shot(page, 'road-r8b/slide-coming');
    await walkTo(page, 1100, 150, 50);
    await shot(page, 'road-r8b/slide-alcove');
    await expect(root).toHaveAttribute('data-front', 'settle', { timeout: 60_000 });
    expect(await fact(page, 'flame')).toBe(full);
    await expect(root).toHaveAttribute('data-status', 'active');
    await shot(page, 'road-r8b/slide-settled');
  });

  test('Shalefall: caught in the gully, the slide takes flame and carries you on down', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=shalefall&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    await walkTo(page, 770, 550);
    // Stand still in its way.
    await expect(root).toHaveAttribute('data-front', 'catch', { timeout: 30_000 });
    await expect.poll(() => fact(page, 'flame')).toBeLessThanOrEqual(full - 12);
    await expect.poll(() => fact(page, 'tx')).toBeGreaterThan(950);
    await expect(root).toHaveAttribute('data-status', 'active');
    await shot(page, 'road-r8b/slide-caught');
  });

  test('Cinder Steps: a vent hisses, burns on its beat, and says to cross while it rests', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, url('dest=cinderSteps&stage=1&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    const full = await fact(page, 'flame');
    // Short of the first vent (540 to 780 along the stair): its frost shows and takes nothing.
    await walkTo(page, 430, 1550);
    await expect(root).toHaveAttribute('data-attack', 'boulder', { timeout: 15_000 });
    await shot(page, 'road-r8b/vent-beside');
    expect(await fact(page, 'flame')).toBe(full);
    expect(await fact(page, 'hollows')).toBe(0);
    // Standing on the grate through a breath costs flame, and the page says what a vent is.
    await walkTo(page, 660, 1550, 25);
    await expect.poll(() => fact(page, 'flame'), { timeout: 20_000 }).toBeLessThan(full);
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.vent', {
      timeout: 20_000,
    });
    await expect(root.locator('.hwx-prompt')).toContainText('Cross while it rests');
    await shot(page, 'road-r8b/vent-burning');
  });

  test('Cinder Steps: the kiln breath burns, banking it at its foot stops it and opens the lane', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await boot(page, url('dest=cinderSteps&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    expect(await lamps(page)).toBe('0/3');
    const full = await fact(page, 'flame');
    await shot(page, 'road-r8b/kiln-start');
    expect(await fact(page, 'flame')).toBe(full);
    // In its reach (440 from the kiln at 560, 600): the breath comes round and burns.
    await walkTo(page, 330, 600, 30);
    await expect.poll(() => fact(page, 'flame'), { timeout: 30_000 }).toBeLessThan(full);
    await expect(root).toHaveAttribute('data-prompt', 'expedition.lesson.kiln');
    await shot(page, 'road-r8b/kiln-breath');
    // Round to the lamp at its foot, and hold Use while the breath is elsewhere.
    await walkTo(page, 420, 760, 40);
    await walkTo(page, 560, 770, 30);
    // At its plate the offer is the kiln's own, not a lamp's (once the lesson has had its say).
    await expect(root).toHaveAttribute('data-prompt', 'bank', { timeout: 20_000 });
    await expect(root.locator('.hwx-prompt')).toContainText('to bank the kiln');
    await shot(page, 'road-polish-r8/kiln-plate');
    await expect(async () => {
      await page.keyboard.down('KeyE');
      try {
        await expect.poll(() => lamps(page), { timeout: 3000 }).toBe('1/3');
      } finally {
        await page.keyboard.up('KeyE');
      }
    }).toPass({ timeout: 60_000 });
    await shot(page, 'road-r8b/kiln-banked');
    // Banked for good: in front of it for a whole turn (8 s), nothing is lost.
    const left = await fact(page, 'flame');
    await walkTo(page, 760, 700, 30);
    await page.waitForTimeout(8500);
    expect(await fact(page, 'flame')).toBe(left);
    // And the lane it shut stands open: walk into where its hedge was.
    await walkTo(page, 1000, 750, 40);
    await walkTo(page, 1130, 750, 30, 20_000);
  });
});

test.describe('stone and fire on a small phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('a kiln is banked by holding Use under the thumb', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page, url('dest=cinderSteps&stage=2&seed=3'));
    const root = expedition(page);
    await expect(root).toHaveAttribute('data-status', 'active');
    expect(await lamps(page)).toBe('0/3');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', id = 0, x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ id, x, y }],
      });
    // The stick under the left thumb: round the yard to the lamp at the kiln's foot.
    const base = { x: 170, y: 210 };
    await touch('touchStart', 0, base.x, base.y);
    for (const [x, y] of [
      [300, 860],
      [560, 770],
    ] as const) {
      await expect(async () => {
        const dx = x - (await fact(page, 'tx'));
        const dy = y - (await fact(page, 'ty'));
        const d = Math.hypot(dx, dy);
        if (d > 40) await touch('touchMove', 0, base.x + (dx / d) * 50, base.y + (dy / d) * 50);
        expect(d).toBeLessThanOrEqual(40);
      }).toPass({ timeout: 60_000, intervals: [50] });
    }
    await touch('touchEnd');
    const use = page.locator('.tc-overlay .hw-tb[data-touch="interact"]');
    await expect(use).toBeVisible();
    await shot(page, 'road-r8b/phone-kiln');
    const box = await use.boundingBox();
    if (!box) throw new Error('no Use button');
    await expect(async () => {
      await touch('touchStart', 3, box.x + box.width / 2, box.y + box.height / 2);
      try {
        await expect.poll(() => lamps(page), { timeout: 3000 }).toBe('1/3');
      } finally {
        await touch('touchEnd');
      }
    }).toPass({ timeout: 60_000 });
    await shot(page, 'road-r8b/phone-kiln-banked');
    await expect(root).toHaveAttribute('data-status', 'active');
  });
});
