/**
 * The hearth, played with real keys: the first visit from the title to the road, then a later
 * day at home: set a plan down and raise it, give a keeper a job, choose what to carry, rest
 * until morning, and open the map. Then the loop itself: gathering as one gesture, berries
 * packed before the road, and a next thing to do while work is under way.
 *
 * The scene publishes where things are on its HUD root (`data-hero`, `data-goal`, `data-step`,
 * `data-prompt`, …), so the walking here is a closed loop on what a player would see.
 */
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { GATHER } from '../../games/hearthwild/content/gather';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, readStory, SCREENS_DIR, screen, shot, tap } from './helpers';
import { bindFirstStaff, holdKey } from './play-steps';

const hud = (page: Page): Locator => screen(page, 'hearth');
const mapScene = (page: Page): Locator =>
  page.locator('.hw-screen[data-screen="map"], .hw-screen[data-stub="map"]');

async function data(page: Page, key: string): Promise<string> {
  return (await hud(page).getAttribute(`data-${key}`)) ?? '';
}

async function point(page: Page, key: string): Promise<[number, number] | null> {
  const raw = await data(page, key);
  if (!raw) return null;
  const [x, y] = raw.split(',').map(Number);
  return [x ?? 0, y ?? 0];
}

const KEYS = ['w', 'a', 's', 'd'] as const;

/**
 * Walk toward a point (or the objective's gold marker) until `done` says so. Steers by the
 * hero's published position, eight ways, the way a hand on WASD does.
 */
async function walk(
  page: Page,
  target: [number, number] | 'goal' | (() => Promise<[number, number]>),
  done: () => Promise<boolean>,
  seconds = 14,
): Promise<void> {
  const held = new Set<string>();
  const set = async (key: string, on: boolean): Promise<void> => {
    if (on === held.has(key)) return;
    if (on) {
      held.add(key);
      await page.keyboard.down(key);
    } else {
      held.delete(key);
      await page.keyboard.up(key);
    }
  };
  const until = Date.now() + seconds * 1000;
  let last = '';
  let stuckSince = 0;
  let aroundUntil = 0;
  try {
    while (Date.now() < until) {
      if (await done()) return;
      const hero = await point(page, 'hero');
      const to =
        target === 'goal'
          ? await point(page, 'goal')
          : typeof target === 'function'
            ? await target()
            : target;
      if (hero && to) {
        const dx = to[0] - hero[0];
        const dy = to[1] - hero[1];
        // Something solid in the way (a nest, a bush): step round it, as a player would.
        const now = Date.now();
        const at = `${hero[0]},${hero[1]}`;
        if (at !== last) {
          last = at;
          stuckSince = now;
        } else if (held.size > 0 && now - stuckSince > 500 && now > aroundUntil) {
          aroundUntil = now + 700;
        }
        if (now < aroundUntil) {
          const sideways = Math.abs(dy) >= Math.abs(dx);
          await set('d', sideways);
          await set('a', false);
          await set('s', !sideways);
          await set('w', false);
        } else {
          await set('d', dx > 45);
          await set('a', dx < -45);
          await set('s', dy > 45);
          await set('w', dy < -45);
        }
      }
      await page.waitForTimeout(60);
    }
  } finally {
    for (const key of KEYS) await set(key, false);
  }
  const where = `hero ${await data(page, 'hero')}, prompt "${await data(page, 'prompt')}"`;
  const to = typeof target === 'function' ? 'a moving thing' : String(target);
  expect(await done(), `walked to ${to} in ${seconds}s (${where})`).toBe(true);
}

const promptIs =
  (page: Page, kind: string): (() => Promise<boolean>) =>
  async () =>
    (await data(page, 'prompt')) === kind;

const near =
  (page: Page, x: number, y: number, r: number): (() => Promise<boolean>) =>
  async () => {
    const hero = await point(page, 'hero');
    return hero !== null && Math.hypot(hero[0] - x, hero[1] - y) < r;
  };

/** A later day: the first visit done, Twigjack home. Dev build (`?scene=hearth`). */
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
  await expect(hud(page)).toBeVisible();
  await expect(hud(page)).toHaveAttribute('data-lit', '1');
  await page.evaluate(() => {
    const w = window as unknown as { hook: () => unknown; __hwHearth: unknown };
    w.hook = () => w.__hwHearth;
  });
}

interface HearthPeek {
  day: number;
  time: number;
  buildings: { kind: string; built: boolean }[];
  keepers: { id: string; pin: string | null }[];
  loadout: (string | null)[];
}

/** Read the live hearth state (dev build only). */
async function peek(page: Page): Promise<HearthPeek> {
  return page.evaluate(() => {
    const hook = (window as unknown as { __hwHearth: { state(): HearthPeek } }).__hwHearth;
    const s = hook.state();
    return {
      day: s.day,
      time: s.time,
      buildings: s.buildings.map((b) => ({ kind: b.kind, built: b.built })),
      keepers: s.keepers.map((k) => ({ id: k.id, pin: k.pin })),
      loadout: [...s.loadout],
    };
  });
}

interface HearthHook {
  state(): {
    time: number;
    pack: { berries: number; tonics: number };
    stock: Record<string, number>;
    nodes: { res: string; amount: number }[];
    buildings: { kind: string; built: boolean }[];
    loadout: (string | null)[];
    keepers: { fed: boolean }[];
    hollow: { outcome: string; target: number } | null;
  };
  changed(): void;
  scene: {
    spots: { kind: string; id: number; x: number; y: number }[];
    spotN: number;
    hero: { x: number; y: number };
    bodies: { x: number; y: number }[];
    foe: { x: number; y: number; on: boolean; broken: number };
    faceX: number;
    faceY: number;
  };
}

