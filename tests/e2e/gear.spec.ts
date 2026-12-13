/**
 * Gear and the bench (craft-r7, D-049.5, D-050): start a piece and leave, come home to it, see
 * it handed over, and read what you carry at a glance.
 *
 *   keys, 1280×720   the opening's staff step, the road, the homecoming, the reveal, the panel
 *   keys, 1280×720   the second piece (the pack): the chip, the panel row, the reveal
 *   touch, 667×375   the same bench by thumb: hold Use to start, tap to look, the reveal
 *   both sizes       the gear panel with a piece in every state fits the screen
 *
 * Dev server (the road is ended through the flow, and the touch test sets the hearth up).
 * Moments are kept here (`takeMoments: false`): this spec is the one that reads them.
 */
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { CDPSession, Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  action,
  boot,
  DEV_URL,
  panel,
  SCREENS_DIR,
  screen,
  shot,
  skipTutorial,
  startStory,
} from './helpers';
import { clearStage, closeHomecoming, finishBefriend, readChapter } from './journey-steps';
import { hearthFact, hearthPoint, playFirstVisit } from './play-steps';

test.use({ takeMoments: false });

const hud = (page: Page): Locator => screen(page, 'hearth');
const chip = (page: Page): Locator => hud(page).locator('.hw-gearchip');
const moment = (page: Page, kind: string): Locator =>
  page.locator(`.hw-moment[data-kind="${kind}"]`);
const gearPanel = (page: Page): Locator => panel(page, 'hw-gear-panel');
const row = (page: Page, gear: string): Locator =>
  gearPanel(page).locator(`.hw-gear-row[data-gear-row="${gear}"]`);
const pic = (name: string): string => `craft-r7/${name}`;

interface Hook {
  state(): {
    time: number;
    stock: Record<string, number>;
    pack: { berries: number };
    gear: Record<string, number>;
    gearShown?: Record<string, number>;
    gearQueue: { gear: string; toLevel: number; progress: number }[];
    buildings: { kind: string; built: boolean; x: number; y: number; level: number }[];
  };
  changed(): void;
  panels: { gear(): void };
  scene: { hero: { x: number; y: number } };
}

/** Where a picture of the reveal in flight goes (no wait: `shot` settles first). */
async function revealShot(name: string): Promise<string> {
  mkdirSync(join(SCREENS_DIR, 'craft-r7'), { recursive: true });
  return join(SCREENS_DIR, `${pic(name)}.png`);
}

/** Take the moment on screen with its own button, once it can be taken. */
async function take(page: Page, kind: string): Promise<void> {
  const m = moment(page, kind);
  await expect(m).toHaveAttribute('data-armed', '');
  await m.locator('[data-role="take"]').click();
  await expect(m).toHaveCount(0);
}

/** The whole of an element is on the screen. */
async function expectOnScreen(page: Page, el: Locator): Promise<void> {
  const view = page.viewportSize();
  if (!view) throw new Error('no viewport');
  await expect
    .poll(async () => {
      const b = await el.boundingBox();
      return (
        b !== null &&
        b.x >= 0 &&
        b.y >= 0 &&
        b.x + b.width <= view.width + 0.5 &&
        b.y + b.height <= view.height + 0.5
      );
    })
    .toBe(true);
}

/** Stand the traveller just in front of the store's workbench (dev hook). */
async function standAtBench(page: Page): Promise<void> {
  await page.evaluate(() => {
    const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
    const store = hook.state().buildings.find((b) => b.kind === 'storeShelf');
    if (!store) throw new Error('no store');
    // The workbench stands to the right of the store's front (scenes/hearth/gear/bench.ts).
    hook.scene.hero.x = (store.x + 1) * 150 + 100;
    hook.scene.hero.y = (store.y + 2) * 150 + 30;
  });
}

