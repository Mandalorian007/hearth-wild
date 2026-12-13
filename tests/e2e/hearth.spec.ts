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
import { gameSeconds } from './kit';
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
  pack: { berries: number; tonics: number };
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
      pack: { ...s.pack },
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

/** At the marked site: Look, then "Help raise it". One press; the traveller works on alone. */
async function helpRaise(page: Page): Promise<void> {
  await expect(async () => {
    await walk(page, 'goal', promptIs(page, 'site'), 12);
    await tap(page, 'e');
    await expect(action(page, 'help')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 40_000 });
  await action(page, 'help').click();
  await expect(hud(page)).toHaveAttribute('data-raising', /\d+/);
}

/** Open the book (Esc) at one of its pages. */
async function openBook(page: Page, tab: string): Promise<Locator> {
  const book = panel(page, 'hw-menu-panel');
  await expect(async () => {
    if ((await book.count()) === 0) await tap(page, 'Escape');
    await expect(book).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await book.locator(`[role="tab"][data-tab="${tab}"]`).click();
  await expect(book.locator(`[data-page="${tab}"]`)).toBeVisible();
  return book;
}

/** Take a plan from the book's Plans page: the book shuts and the plan is in both hands. */
async function takePlan(page: Page, kind: string): Promise<void> {
  const book = await openBook(page, 'plans');
  await book.locator(`.hw-up[data-up="plan:${kind}"] .hw-up-start`).click();
  await expect(book).toHaveCount(0);
  await expect(hud(page)).toHaveAttribute('data-placing', kind);
}

async function raiseNest(page: Page): Promise<void> {
  await takePlan(page, 'nest');
  // In the warm light, not merely somewhere it fits: a cold spot fits too, and asks first.
  await setDown(page);
  await helpRaise(page);
  await expect
    .poll(async () => (await peek(page)).buildings.some((b) => b.kind === 'nest' && b.built), {
      timeout: 40_000,
    })
    .toBe(true);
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
    // The plans are a page of the book.
    await openBook(page, 'plans');
    await shot(page, 'hearth-plans');
    await takePlan(page, 'nest');

    // Too close to the hearthstone it will not fit, and says why; further out it does.
    await standWhereItFits(page);
    expect(await data(page, 'fits')).toBe('1');
    await shot(page, 'hearth-build');
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).toHaveAttribute('data-step', 'raisePlan');
    expect((await peek(page)).buildings.some((b) => b.kind === 'nest' && !b.built)).toBe(true);

    // Help raise it: Look at the site, one press, and no key is held.
    await helpRaise(page);
    await expect
      .poll(async () => (await peek(page)).buildings.some((b) => b.kind === 'nest' && b.built), {
        timeout: 40_000,
      })
      .toBe(true);
    await shot(page, 'hearth-day');

    // The keepers are a page of the book: Twigjack's row is there.
    const book = await openBook(page, 'keepers');
    await expect(book.locator('[data-key="keeper:twigjack"]')).toBeVisible();
    await shot(page, 'hearth-ledger');
    await action(page, 'close').click();
    await expect(book).toHaveCount(0);

    // The hearthstone: Look opens the book at the Hearth page. What to carry, and rest.
    await expect(async () => {
      await walk(page, [0, 100], promptIs(page, 'hearthstone'), 3);
      await tap(page, 'e');
      await expect(book.locator('[data-page="hearth"]')).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await shot(page, 'hearth-loadout');
    const day = (await peek(page)).day;
    await book.locator('[data-action="rest"]').click();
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
    // What is picked is in the store at once: nothing is carried at home (D-055).
    const berries = (): Promise<number> =>
      page.evaluate(
        () =>
          (window as unknown as { __hwHearth: HearthHook }).__hwHearth.state().stock.berries ?? 0,
      );
    expect(await berries()).toBe(0);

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

    // Holding fills the ring, and no sooner than the one hold time the goods pop into the
    // store. Letting go then leaves it at that one pick.
    const t0 = Date.now();
    await page.keyboard.down('e');
    await expect.poll(async () => Number(await data(page, 'hold'))).toBeGreaterThan(0);
    await expect.poll(berries, { intervals: [30] }).toBeGreaterThan(0);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(GATHER.hold * 1000 * 0.8);
    await page.keyboard.up('e');
    await page.waitForTimeout(900);
    expect(await berries()).toBeLessThan(4);
    const one = await berries();
    await expect(hud(page).locator('.hw-hearth-stock')).toContainText('Berries');

    // Holding on keeps picking.
    await page.keyboard.down('e');
    await expect.poll(berries, { intervals: [30] }).toBeGreaterThan(one);
    await page.keyboard.up('e');
    await shot(page, 'hearth-gather');
    expect((await peek(page)).pack).toEqual({ berries: 0, tonics: 0 });

    // One long hold empties a log into the store.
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

  test('the road sign: little for the road is said once, and the sign packs from the store', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    // Two berries, and one of them is Twigjack's supper: one for the road.
    await stockUp(page, 0, { berries: 2 });

    // Bushes about: the sign says so, and asks, and never blocks.
    await walk(page, [0, 1320], promptIs(page, 'sign'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('Only 1 berry for the road');
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('to look at the road sign');
    await tap(page, 'e');
    await expect(lightPack(page)).toContainText(
      'Only 1 berry for the road. Berries heal you out there.',
    );
    await shot(page, 'hearth-light-pack');
    await lightPack(page).getByRole('button', { name: 'Pick more' }).click();
    await expect(lightPack(page)).toHaveCount(0);
    await expect(hud(page)).toBeVisible();
    // Nothing was packed by asking.
    expect((await peek(page)).pack).toEqual({ berries: 0, tonics: 0 });

    // With berries in the store, one press at the sign packs them and opens the map.
    await stockUp(page, 0, { berries: 7 });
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

    // Nothing in the store for the road and berries on the bush: pick some.
    await settle(page, 'pickForRoad');
    await expect(hud(page).locator('.hw-objective')).toContainText('They heal you out there');
    expect(await point(page, 'goal')).not.toBeNull();

    // Berries in the store: the sign will pack them, and the chip moves on.
    await stockUp(page, 0, { berries: 8 });

    // The sawmill Twigjack could work is out of reach: the chip sends you for what it lacks.
    await settle(page, 'gatherFor');
    expect(await point(page, 'goal')).not.toBeNull();

    // With the goods in the store, it asks for the work building by name.
    await stockUp(page, 0, { wood: 12, stone: 6 });
    await settle(page, 'buildWork');
    await expect(hud(page).locator('.hw-objective')).toContainText('sawmill');
    await takePlan(page, 'sawmill');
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
    await expect(prompt).toContainText('to look at');
    await expect(prompt).toContainText(
      /Twigjack is on it: about \d+ s left\. It finishes without you/,
    );
    // Its card says who is on it, and offers a hand.
    await tap(page, 'e');
    await expect(page.locator('.tc-panel [data-part="site"]')).toContainText('Twigjack');
    await expect(action(page, 'help')).toBeVisible();
    await shot(page, 'hearth-help-raise');
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);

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
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('to look at the store');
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

    // The press looks at the store, not at the keeper.
    await tap(page, 'e');
    await expect(panel(page, 'hw-store-panel')).toBeVisible();
    await expect(panel(page, 'hw-place-panel')).toHaveCount(0);
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);

    // It was never offered, there or as it went back to its work: only the store was.
    const t0 = (await peek(page)).time;
    await expect
      .poll(async () => (await peek(page)).time - t0, { timeout: 20_000 })
      .toBeGreaterThan(3);
    expect(await promptsSeen(page)).not.toContain('keeper');

    // Walk up to it and it is offered as before.
    await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 40);
  });

  test('a keeper: Look turns it to you and opens its card, and it is never idle', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);

    // Nothing built yet: its row says what it is doing, never "Idle".
    await expect(hud(page).locator('.hw-hearth-keeper').first()).not.toContainText('Idle');
    await expect(hud(page).locator('.hw-hearth-keeper').first()).toContainText(/\w+ \w+/);

    // Beside it the gold button says Look. It wanders, so follow it.
    const greeted = async () => Number((await data(page, 'greeted')) || 0);
    const look = async () => {
      await expect(async () => {
        await walk(page, () => keeperAt(page), promptIs(page, 'keeper'), 12);
        await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
          /Press.+to look at Twigjack/,
        );
        await tap(page, 'e');
        await expect(panel(page, 'hw-place-panel')).toBeVisible({ timeout: 1500 });
      }).toPass({ timeout: 40_000 });
    };
    await look();
    // Looking is the greeting: once per look, and nothing is held.
    expect(await greeted()).toBe(1);
    await shot(page, 'hearth-greet');
    await expect(panel(page, 'hw-place-panel')).toContainText('Twigjack');
    await action(page, 'close').click();
    await expect(panel(page, 'hw-place-panel')).toHaveCount(0);
    await look();
    expect(await greeted()).toBe(2);
  });

  test('the hearthstone opens the book at Hearth; Escape shuts it, and opens it again', async ({
    page,
  }) => {
    await laterDay(page);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('hearthstone');
    await tap(page, 'e');
    const book = panel(page, 'hw-menu-panel');
    await expect(book.locator('[data-page="hearth"]')).toBeVisible();
    await book.locator('[role="tab"][data-tab="gear"]').click();
    await expect(book.locator('[data-page="gear"]')).toBeVisible();

    // One press shuts the book, whatever page it is on; the next opens it.
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await tap(page, 'Escape');
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
  });
  test("the store keeps the keepers' supper, and a hungry keeper eats from the store", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 0, { berries: 3 });

    // The store says what supper takes; looking takes nothing.
    await walk(page, () => storeAt(page), promptIs(page, 'store'), 20);
    await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
      'Supper stays in the store: 1 berry',
    );
    await tap(page, 'e');
    await expect(panel(page, 'hw-store-panel')).toBeVisible();
    await shot(page, 'hearth-store');
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    expect(await page.evaluate(() => hook().state().stock.berries)).toBe(3);

    // Twigjack went hungry: it eats the moment the store holds its supper.
    await page.evaluate(() => {
      const h = hook();
      const s = h.state();
      s.stock.berries = 0;
      s.keepers[0]!.fed = false;
      h.changed();
    });
    await stockUp(page, 0, { berries: 2 });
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

  test('the straw Hollow is pointed out: once in a story, and after a change of kit', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    const note = hud(page).locator('.hw-hearth-note');
    const arrow = hud(page).locator('[data-role="try-arrow"]');
    const beats = (): Promise<string[]> =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __hw: { save: { get(): { progress: { beats: string[] } } } };
            }
          ).__hw.save.get().progress.beats,
      );
    // Not said yet, and not over the arrival's own news.
    await expect(hud(page)).not.toHaveAttribute('data-try', '1');
    expect(await beats()).not.toContain('hearth.practice');

    // When the news is quiet: where it is, what it is for, and that it is safe. Said once.
    await expect(note).toContainText('Try your kit on the straw Hollow', { timeout: 25_000 });
    await expect(hud(page)).toHaveAttribute('data-try', '1');
    expect(await beats()).toContain('hearth.practice');
    // It is on the page from the hearthstone, under its gold mark: no arrow needed.
    await expect(arrow).toBeHidden();
    await shot(page, 'home-try-r8/first');

    // Taking it up ends the asking.
    await walk(page, [-108, 560], near(page, -108, 560, 110));
    await page.keyboard.down('j');
    await expect.poll(async () => Number(await data(page, 'figure-hits')) || 0).toBeGreaterThan(0);
    await page.keyboard.up('j');
    await expect(hud(page)).toHaveAttribute('data-try', '');

    // A blessing changed far from it: the short line, and a gold arrow toward it (never frost).
    await walk(page, [0, -420], near(page, 0, -420, 90), 20);
    await expect(arrow).toBeHidden();
    await stockUp(page, 0, {}, true);
    await expect(note).toContainText('Try it on the straw Hollow');
    await expect(hud(page)).toHaveAttribute('data-try', '1');
    await expect(arrow.locator('i')).toBeVisible();
    await expect(arrow).toHaveAttribute('data-tone', 'gold');
    await expect(hud(page).locator('.hw-hearth-arrow:not([data-role="try-arrow"])')).toBeHidden();
    await shot(page, 'home-try-r8/arrow');
  });

  test('the whole fighting kit at home, by keys: same keys as the road, and nothing is spent', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await stockUp(page, 0, { berries: 2 }, true);
    const fact = async (name: string): Promise<number> => Number(await data(page, name)) || 0;
    const store = (): Promise<number> => page.evaluate(() => hook().state().stock.berries ?? 0);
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
    // Eating, the hands are busy, as on the road (1.5 s; walk, never strike): a tap is no swing.
    const eatingStrikes = await fact('strikes');
    await tap(page, 'j');
    await gameSeconds(page, 0.4);
    expect(await fact('strikes')).toBe(eatingStrikes);
    await expect(hud(page)).toHaveAttribute('data-eating', '1');
    // No fighting key opened a panel or took up a plan. The bite was a real one, from the store.
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect.poll(store).toBe(1);

    // With a plan in both hands the fighting keys say so and do nothing: no swing, no placing.
    await takePlan(page, 'nest');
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
    // Backspace puts it away; then Strike is a strike again. (Once the berry is eaten: the bite
    // above takes 1.5 s of the game's time, the book stops that clock while it is open, and
    // nobody strikes while eating, here as on the road. One tap in that time is no swing.)
    await tap(page, 'Backspace');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).not.toHaveAttribute('data-eating', '1');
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
      await takePlan(page, 'nest');
      // Over the store: it does not fit, and the hint names the thing in the way.
      const [sx, sy] = await storeAt(page);
      const stone = await glass(sx, sy);
      await page.mouse.move(stone.x, stone.y);
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText('put the plan away');
      await expect(hud(page)).toHaveAttribute('data-fits', '');
      await expect(hud(page).locator('.hw-hearth-prompt')).toContainText(
        /The [a-z ]+ stands here\. Look at it to move it/,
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
    await takePlan(page, 'nest');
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
      await openBook(page, 'plans');
      await tap(page, 'Escape');
      await expect(panel(page, 'hw-menu-panel')).toHaveCount(0);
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