/** The dev hook, inside page.evaluate (`laterDay` puts it on the page). */
declare function hook(): HearthHook;

/** Set the pack and the store (dev build only), the way a morning might find them. */
async function stockUp(
  page: Page,
  pack: number,
  stock: Record<string, number>,
  carry = false,
): Promise<void> {
  await page.evaluate(
    ([pack, stock, carry]) => {
      const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
      const s = hook.state();
      s.pack.berries = pack as number;
      Object.assign(s.stock, stock);
      if (carry) s.loadout[0] = 'galeStep';
      hook.changed();
    },
    [pack, stock, carry] as const,
  );
}

/** Where the nearest full node of a kind stands. */
async function nodeAt(page: Page, res: string): Promise<[number, number]> {
  return page.evaluate((res) => {
    const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
    const s = hook.state();
    const spots = hook.scene.spots.slice(0, hook.scene.spotN);
    let best: [number, number] = [0, 0];
    let bestD = Number.POSITIVE_INFINITY;
    for (const spot of spots) {
      if (spot.kind !== 'node') continue;
      const n = s.nodes[spot.id];
      if (!n || n.res !== res || n.amount < 1) continue;
      const d = Math.hypot(spot.x, spot.y);
      if (d < bestD) {
        bestD = d;
        best = [spot.x, spot.y];
      }
    }
    return best;
  }, res);
}

/** Start noting the highest the hold ring gets, as an eye on the prompt would. */
async function watchHold(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __peakHold: number; __holdWatch?: MutationObserver };
    const root = document.querySelector<HTMLElement>('.hw-screen[data-screen="hearth"]');
    w.__peakHold = 0;
    w.__holdWatch?.disconnect();
    if (!root) return;
    w.__holdWatch = new MutationObserver(() => {
      w.__peakHold = Math.max(w.__peakHold, Number(root.dataset.hold ?? 0));
    });
    w.__holdWatch.observe(root, { attributes: true, attributeFilter: ['data-hold'] });
  });
}

const peakHold = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __peakHold: number }).__peakHold);

/** Where a keeper stands right now. */
async function keeperAt(page: Page): Promise<[number, number]> {
  return page.evaluate(() => {
    const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
    const spot = hook.scene.spots.slice(0, hook.scene.spotN).find((s) => s.kind === 'keeper');
    return spot ? [spot.x, spot.y] : [0, 0];
  });
}

/** Where the store stands. */
async function storeAt(page: Page): Promise<[number, number]> {
  return page.evaluate(() => {
    const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
    const spot = hook.scene.spots.slice(0, hook.scene.spotN).find((s) => s.kind === 'store');
    return spot ? [spot.x, spot.y] : [0, 0];
  });
}

/** Start noting every prompt the traveller is shown from now on, in order. */
async function watchPrompt(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __prompts: string[]; __promptWatch?: MutationObserver };
    const root = document.querySelector<HTMLElement>('.hw-screen[data-screen="hearth"]');
    w.__prompts = [];
    w.__promptWatch?.disconnect();
    if (!root) return;
    w.__prompts.push(root.dataset.prompt ?? '');
    w.__promptWatch = new MutationObserver(() => {
      w.__prompts.push(root.dataset.prompt ?? '');
    });
    w.__promptWatch.observe(root, { attributes: true, attributeFilter: ['data-prompt'] });
  });
}

const promptsSeen = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __prompts: string[] }).__prompts);

const packChip = (page: Page): Locator => hud(page).locator('.hw-hearth-pack [data-berries]');
const lightPack = (page: Page): Locator => page.locator('.tc-panel.hw-confirm');

/** Wait for a step; a keeper's word in the ledger may come first, so read it as a player would. */
async function settle(page: Page, step: string): Promise<void> {
  await expect(async () => {
    if ((await data(page, 'step')) === 'openLedger') {
      // The keepers are a page of the book (menus-r8): Esc, then its tab.
      await tap(page, 'Escape');
      const book = panel(page, 'hw-menu-panel');
      await expect(book).toBeVisible({ timeout: 1500 });
      await book.locator('[role="tab"][data-tab="keepers"]').click();
      await expect(book.locator('[data-page="keepers"]')).toBeVisible();
      await action(page, 'close').click();
      await expect(book).toHaveCount(0);
    }
    expect(await data(page, 'step')).toBe(step);
  }).toPass({ timeout: 20_000 });
}

/** Put a nest down for Twigjack and raise it by hand: the first job of any later day. */
/**
 * Walk out until the plan fits in the warm light and still does once the traveller has stopped
 * (letting go of the keys can turn the traveller, and the plan with them).
 */
async function standWhereItFits(page: Page): Promise<void> {
  await expect(async () => {
    await walk(page, [-450, 420], promptIs(page, 'place'));
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    expect(await data(page, 'prompt')).toBe('place');
  }).toPass({ timeout: 40_000 });
}

/** Set the carried plan down in the warm light: the chip then asks for it to be raised. */
async function setDown(page: Page): Promise<void> {
  await expect(async () => {
    await standWhereItFits(page);
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-step', 'raisePlan', { timeout: 1500 });
  }).toPass({ timeout: 60_000 });
}

async function raiseNest(page: Page): Promise<void> {
  await tap(page, 'b');
  await action(page, 'plan-nest').click();
  // In the warm light, not merely somewhere it fits: a cold spot fits too, and asks first.
  await setDown(page);
  await walk(page, 'goal', promptIs(page, 'site'));
  await page.keyboard.down('e');
  await expect
    .poll(async () => (await peek(page)).buildings.some((b) => b.kind === 'nest' && b.built), {
      timeout: 40_000,
    })
    .toBe(true);
  await page.keyboard.up('e');
}