test.describe('gear and the bench', () => {
  test('keys: bind the staff in the opening, leave, and come home to it', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page, DEV_URL);
    await startStory(page);

    await playFirstVisit(page, async (name) => {
      if (name === 'staff-wood') {
        // The chip asks for the wood and counts it; the marker stands on a tree.
        await expect(hud(page).locator('.hw-objective')).toContainText('wood');
        expect(await hearthPoint(page, 'goal')).not.toBeNull();
        await shot(page, pic('keys-01-wood'));
      } else if (name === 'staff-bench') {
        // At the workbench: the prompt says to hold, and the line above it what it takes.
        await expect(hud(page).locator('.hw-objective')).toContainText('workbench');
        await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Hold');
        await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('bound staff');
        await expect(hud(page).getByText('It takes 6 wood')).toBeVisible();
        // The marker and the prompt agree: the marker stands at the bench in reach.
        const goal = await hearthPoint(page, 'goal');
        const hero = await hearthPoint(page, 'hero');
        expect(goal && hero && Math.hypot(goal[0] - hero[0], goal[1] - hero[1])).toBeLessThan(140);
        await shot(page, pic('keys-02-bench'));
      } else if (name === 'staff-started') {
        // Started: the wood is paid, and the hearth says what is being made and when.
        await expect(chip(page)).toBeVisible();
        await expect(chip(page)).toContainText('Bound staff');
        await expect(chip(page)).toContainText('when you come home');
        expect(
          await page.evaluate(() => {
            const s = (window as unknown as { __hwHearth: Hook }).__hwHearth.state();
            return [s.gearQueue.length, s.gearQueue[0]?.gear, s.gear.staff];
          }),
        ).toEqual([1, 'staff', 0]);
        await shot(page, pic('keys-03-started'));
      }
    });

    // The map is open: walk the High Draught through (the road itself is other specs').
    await action(page, 'place-highDraught').click();
    await action(page, 'embark-highDraught').click();
    await readChapter(page, 'chapter.highDraught');
    for (let stage = 1; stage <= 3; stage++) await clearStage(page, stage);
    await finishBefriend(page);
    await closeHomecoming(page, 'highDraught');
    await expect(hud(page)).toBeVisible();

    // Home. First the keeper, then the staff the bench finished: each waits to be taken.
    await expect(moment(page, 'keeper')).toBeVisible();
    await expect(moment(page, 'keeper')).toContainText('Twigjack');
    await expect(moment(page, 'gear')).toHaveCount(0);
    await expect(moment(page, 'keeper')).toHaveAttribute('data-armed', '');
    await shot(page, pic('keys-04-keeper'));
    await take(page, 'keeper');

    const won = moment(page, 'gear');
    await expect(won).toBeVisible();
    await expect(won.locator('.hw-moment-title')).toHaveText('Bound staff');
    await expect(won.locator('.hw-moment-changes')).toContainText('14');
    await expect(won.locator('.hw-moment-changes')).toContainText('was 12');
    await expect(won.locator('.hw-moment-pic canvas')).toBeVisible();
    await expect(won).toHaveAttribute('data-armed', '');
    await shot(page, pic('keys-05-staff'));
    await take(page, 'gear');
    await expect(page.locator('.hw-moment')).toHaveCount(0);

    // It counted the moment it was done, and it is not shown twice.
    expect(
      await page.evaluate(
        () => (window as unknown as { __hwHearth: Hook }).__hwHearth.state().gear.staff,
      ),
    ).toBe(1);
    expect(
      await page.evaluate(
        () => (window as unknown as { __hwHearth: Hook }).__hwHearth.state().gearShown?.staff,
      ),
    ).toBe(1);
    await expect(chip(page)).toBeHidden();
    await shot(page, pic('keys-06-home'));

    // The gear panel: what is worn, and what each piece would become.
    await page.evaluate(() => (window as unknown as { __hwHearth: Hook }).__hwHearth.panels.gear());
    await expect(gearPanel(page)).toBeVisible();
    await expectOnScreen(page, gearPanel(page));
    await expect(row(page, 'staff')).toContainText('Bound staff');
    await expect(row(page, 'staff')).toContainText('14');
    for (const gear of ['staff', 'cloak', 'pack']) await expect(row(page, gear)).toBeVisible();
    await shot(page, pic('keys-07-panel'));
  });

  test('the second piece: the chip says when, the panel says who, and it is handed over', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    // A later day: Twigjack is home, the staff is bound, the store has grown.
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
    await page.evaluate(() => {
      const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
      const s = hook.state();
      s.gear.staff = 1;
      if (s.gearShown) s.gearShown.staff = 1;
      const store = s.buildings.find((b) => b.kind === 'storeShelf');
      if (store) store.level = 2;
      s.stock.wood = 8;
      s.stock.fibre = 6;
      hook.changed();
    });
    await expect(page.locator('.hw-moment')).toHaveCount(0);

    await standAtBench(page);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'bench-start');
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('roomy pack');
    await expect(hud(page).getByText('It takes 8 wood and 6 fibre')).toBeVisible();
    await shot(page, pic('second-01-bench'));
    await page.keyboard.down('e');
    await expect(hud(page)).toHaveAttribute('data-prompt', 'bench-making');
    await page.keyboard.up('e');

    // Always on screen while it is made: what, and when. Never seconds.
    await expect(chip(page)).toHaveAttribute('data-gear-making', 'pack');
    await expect(chip(page)).toContainText('Roomy pack: ready');
    await expect(chip(page)).not.toContainText('second');
    await shot(page, pic('second-02-making'));

    await page.evaluate(() => (window as unknown as { __hwHearth: Hook }).__hwHearth.panels.gear());
    await expect(row(page, 'pack')).toHaveAttribute('data-state', 'making');
    await expect(row(page, 'pack').locator('[data-role="state"]')).toContainText('Ready');
    await expect(row(page, 'staff')).toContainText('Bound staff');
    await shot(page, pic('second-03-panel'));

    await gearPanel(page).locator('[data-action="close"]').click();
    await expect(gearPanel(page)).toHaveCount(0);

    // The bench finishes on its own (hurried here): the pack counts and is handed over.
    await page.evaluate(() => {
      const job = (window as unknown as { __hwHearth: Hook }).__hwHearth.state().gearQueue[0];
      if (job) job.progress = 44.5;
    });
    await expect(hud(page)).toHaveAttribute('data-wearing', '1,0,0');
    const won = moment(page, 'gear');
    await expect(won).toBeVisible();
    await expect(won.locator('.hw-moment-title')).toHaveText('Roomy pack');
    // The reveal plays by itself: the piece arrives, a burst, and the traveller puts it on.
    const reveal = won.locator('.hw-moment-pic canvas');
    await expect(reveal).toHaveAttribute('data-reveal', /arrive|burst|wear|worn/);
    await page.screenshot({ path: await revealShot('second-04a-reveal-early') });
    await expect(reveal).toHaveAttribute('data-reveal', /wear|worn/);
    await page.screenshot({ path: await revealShot('second-04b-reveal-wear') });
    await expect(reveal).toHaveAttribute('data-reveal', 'worn');
    await expect(won).toHaveAttribute('data-armed', '');
    await expect(won.locator('.hw-moment-changes')).toContainText('6');
    await expect(won.locator('.hw-moment-changes')).toContainText('was 4');
    await shot(page, pic('second-04-pack'));
    await take(page, 'gear');
    await expect(chip(page)).toBeHidden();
    // Handed over: the traveller in the world wears it from now on.
    await expect(hud(page)).toHaveAttribute('data-wearing', '1,0,1');
    await shot(page, pic('second-04c-wearing'));

    await page.evaluate(() => (window as unknown as { __hwHearth: Hook }).__hwHearth.panels.gear());
    await expect(row(page, 'pack')).toContainText('Pack holds 6');
    await shot(page, pic('second-05-panel'));
  });

  test.describe('touch, 667×375', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

    test('hold Use to start, tap to look, and the piece is handed over', async ({ page }) => {
      test.setTimeout(90_000);
      await boot(page, DEV_URL);
      await action(page, 'new-story').tap();
      await action(page, 'skip-story').tap();
      await skipTutorial(page);
      await expect(hud(page)).toHaveAttribute('data-lit', '1');
      await page.evaluate(() => {
        const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
        hook.state().stock.wood = 10;
        hook.state().pack.berries = 4;
        hook.changed();
      });
      // The chip leads to the workbench, in words a thumb can act on.
      await expect(hud(page)).toHaveAttribute('data-step', 'makeGear');
      await expect(hud(page).locator('.hw-objective')).toContainText('workbench');
      await standAtBench(page);
      await expect(hud(page)).toHaveAttribute('data-prompt', 'bench-start');
      const use = page.locator('.hw-tb[data-touch="interact"]');
      await expect(use).toBeVisible();
      await shot(page, pic('touch-01-bench'));

      // A thumb held on Use for a second starts it.
      const cdp: CDPSession = await page.context().newCDPSession(page);
      const box = await use.boundingBox();
      if (!box) throw new Error('no Use button');
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ id: 1, ...at }],
      });
      await expect(hud(page)).toHaveAttribute('data-prompt', 'bench-making');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(chip(page)).toBeVisible();
      await expect(chip(page)).toContainText('Bound staff');
      await expectOnScreen(page, chip(page));
      expect(
        await page.evaluate(
          () => (window as unknown as { __hwHearth: Hook }).__hwHearth.state().stock.wood,
        ),
      ).toBe(4);
      await shot(page, pic('touch-02-making'));

      // A tap looks: the panel fits the phone, and the staff's row says it is being made.
      const t = Date.now() / 1000;
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ id: 1, ...at }],
        timestamp: t,
      });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
        timestamp: t + 0.08,
      });
      await expect(gearPanel(page)).toBeVisible();
      await expectOnScreen(page, gearPanel(page));
      await expect(row(page, 'staff')).toHaveAttribute('data-state', 'making');
      for (const gear of ['staff', 'cloak', 'pack']) await expect(row(page, gear)).toBeVisible();
      await shot(page, pic('touch-03-panel'));
      await gearPanel(page).locator('[data-action="close"]').tap();
      await expect(gearPanel(page)).toHaveCount(0);

      // The bench finishes on its own (hurried here): the staff is handed over, once.
      await page.evaluate(() => {
        const job = (window as unknown as { __hwHearth: Hook }).__hwHearth.state().gearQueue[0];
        if (job) job.progress = 59.5;
      });
      const won = moment(page, 'gear');
      await expect(won).toBeVisible();
      await expect(won.locator('.hw-moment-title')).toHaveText('Bound staff');
      await expectOnScreen(page, won.locator('.hw-moment-stage'));
      await expect(won).toHaveAttribute('data-armed', '');
      await expect(won.locator('.hw-moment-changes')).toContainText('14');
      await shot(page, pic('touch-04-staff'));
      await won.locator('[data-role="take"]').tap();
      await expect(page.locator('.hw-moment')).toHaveCount(0);
      await expect(chip(page)).toBeHidden();
      expect(await hearthFact(page, 'prompt')).toBe('bench');
    });
  });

  for (const size of [
    { name: '1280x720', width: 1280, height: 720, touch: false },
    { name: '667x375', width: 667, height: 375, touch: true },
  ]) {
    test.describe(`the gear panel at ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        hasTouch: size.touch,
        isMobile: size.touch,
      });

      test('every piece, whatever its state, fits and says what is next', async ({ page }) => {
        await boot(page, DEV_URL);
        await action(page, 'new-story').click();
        await action(page, 'skip-story').click();
        await skipTutorial(page);
        await expect(hud(page)).toHaveAttribute('data-lit', '1');
        // A staff that can be started, a cloak with no bench yet, a pack that waits on the store.
        await page.evaluate(() => {
          const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
          const s = hook.state();
          s.stock.wood = 10;
          hook.changed();
          hook.panels.gear();
        });
        await expect(gearPanel(page)).toBeVisible();
        await expectOnScreen(page, gearPanel(page));
        await expect(row(page, 'staff')).toHaveAttribute('data-state', 'can');
        await expect(row(page, 'staff')).toContainText('12');
        await expect(row(page, 'staff')).toContainText('14');
        await expect(row(page, 'cloak')).toHaveAttribute('data-state', 'locked');
        await expect(row(page, 'pack')).toHaveAttribute('data-state', 'locked');
        // Every row is whole and above the panel's pinned foot: nothing to scroll for.
        const foot = await gearPanel(page).locator('.hw-row[data-hw-foot]').boundingBox();
        for (const gear of ['staff', 'cloak', 'pack']) {
          await expect(row(page, gear)).toBeVisible();
          await expectOnScreen(page, row(page, gear));
          const box = await row(page, gear).boundingBox();
          expect(box && foot && box.y + box.height <= foot.y, `${gear} row above Close`).toBe(true);
        }
        await shot(page, pic(`panel-${size.name}-first`));
        await expect(page.locator('.tc-panel[data-more]')).toHaveCount(0);

        // One press starts it from the panel too; the row turns to what is being made.
        await action(page, 'gear-staff').click();
        await expect(row(page, 'staff')).toHaveAttribute('data-state', 'making');
        await expect(chip(page)).toHaveAttribute('data-gear-making', 'staff');
        await shot(page, pic(`panel-${size.name}-making`));
        await expect(row(page, 'staff')).toContainText('The bench is working');
        await expect(page.locator('.tc-panel[data-more]')).toHaveCount(0);
      });
    });
  }

  for (const size of [
    { name: '1280x720', width: 1280, height: 720, touch: false },
    { name: '667x375', width: 667, height: 375, touch: true },
  ]) {
    test.describe(`the traveller's look at ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        hasTouch: size.touch,
        isMobile: size.touch,
      });

      test('every level of staff, cloak and pack is worn in the world', async ({ page }) => {
        test.setTimeout(120_000);
        await boot(page, DEV_URL);
        await action(page, 'new-story').click();
        await action(page, 'skip-story').click();
        await skipTutorial(page);
        await expect(hud(page)).toHaveAttribute('data-lit', '1');
        await expect(hud(page)).toHaveAttribute('data-wearing', '0,0,0');

        /** The traveller as drawn on the game canvas: a hash of the pixels around them. */
        const seen = new Map<string, string>();
        const looks: [string, number, number, number][] = [
          ['staff-0', 0, 0, 0],
          ['staff-1', 1, 0, 0],
          ['staff-2', 2, 0, 0],
          ['staff-3', 3, 0, 0],
          ['cloak-1', 0, 1, 0],
          ['cloak-2', 0, 2, 0],
          ['cloak-3', 0, 3, 0],
          ['pack-1', 0, 0, 1],
          ['pack-2', 0, 0, 2],
          ['all-top', 3, 3, 2],
        ];
        for (const [name, staff, cloak, pack] of looks) {
          await page.evaluate(
            ([st, cl, pk]) => {
              const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
              const s = hook.state();
              s.gear = { staff: st, cloak: cl, pack: pk };
              s.gearShown = { staff: st, cloak: cl, pack: pk };
              hook.changed();
            },
            [staff, cloak, pack] as const,
          );
          await expect(hud(page)).toHaveAttribute('data-wearing', `${staff},${cloak},${pack}`);
          // The gear page draws the same traveller.
          const path = await shot(page, pic(`look-${size.name}-${name}`));
          // The camera keeps the traveller at the middle of the screen: a close look at them.
          const r = size.width / 1280;
          const clip = {
            x: size.width / 2 - 130 * r,
            y: size.height * 0.47 - 150 * r,
            width: 260 * r,
            height: 260 * r,
          };
          const png = await page.screenshot({
            path: path.replace(/\.png$/, '-close.png'),
            clip,
          });
          const key = createHash('sha1').update(png).digest('hex');
          expect(seen.get(key), `${name} looks like ${seen.get(key)}`).toBeUndefined();
          seen.set(key, name);
        }
        expect(seen.size).toBe(looks.length);
      });
    });
  }
});