test.describe('the hearth', () => {
  test('the first visit: light the hearthstone, pick, strike, take the road', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page);
    await action(page, 'new-story').click();
    await expect(screen(page, 'story')).toBeVisible();
    await readStory(page);
    await expect(hud(page)).toBeVisible();

    // Carry the flame: the chip says where, gold leads there.
    await expect(hud(page)).toHaveAttribute('data-step', 'carryFlame');
    await expect(hud(page).locator('.hw-objective')).toContainText('hearthstone');
    await walk(page, 'goal', promptIs(page, 'hearthstone'));
    await expect(hud(page)).toHaveAttribute('data-step', 'lightHearthstone');

    // Hold to light it.
    await page.keyboard.down('e');
    await expect(hud(page)).toHaveAttribute('data-lit', '1');
    await page.keyboard.up('e');
    await expect(hud(page)).toHaveAttribute('data-step', 'pickBerries');
    await shot(page, 'hearth-tutorial-lit');

    // Pick berries until the pack has enough.
    for (let i = 0; i < 6 && (await data(page, 'step')) === 'pickBerries'; i++) {
      await walk(
        page,
        'goal',
        async () =>
          (await data(page, 'prompt')) === 'node' || (await data(page, 'step')) !== 'pickBerries',
      );
      if ((await data(page, 'step')) !== 'pickBerries') break;
      await holdKey(page, 'e', 900);
    }
    // Then the first staff: wood, and a second's hold at the store's workbench (gear.spec.ts).
    await bindFirstStaff(page);
    await expect(hud(page)).toHaveAttribute('data-step', 'strikeHollow');

    // The first Hollow stands at the edge of the light. Walk up and strike it.
    await page.waitForTimeout(600);
    const foe = await point(page, 'goal');
    expect(foe).not.toBeNull();
    if (!foe) return;
    // The gold marker is where to stand: this side of the Hollow, which waits past the light.
    expect(Math.hypot(foe[0], foe[1])).toBeGreaterThan(300);
    await walk(page, foe, near(page, foe[0], foe[1], 60));
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Strike with');
    await shot(page, 'hearth-tutorial-hollow');
    for (let i = 0; i < 20 && (await data(page, 'step')) === 'strikeHollow'; i++) {
      await tap(page, 'j');
      await page.waitForTimeout(330);
    }
    await expect(hud(page)).toHaveAttribute('data-step', 'takeRoad');

    // The road sign opens the map.
    await walk(page, 'goal', promptIs(page, 'sign'));
    await shot(page, 'hearth-tutorial-road');
    await tap(page, 'e');
    await expect(mapScene(page)).toBeVisible();
  });

  test('a day at home: build, give a job, choose, rest, and open the map', async ({ page }) => {
    test.setTimeout(120_000);
    await laterDay(page);

    // The chip asks for a nest; the plans open with B.
    await expect(hud(page)).toHaveAttribute('data-step', 'openPlans');
    await expect(hud(page).locator('.hw-objective')).toContainText('Twigjack needs a nest');
    // On a pad the plans are on the top button, and the chip shows it.
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { __hw: { input: { glyphFor(a: string, d: string): string } } }
        ).__hw.input.glyphFor('build', 'gamepad'),
      ),
    ).not.toBe('');
    await tap(page, 'b');
    await expect(panel(page, 'hw-plans-panel')).toBeVisible();
    await shot(page, 'hearth-plans');
    await action(page, 'plan-nest').click();
    await expect(panel(page, 'hw-plans-panel')).toHaveCount(0);
    await expect(hud(page)).toHaveAttribute('data-placing', 'nest');

    // Too close to the hearthstone it will not fit, and says why; further out it does.
    await standWhereItFits(page);
    expect(await data(page, 'fits')).toBe('1');
    await shot(page, 'hearth-build');
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).toHaveAttribute('data-step', 'raisePlan');
    expect((await peek(page)).buildings.some((b) => b.kind === 'nest' && !b.built)).toBe(true);

    // Help raise it by hand.
    await walk(page, 'goal', promptIs(page, 'site'));
    await page.keyboard.down('e');
    await expect
      .poll(async () => (await peek(page)).buildings.some((b) => b.kind === 'nest' && b.built), {
        timeout: 40_000,
      })
      .toBe(true);
    await page.keyboard.up('e');
    await shot(page, 'hearth-day');

    // The ledger: give Twigjack a job.
    await tap(page, 'Tab');
    await expect(panel(page, 'hw-ledger-panel')).toBeVisible();
    await shot(page, 'hearth-ledger');
    await action(page, 'pin-twigjack-lumber').click();
    expect((await peek(page)).keepers[0]?.pin).toBe('lumber');
    // What it answers with is inside the panel; nothing sits over the panel's heading.
    await expect(panel(page, 'hw-ledger-panel').locator('.hw-said')).toContainText('Twigjack');
    await expect(page.locator('.tc-toast')).toHaveCount(0);
    await action(page, 'pin-twigjack-auto').click();
    expect((await peek(page)).keepers[0]?.pin ?? null).toBeNull();
    await action(page, 'close').click();
    await expect(panel(page, 'hw-ledger-panel')).toHaveCount(0);

    // The hearthstone: what to carry, and rest.
    await walk(page, [0, 100], promptIs(page, 'hearthstone'));
    await tap(page, 'e');
    await expect(panel(page, 'hw-hearthstone-panel')).toBeVisible();
    await shot(page, 'hearth-loadout');
    // The gear page fits the panel: nothing to scroll for.
    await action(page, 'open-gear').click();
    await expect(panel(page, 'hw-gear-panel')).toBeVisible();
    expect(
      await page.evaluate(() => {
        const live = document.querySelector('.hw-gear-panel .hw-live');
        return live ? live.scrollHeight - live.clientHeight : -1;
      }),
    ).toBe(0);
    await shot(page, 'hearth-gear');
    await action(page, 'close').click();
    await expect(panel(page, 'hw-gear-panel')).toHaveCount(0);
    // Back at the hearthstone (a press in the breath after a panel closes is not taken).
    await expect(async () => {
      await walk(page, [0, 100], promptIs(page, 'hearthstone'), 3);
      await tap(page, 'e');
      await expect(panel(page, 'hw-hearthstone-panel')).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    const day = (await peek(page)).day;
    await action(page, 'rest').click();
    await expect(panel(page, 'hw-morning-panel')).toBeVisible();
    await shot(page, 'hearth-morning');
    await action(page, 'done').click();
    await expect(panel(page, 'hw-morning-panel')).toHaveCount(0);
    expect((await peek(page)).day).toBe(day + 1);

    // Night falls: lamps and nests glow warm, and only the Hollow is cold.
    await page.evaluate(() => {
      const hook = (window as unknown as { __hwHearth: { state(): { time: number } } }).__hwHearth;
      hook.state().time = 300 * 0.84;
    });
    await expect(hud(page)).toHaveAttribute('data-phase', 'night');
    await page.waitForTimeout(2600);
    await shot(page, 'hearth-night');
    // Tonight's Hollow is the thing to do, and the chip leads to it.
    if ((await data(page, 'step')) === 'nightHollow') {
      await expect(hud(page).locator('.hw-objective')).toContainText('Strike it');
      expect(await point(page, 'goal')).not.toBeNull();
    }
    // News comes one line at a time.
    expect(await page.locator('.tc-toast').count()).toBeLessThanOrEqual(1);

    // The road sign opens the map. The pack is empty and bushes are full, so it asks once.
    await walk(page, [0, 1320], promptIs(page, 'sign'), 20);
    await tap(page, 'e');
    await expect(lightPack(page)).toBeVisible();
    await lightPack(page).getByRole('button', { name: 'Set out anyway' }).click();
    await expect(mapScene(page)).toBeVisible();
  });

  test('gathering: a tap picks nothing, a hold picks one, holding on keeps picking', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await expect(packChip(page)).toHaveAttribute('data-berries', '0');
    await expect(hud(page).locator('.hw-hearth-pack')).toContainText('heals you');
    const berries = async () => Number(await packChip(page).getAttribute('data-berries'));

    // Beside a bush is close enough, and the prompt says the whole rule: hold.
    const bush = await nodeAt(page, 'berries');
    await walk(page, bush, promptIs(page, 'node'), 20);
    const hero = await point(page, 'hero');
    expect(hero && Math.hypot(hero[0] - bush[0], hero[1] - bush[1])).toBeGreaterThan(60);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(/Hold.+to pick berries/);

    // A tap alone picks nothing: the ring starts, then drains away.
    await watchHold(page);
    await tap(page, 'e');
    await page.waitForTimeout(700);
    expect(await berries()).toBe(0);
    expect(await peakHold(page)).toBeGreaterThan(0.05);
    await expect(hud(page)).toHaveAttribute('data-hold', '0');

    // Holding fills the ring, and no sooner than the one hold time the goods pop: into the
    // pack, not the store. Letting go then leaves it at that one pick.
    const t0 = Date.now();
    await page.keyboard.down('e');
    await expect.poll(async () => Number(await data(page, 'hold'))).toBeGreaterThan(0);
    await expect.poll(berries, { intervals: [30] }).toBeGreaterThan(0);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(GATHER.hold * 1000 * 0.8);
    await page.keyboard.up('e');
    await page.waitForTimeout(900);
    expect(await berries()).toBeLessThan(4);
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __hwHearth: HearthHook }).__hwHearth.state().stock.berries ?? 0,
      ),
    ).toBe(0);

    // Holding on keeps picking until the pack is full, then rests and says so.
    await page.keyboard.down('e');
    await expect(packChip(page)).toHaveAttribute('data-berries', '4');
    await page.waitForTimeout(1200);
    await page.keyboard.up('e');
    await shot(page, 'hearth-gather');
    const after = await page.evaluate(() => {
      const s = (window as unknown as { __hwHearth: HearthHook }).__hwHearth.state();
      return { pack: s.pack.berries, store: s.stock.berries ?? 0 };
    });
    expect(after).toEqual({ pack: 4, store: 0 });
    if ((await data(page, 'prompt')) === 'node') {
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
        /Pack full\. Hold.+to pick for the store/,
      );
    }

    // Wood has no place in the pack: one long hold empties the log into the store.
    const log = await nodeAt(page, 'wood');
    const atLog = near(page, log[0], log[1], 140);
    await walk(
      page,
      log,
      async () => (await atLog()) && (await data(page, 'prompt')) === 'node',
      25,
    );
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(/Hold.+to gather wood/);
    await page.keyboard.down('e');
    // The ring mid-hold, for a human to look at.
    await expect
      .poll(async () => Number(await data(page, 'hold')), { intervals: [20] })
      .toBeGreaterThan(0.3);
    await page.screenshot({ path: join(SCREENS_DIR, 'hearth-gather-hold.png') });
    await expect.poll(promptIs(page, 'empty'), { timeout: 15_000 }).toBe(true);
    await page.keyboard.up('e');
    await expect(hud(page).locator('.hw-hearth-stock')).toContainText('Wood');
  });

  test('the road sign: a light pack is said once, the store tops it up', async ({ page }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 1, { berries: 0 });

    // One berry and bushes about: the sign says so, and asks, and never blocks.
    await walk(page, [0, 1320], promptIs(page, 'sign'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Only 1 berry in your pack');
    await tap(page, 'e');
    await expect(lightPack(page)).toContainText(
      'Only 1 berry in your pack. They heal you out there.',
    );
    await shot(page, 'hearth-light-pack');
    await lightPack(page).getByRole('button', { name: 'Pick more' }).click();
    await expect(lightPack(page)).toHaveCount(0);
    await expect(hud(page)).toBeVisible();

    // With berries in the store, one press at the sign fills the pack and opens the map.
    await stockUp(page, 1, { berries: 6 });
    await expect(hud(page)).toHaveAttribute('data-step', 'openPlans');
    await expect(async () => {
      await walk(page, [0, 1320], promptIs(page, 'sign'), 3);
      await tap(page, 'e');
      await expect(mapScene(page)).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(lightPack(page)).toHaveCount(0);
    const saved = await page.evaluate(() => {
      const ctx = (
        window as unknown as {
          __hw: {
            save: { get(): { hearth: { pack: { berries: number }; stock: { berries: number } } } };
          };
        }
      ).__hw;
      const h = ctx.save.get().hearth;
      return { pack: h.pack.berries, store: h.stock.berries };
    });
    expect(saved).toEqual({ pack: 4, store: 3 });
  });

  test('while work is under way the chip always names a next thing to do', async ({ page }) => {
    test.setTimeout(150_000);
    await laterDay(page);
    await raiseNest(page);

    // Nothing waits on the traveller now, and the chip never goes quiet. First: the blessing.
    await expect(hud(page)).not.toHaveAttribute('data-step', 'stay');
    await stockUp(page, 0, { berries: 0 }, true);

    // A pack with nothing in it and berries on the bush: pick for the pack.
    await settle(page, 'pickForPack');
    await expect(hud(page).locator('.hw-objective')).toContainText('They heal you out there');
    expect(await point(page, 'goal')).not.toBeNull();

    // Berries in the store: fill the pack there with one press.
    await stockUp(page, 0, { berries: 8 });
    await settle(page, 'fillPack');
    await walk(page, 'goal', promptIs(page, 'store'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('fill your pack');
    await tap(page, 'e');
    await expect(packChip(page)).toHaveAttribute('data-berries', '4');

    // The sawmill Twigjack could work is out of reach: the chip sends you for what it lacks.
    await settle(page, 'gatherFor');
    expect(await point(page, 'goal')).not.toBeNull();

    // With the goods in the store, it asks for the work building by name.
    await stockUp(page, 4, { wood: 12, stone: 6 });
    await settle(page, 'buildWork');
    await expect(hud(page).locator('.hw-objective')).toContainText('sawmill');
    await expect(async () => {
      await tap(page, 'b');
      await expect(action(page, 'plan-sawmill')).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await action(page, 'plan-sawmill').click();
    // Out past the warm light it fits, and it is cold: the warning comes before any cost, and
    // one press only asks again.
    const stockNow = (): Promise<Record<string, number>> =>
      page.evaluate(() => ({
        ...(window as unknown as { __hwHearth: HearthHook }).__hwHearth.state().stock,
      }));
    const before = await stockNow();
    await walk(page, [520, 520], async () => (await data(page, 'cold')) === 'ask', 20);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place-cold');
    // (Not a refusal: the line says how this ground gets its light, or where there is some.)
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Not enough light here');
    await shot(page, 'hearth-place-cold');
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-cold', 'sure');
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Outside the light');
    await expect(hud(page)).toHaveAttribute('data-placing', 'sawmill');
    expect(await stockNow()).toEqual(before);
    expect((await peek(page)).buildings.some((b) => b.kind === 'sawmill')).toBe(false);
    // The second press is the yes.
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).toHaveAttribute('data-cold', '');
    expect((await peek(page)).buildings.some((b) => b.kind === 'sawmill')).toBe(true);

    // The sawmill is going up and Twigjack raises it: the chip is never "help raise", it names
    // another errand or offers a hand. At the site: how long, and that it finishes without you.
    await expect.poll(() => data(page, 'step'), { timeout: 10_000 }).not.toBe('raisePlan');
    await expect(hud(page).locator('.hw-objective')).not.toContainText('Help raise');
    const siteAt = (): Promise<[number, number]> =>
      page.evaluate(() => {
        const sc = hook().scene;
        const spot = sc.spots.slice(0, sc.spotN).find((s) => s.kind === 'site');
        return spot ? [spot.x, spot.y] : [0, 0];
      });
    await walk(page, siteAt, promptIs(page, 'site'), 20);
    const prompt = hud(page).locator('.hw-hearth-prompt');
    await expect(prompt).toContainText('Hold');
    await expect(prompt).toContainText(
      /Twigjack is on it: about \d+ s left\. It finishes without you/,
    );
    await page.keyboard.down('e');
    await expect(prompt).toContainText(/About \d+ s left with your hands on it/);
    await shot(page, 'hearth-help-raise');
    await page.keyboard.up('e');

    // Or set out: the sign says the work carries on without you.
    await walk(page, [0, 1320], promptIs(page, 'sign'), 25);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
      'carries on while you are away',
    );

    // Still a thing to do, never a quiet chip.
    await expect(hud(page)).not.toHaveAttribute('data-step', 'stay');
    await expect(hud(page).locator('.hw-objective')).not.toBeEmpty();
  });

  test('a keeper passing by never takes the prompt of the store you walked to', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 0, { berries: 8 });

    // Stand at the edge of the store's reach, as one who has just walked up to it.
    await walk(page, () => storeAt(page), promptIs(page, 'store'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('fill your pack');
    await watchPrompt(page);

    // Twigjack comes right past, nearer than the store is (dev build: set it there).
    const gap = () =>
      page.evaluate(() => {
        const { hero, bodies } = (window as unknown as { __hwHearth: HearthHook }).__hwHearth.scene;
        const body = bodies[0];
        return body ? Math.hypot(body.x - hero.x, body.y - hero.y) : Number.NaN;
      });
    await page.evaluate(() => {
      const { hero, bodies } = (window as unknown as { __hwHearth: HearthHook }).__hwHearth.scene;
      const body = bodies[0];
      if (body) {
        body.x = hero.x + 12;
        body.y = hero.y + 6;
      }
    });
    expect(await gap()).toBeLessThan(60);

    // The press does the store's thing, and no card opens.
    await tap(page, 'e');
    await expect(packChip(page)).toHaveAttribute('data-berries', '4');
    await expect(panel(page, 'hw-keeper-panel')).toHaveCount(0);

    // It was never offered, there or as it went back to its work: only the store was.
    const t0 = (await peek(page)).time;
    await expect
      .poll(async () => (await peek(page)).time - t0, { timeout: 20_000 })
      .toBeGreaterThan(3);
    expect(await promptsSeen(page)).toEqual(['store']);

    // Walk up to it and it is offered as before.
    await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 40);
  });

  test('a keeper: a hold greets it, a tap opens its card, and it is never idle', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);

    // Nothing built yet, and Twigjack is already out fetching: its row says so.
    await expect(hud(page).locator('.hw-hearth-keeper').first()).toContainText(/Fetching|Foraging/);
    await expect(hud(page).locator('.hw-hearth-keeper').first()).not.toContainText('Idle');

    // Beside it, the prompt offers the greeting. It wanders, so follow it.
    await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 40);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(/Hold.+to greet Twigjack/);

    // A tap shows the ring start; it does not greet. It opens the card.
    const greeted = async () => Number((await data(page, 'greeted')) || 0);
    // (It waits a moment for you, then goes back to work: walk up again if it has.)
    await expect(async () => {
      await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 12);
      await watchHold(page);
      await tap(page, 'e');
      await expect(panel(page, 'hw-keeper-panel')).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 40_000 });
    expect(await peakHold(page)).toBeGreaterThan(0);
    expect(await greeted()).toBe(0);
    await action(page, 'close').click();
    await expect(panel(page, 'hw-keeper-panel')).toHaveCount(0);

    // A hold greets it: once per hold, and it says so.
    await expect(async () => {
      await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 12);
      await page.keyboard.down('e');
      try {
        await expect.poll(greeted, { timeout: 2500, intervals: [30] }).toBeGreaterThan(0);
      } finally {
        await page.keyboard.up('e');
      }
    }).toPass({ timeout: 60_000 });
    await shot(page, 'hearth-greet');
    await expect(hud(page)).toContainText('Twigjack');
    expect(await greeted()).toBe(1);
  });

  test('Escape closes one panel at a time: gear, then the hearthstone, then it pauses', async ({
    page,
  }) => {
    await laterDay(page);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('hearthstone');
    await tap(page, 'e');
    await expect(panel(page, 'hw-hearthstone-panel')).toBeVisible();
    await action(page, 'open-gear').click();
    await expect(panel(page, 'hw-gear-panel')).toBeVisible();
    await expect(panel(page, 'hw-hearthstone-panel')).toHaveCount(0);

    // One press: the gear closes and the hearthstone it was opened from is back.
    await tap(page, 'Escape');
    await expect(panel(page, 'hw-hearthstone-panel')).toBeVisible();
    await expect(panel(page, 'hw-gear-panel')).toHaveCount(0);
    await expect(action(page, 'open-gear')).toBeFocused();

    // A second closes the hearthstone; only a third pauses.
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await tap(page, 'Escape');
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);

    // The ledger's plans go back to the ledger the same way; choosing a plan leaves both.
    await tap(page, 'Tab');
    await expect(panel(page, 'hw-ledger-panel')).toBeVisible();
    await action(page, 'open-plans').click();
    await expect(panel(page, 'hw-plans-panel')).toBeVisible();
    await action(page, 'close').click();
    await expect(panel(page, 'hw-ledger-panel')).toBeVisible();
    await action(page, 'open-plans').click();
    await action(page, 'plan-nest').click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
  });
  test("the store keeps the keepers' supper, and a hungry keeper eats from the pack", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 0, { berries: 3 });

    // The store says what supper takes, and a top-up leaves it there.
    await walk(page, () => storeAt(page), promptIs(page, 'store'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
      'Supper stays in the store: 1 berry',
    );
    await tap(page, 'e');
    await expect(packChip(page)).toHaveAttribute('data-berries', '2');
    expect(await page.evaluate(() => hook().state().stock.berries)).toBe(1);

    // Twigjack went hungry: berries in the pack are its supper, given at the store.
    await page.evaluate(() => {
      const h = hook();
      const s = h.state();
      s.stock.berries = 0;
      s.keepers[0]!.fed = false;
      h.changed();
    });
    await expect(hud(page)).toHaveAttribute('data-prompt', 'store-feed');
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('give Twigjack supper');
    await shot(page, 'hearth-feed-from-pack');
    await tap(page, 'e');
    await expect(packChip(page)).toHaveAttribute('data-berries', '1');
    await expect.poll(() => page.evaluate(() => hook().state().keepers[0]!.fed)).toBe(true);
    await expect(page.locator('body')).toContainText('Twigjack ate its supper');
  });

  test('held Strike turns to the Hollow and keeps swinging till it breaks', async ({ page }) => {
    test.setTimeout(60_000);
    await laterDay(page);
    // Night, with a Hollow at the edge of the light.
    await page.evaluate(() => {
      const s = hook().state();
      s.time = 300 * 0.83;
      s.hollow = { outcome: 'light', target: -1 };
    });
    await expect.poll(() => page.evaluate(() => hook().scene.foe.on)).toBe(true);
    const foe = await page.evaluate(() => ({ x: hook().scene.foe.x, y: hook().scene.foe.y }));
    const standAt = async (dist: number): Promise<void> => {
      await page.evaluate(
        ([fx, fy, dist]) => {
          const sc = hook().scene;
          const d = Math.hypot(fx, fy);
          sc.hero.x = fx - (fx / d) * dist;
          sc.hero.y = fy - (fy / d) * dist;
        },
        [foe.x, foe.y, dist] as const,
      );
    };
    const facesFoe = (): Promise<number> =>
      page.evaluate(() => {
        const sc = hook().scene;
        const dx = sc.foe.x - sc.hero.x;
        const dy = sc.foe.y - sc.hero.y;
        return (dx * sc.faceX + dy * sc.faceY) / Math.hypot(dx, dy);
      });

    // Well out of reach, walking away: a strike still turns to it, and says to step closer.
    await standAt(430);
    await page.keyboard.down('s');
    await page.waitForTimeout(150);
    await page.keyboard.up('s');
    await tap(page, 'j');
    await expect.poll(facesFoe).toBeGreaterThan(0.95);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Too far');

    // Beside it: "too far" is gone, and Strike held down breaks it, as on the road.
    await standAt(130);
    await expect(hud(page).locator('.hw-hearth-prompt')).not.toContainText('Too far');
    await page.keyboard.down('j');
    await expect
      .poll(() => page.evaluate(() => hook().scene.foe.broken >= 0), { timeout: 3500 })
      .toBe(true);
    await page.keyboard.up('j');
    await shot(page, 'hearth-hollow-broken');
  });

  test('the whole fighting kit at home, by keys: same keys as the road, and nothing is spent', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 2, {}, true);
    const fact = async (name: string): Promise<number> => Number(await data(page, name)) || 0;
    const pack = (): Promise<number> => page.evaluate(() => hook().state().pack.berries);
    await expect(hud(page)).toHaveAttribute('data-fight', '');
    // The same slots as the road, in the bar.
    const bar = hud(page).locator('.hw-hearth-fight .hwx-bar');
    await expect(hud(page).locator('[data-kind="blessing"][data-slot="0"]')).toBeVisible();
    await expect(bar).toBeVisible();

    // Beside the straw Hollow: the prompt says what it is, and that nothing is spent.
    await walk(page, [-108, 560], near(page, -108, 560, 110));
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('straw Hollow');
    await shot(page, 'hearth-r6/keys-figure');

    // Strike (J), held: the swings land. Sidestep (Space). The blessing (1). A bite (Q).
    await page.keyboard.down('j');
    await expect.poll(() => fact('figure-hits')).toBeGreaterThan(0);
    await page.keyboard.up('j');
    const steps = await fact('sidesteps');
    await tap(page, 'Space');
    await expect.poll(() => fact('sidesteps')).toBeGreaterThan(steps);
    const casts = await fact('casts');
    await tap(page, '1');
    await expect.poll(() => fact('casts')).toBeGreaterThan(casts);
    await expect(hud(page)).toHaveAttribute('data-cast', 'galeStep');
    const bites = await fact('bites');
    // (A key pressed in the middle of the Gale Step's dash is not taken, here as on the road:
    // press until the bite is.)
    await expect(async () => {
      await tap(page, 'q');
      await expect.poll(() => fact('bites'), { timeout: 1500 }).toBeGreaterThan(bites);
    }).toPass({ timeout: 20_000 });
    await expect(hud(page)).toHaveAttribute('data-eating', '1');
    // No fighting key opened a panel or took up a plan, and the berry is still in the pack.
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    expect(await pack()).toBe(2);

    // With a plan in both hands the fighting keys say so and do nothing: no swing, no placing.
    await tap(page, 'b');
    await action(page, 'plan-nest').click();
    await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
    const strikes = await fact('strikes');
    const dodges = await fact('sidesteps');
    // (The panel that handed the plan over swallows keys for a moment as it shuts.)
    await expect(async () => {
      await tap(page, 'Space');
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('hands are full', {
        timeout: 1000,
      });
    }).toPass({ timeout: 10_000 });
    await tap(page, 'j');
    await tap(page, '1');
    await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
    expect(await fact('strikes')).toBe(strikes);
    expect(await fact('sidesteps')).toBe(dodges);
    expect((await peek(page)).buildings.some((b) => b.kind === 'nest')).toBe(false);
    await shot(page, 'hearth-r6/keys-hands-full');
    // Backspace puts it away; then Strike is a strike again.
    await tap(page, 'Backspace');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await tap(page, 'j');
    await expect.poll(() => fact('strikes')).toBeGreaterThan(strikes);
  });

  for (const how of ['a click', 'Enter'] as const) {
    test(`a plan follows the pointer, ${how} sets it down there, and what is in the way is named`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await laterDay(page);
      const glass = (wx: number, wy: number): Promise<{ x: number; y: number }> =>
        page.evaluate(
          ([x, y]) => {
            type P = { x: number; y: number };
            const hw = (
              window as unknown as {
                __hw: {
                  camera: { worldToScreen(x: number, y: number, z: number): P };
                  surface: { logicalToClient(x: number, y: number): P };
                };
              }
            ).__hw;
            const s = hw.camera.worldToScreen(x, y, 0);
            return hw.surface.logicalToClient(s.x, s.y);
          },
          [wx, wy] as const,
        );
      // A click as the game sees one: held across a frame or two, however slow the machine.
      const press = async (): Promise<void> => {
        await page.mouse.down();
        await page.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
            ),
        );
        await page.mouse.up();
      };
      await tap(page, 'b');
      await action(page, 'plan-nest').click();
      await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
      // Over the store: it does not fit, and the hint names the thing in the way.
      const [sx, sy] = await storeAt(page);
      const stone = await glass(sx, sy);
      await page.mouse.move(stone.x, stone.y);
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('put the plan away');
      await expect(hud(page)).toHaveAttribute('data-fits', '');
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
        /The [a-z ]+ stands here\. It can be moved from your plans/,
      );
      await shot(page, 'hearth-r6/place-blocked');
      // A click there sets nothing down.
      await press();
      await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
      // Out on open grass in the warm light the ghost is under the pointer, and a click sets it.
      const hero = (await point(page, 'hero')) ?? [0, 0];
      const open = await glass(hero[0] - 330, hero[1] + 40);
      await page.mouse.move(open.x, open.y);
      await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
      // Enter sets down what is shown: a key that is not a step does not move the plan.
      if (how === 'Enter') await tap(page, 'Enter');
      else await press();
      await expect(hud(page)).toHaveAttribute('data-placing', '');
      const site = await page.evaluate(() => {
        const hookNow = (
          window as unknown as {
            __hwHearth: {
              scene: { spots: { kind: string; x: number; y: number }[]; spotN: number };
            };
          }
        ).__hwHearth;
        const sp = hookNow.scene.spots.slice(0, hookNow.scene.spotN).find((s) => s.kind === 'site');
        return sp ? [sp.x, sp.y] : null;
      });
      expect(site).not.toBeNull();
      // Where the pointer was, not a step in front of the traveller (who has not moved).
      expect(Math.hypot(site![0]! - (hero[0] - 330), site![1]! - (hero[1] + 40))).toBeLessThan(140);
      expect(await point(page, 'hero')).toEqual(hero);
    });
  }

  test("tonight's chip never blinks between the Hollow and the day's errand", async ({ page }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    // An errand for the day (a nest to raise), then night with a Hollow at the edge of the light.
    await tap(page, 'b');
    await action(page, 'plan-nest').click();
    await setDown(page);
    // Every word the chip ever shows, in order, from here on.
    await page.evaluate(() => {
      const chip = document.querySelector('.hw-screen[data-screen="hearth"] .hw-objective');
      const w = window as unknown as { chipSaid: string[] };
      w.chipSaid = [chip?.textContent ?? ''];
      if (!chip) return;
      new MutationObserver(() => {
        const now = chip.textContent ?? '';
        if (now !== w.chipSaid[w.chipSaid.length - 1]) w.chipSaid.push(now);
      }).observe(chip, { childList: true, characterData: true, subtree: true });
    });
    await page.evaluate(() => {
      const s = hook().state();
      s.time = 300 * 0.83;
      s.hollow = { outcome: 'light', target: -1 };
    });
    await expect.poll(() => page.evaluate(() => hook().scene.foe.on)).toBe(true);
    await expect(hud(page)).toHaveAttribute('data-step', 'nightHollow');
    // What used to shake it: a plan taken up and put away, and walking about, with the Hollow
    // still standing.
    for (let i = 0; i < 4; i++) {
      await tap(page, 'b');
      await expect(panel(page, 'hw-plans-panel')).toBeVisible();
      await tap(page, 'Escape');
      await expect(panel(page, 'hw-plans-panel')).toHaveCount(0);
      await holdKey(page, i % 2 ? 'a' : 'd', 400);
    }
    await expect(hud(page)).toHaveAttribute('data-step', 'nightHollow');
    const said = await page.evaluate(() => (window as unknown as { chipSaid: string[] }).chipSaid);
    // It went from the errand to the Hollow once, and never came back.
    const hollow = said.findIndex((t) => t.includes('Hollow'));
    expect(hollow, said.join(' | ')).toBeGreaterThanOrEqual(0);
    expect(new Set(said.slice(hollow)).size, said.join(' | ')).toBe(1);
  });

  test('after an ending the road stays open: the sign opens the map', async ({ page }) => {
    test.setTimeout(60_000);
    await boot(page, DEV_URL);
    await page.evaluate(() => {
      type Save = {
        progress: {
          tutorialDone: boolean;
          freed: string[];
          befriended: string[];
          ending: string | null;
        };
      };
      const { save } = (
        window as unknown as {
          __hw: { save: { update(fn: (d: Save) => void): void; flush(): void } };
        }
      ).__hw;
      save.update((d) => {
        d.progress.tutorialDone = true;
        d.progress.freed = [
          'highDraught',
          'greenwake',
          'lowFens',
          'shalefall',
          'cinderSteps',
          'stormfield',
        ];
        d.progress.befriended = ['twigjack'];
        d.progress.ending = 'mend';
      });
      save.flush();
    });
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(hud(page)).toHaveAttribute('data-lit', '1');
    await expect(hud(page)).toHaveAttribute('data-ended', 'true');
    await page.evaluate(() => {
      const s = (
        window as unknown as { __hwHearth: { state(): { pack: { berries: number } } } }
      ).__hwHearth.state();
      s.pack.berries = 4;
    });
    await walk(page, [0, 1320], promptIs(page, 'sign'), 25);
    await expect(hud(page).locator('.hw-hearth-prompt')).not.toContainText('nowhere');
    await tap(page, 'e');
    // A light pack may be asked about once; either way the map opens.
    await expect(mapScene(page).or(lightPack(page))).toBeVisible();
    if (await lightPack(page).isVisible()) {
      await lightPack(page).getByRole('button', { name: 'Set out anyway' }).click();
    }
    await expect(mapScene(page)).toBeVisible();
  });
});
