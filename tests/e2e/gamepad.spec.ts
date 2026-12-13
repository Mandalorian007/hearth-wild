/**
 * The game on a gamepad, end to end: the title, the first page, a hearth task (gather by hold,
 * set a plan down), the fighting kit at the hearth and on the road (strike, sidestep, a
 * blessing, a berry: the same buttons at both, D-046), a meadow, the map, pause and settings.
 * And the page's words: prompts and how-to-play name the pad's buttons, in the pad's own names
 * (Xbox, PlayStation, Nintendo), while the pad is the hand in use, and the keys again after a
 * key press.
 *
 * The pad here is a stand-in for `navigator.getGamepads()` with the standard mapping. It proves
 * the game reads the Gamepad API the way the spec lays it out; it is not a real pad (no driver,
 * no dead zone drift, no browser quirks).
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, panel, screen, shot } from './helpers';
import { fastForward } from './kit';
import { setQuery } from './play-steps';

/** Standard mapping button indices. */
const A = 0;
const B = 1;
const X = 2;
const Y = 3;
const LB = 4;
const RB = 5;
const START = 9;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

interface PadWindow {
  __pad: { axes(x: number, y: number): void; button(i: number, on: boolean): void };
}

/**
 * Plug a stand-in pad into the page before it loads. As with a real one, the page cannot see
 * it until a button or the stick has been touched.
 */
async function plugPad(page: Page, id = 'Stand-in pad (STANDARD GAMEPAD)'): Promise<void> {
  await page.addInitScript((padId) => {
    const button = (on: boolean) => ({ pressed: on, touched: on, value: on ? 1 : 0 });
    const pad = {
      id: padId,
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => button(false)),
    };
    let seen = false;
    (window as unknown as PadWindow).__pad = {
      axes(x, y) {
        pad.axes[0] = x;
        pad.axes[1] = y;
        pad.timestamp = performance.now();
        seen = true;
      },
      button(i, on) {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
        seen = true;
      },
    };
    navigator.getGamepads = () =>
      seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
  }, id);
}

const stick = (page: Page, x: number, y: number): Promise<void> =>
  page.evaluate(([sx, sy]) => (window as unknown as PadWindow).__pad.axes(sx ?? 0, sy ?? 0), [
    x,
    y,
  ] as const);

const hold = (page: Page, i: number): Promise<void> =>
  page.evaluate((b) => (window as unknown as PadWindow).__pad.button(b, true), i);

const release = (page: Page, i: number): Promise<void> =>
  page.evaluate((b) => (window as unknown as PadWindow).__pad.button(b, false), i);

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Press a pad button the way a thumb does: down across two frames, then up. */
async function press(page: Page, i: number): Promise<void> {
  await hold(page, i);
  await frames(page);
  await release(page, i);
  await frames(page);
}

const overlay = (page: Page): Locator => page.locator('.tc-overlay');

/** RB turns the open book's pages until this one is up. */
async function turnTo(page: Page, name: string): Promise<void> {
  const selected = panel(page, 'hw-menu-panel').locator('[role="tab"][aria-selected="true"]');
  for (let i = 0; i < 6 && !((await selected.textContent()) ?? '').includes(name); i++) {
    await press(page, RB);
  }
  await expect(selected).toContainText(name);
}

/** Start, then RB to How to play in the book. Returns the page. */
async function openHow(page: Page): Promise<Locator> {
  await press(page, START);
  const pause = panel(page, 'hw-pause-panel');
  await expect(pause).toBeVisible();
  await turnTo(page, 'How to play');
  const how = panel(page, 'hw-how-panel');
  await expect(how).toBeVisible();
  return how;
}

/** How to play's gamepad column, a row at a time, as text. */
const padColumn = (how: Locator): Locator => how.locator('.hw-controls tbody td[data-col="pad"]');
const hearth = (page: Page): Locator => screen(page, 'hearth');

/** The glyphs a player can see inside `root`, as text. */
const glyphs = (root: Locator): Locator => root.locator('.hw-key:visible');

async function data(root: Locator, key: string): Promise<string> {
  return (await root.getAttribute(`data-${key}`)) ?? '';
}

async function point(root: Locator, key: string): Promise<[number, number] | null> {
  const raw = await data(root, key);
  if (!raw) return null;
  const [x, y] = raw.split(',').map(Number);
  return [x ?? 0, y ?? 0];
}

/** What has the focus, by its `data-action` ('' when it has none). */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.action ?? '');

/** Step the focus with a d-pad button until the thing with this `data-key` has it. */
async function focusKey(page: Page, button: number, key: string): Promise<void> {
  const has = (): Promise<string> =>
    page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.key ?? '');
  for (let i = 0; i < 16 && (await has()) !== key; i++) await press(page, button);
  expect(await has()).toBe(key);
}

/** Step the focus with a d-pad button until `id` has it. */
async function focusWith(page: Page, button: number, id: string): Promise<void> {
  for (let i = 0; i < 16 && (await focused(page)) !== id; i++) await press(page, button);
  expect(await focused(page)).toBe(id);
}

/**
 * Walk the hearth with the left stick toward a point (or the gold marker) until `done` says so:
 * a closed loop on the hero's published position, stepping round what is in the way.
 */
async function walk(
  page: Page,
  target: [number, number] | 'goal',
  done: () => Promise<boolean>,
  seconds = 16,
): Promise<void> {
  const root = hearth(page);
  const until = Date.now() + seconds * 1000;
  let last = '';
  let stuckSince = 0;
  let aroundUntil = 0;
  try {
    while (Date.now() < until) {
      if (await done()) return;
      const hero = await point(root, 'hero');
      const to = target === 'goal' ? await point(root, 'goal') : target;
      if (hero && to) {
        const dx = to[0] - hero[0];
        const dy = to[1] - hero[1];
        const d = Math.hypot(dx, dy) || 1;
        const now = Date.now();
        const at = `${hero[0]},${hero[1]}`;
        if (at !== last) {
          last = at;
          stuckSince = now;
        } else if (now - stuckSince > 500 && now > aroundUntil) {
          aroundUntil = now + 700;
        }
        // Something solid in the way: slide along it, as a thumb would.
        if (now < aroundUntil) await stick(page, -dy / d, dx / d);
        else if (d < 30) await stick(page, 0, 0);
        else await stick(page, dx / d, dy / d);
      }
      await page.waitForTimeout(60);
    }
  } finally {
    await stick(page, 0, 0);
  }
  const where = `hero ${await data(root, 'hero')}, prompt "${await data(root, 'prompt')}"`;
  expect(await done(), `walked to ${String(target)} in ${seconds}s (${where})`).toBe(true);
}

const promptIs =
  (page: Page, kind: string): (() => Promise<boolean>) =>
  async () =>
    (await data(hearth(page), 'prompt')) === kind;

interface HearthHook {
  state(): {
    pack: { berries: number };
    stock: Record<string, number>;
    nodes: { res: string; amount: number }[];
    buildings: { kind: string; built: boolean }[];
    keepers: { id: string; pin: string | null }[];
  };
  scene: { spots: { kind: string; id: number; x: number; y: number }[]; spotN: number };
}

/** A later day at the hearth: the first visit done, Twigjack home. Dev build. */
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
  await expect(hearth(page)).toBeVisible();
  await expect(hearth(page)).toHaveAttribute('data-lit', '1');
}

const hearthState = <T>(page: Page, read: (hook: HearthHook) => T): Promise<T> =>
  page.evaluate(
    (src) =>
      (new Function(`return (${src})`)() as (hook: HearthHook) => T)(
        (window as unknown as { __hwHearth: HearthHook }).__hwHearth,
      ),
    read.toString(),
  );

/** Where the nearest full node of a kind stands. */
async function nodeAt(page: Page, res: string): Promise<[number, number]> {
  return page.evaluate((want) => {
    const hook = (window as unknown as { __hwHearth: HearthHook }).__hwHearth;
    const s = hook.state();
    let best: [number, number] = [0, 0];
    let bestD = Number.POSITIVE_INFINITY;
    for (const spot of hook.scene.spots.slice(0, hook.scene.spotN)) {
      if (spot.kind !== 'node') continue;
      const n = s.nodes[spot.id];
      if (!n || n.res !== want || n.amount < 1) continue;
      const d = Math.hypot(spot.x, spot.y);
      if (d < bestD) {
        bestD = d;
        best = [spot.x, spot.y];
      }
    }
    return best;
  }, res);
}

test.describe('gamepad', () => {
  test.beforeEach(async ({ page }) => {
    await plugPad(page);
  });

  test('the title, the first pages and the hearthstone, on the pad alone', async ({ page }) => {
    test.setTimeout(90_000);
    // The production build: what players get.
    await boot(page);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(overlay(page)).toHaveAttribute('data-device', 'keys');

    // The d-pad walks the menu both ways, and the stick does too.
    const first = await focused(page);
    expect(first).toBe('new-story');
    await press(page, DOWN);
    expect(await focused(page)).not.toBe(first);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    await press(page, UP);
    expect(await focused(page)).toBe(first);
    await stick(page, 0, 1);
    await frames(page);
    await stick(page, 0, 0);
    await frames(page);
    expect(await focused(page)).not.toBe(first);

    // How to play, from the title: A opens it, and it names the pad's buttons.
    await focusWith(page, DOWN, 'how-to-play');
    await press(page, A);
    const how = panel(page, 'hw-how-panel');
    await expect(how).toBeVisible();
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText(['X', 'B', 'Y', 'A']);
    await shot(page, 'gamepad-r6/how-to-play-pad');
    // B goes back.
    await press(page, B);
    await expect(how).toHaveCount(0);

    // A on New story; A turns each page.
    await focusWith(page, UP, 'new-story');
    await press(page, A);
    const story = screen(page, 'story');
    await expect(story).toBeVisible();
    await expect(glyphs(story.locator('.hw-turn'))).toHaveText(['A']);
    for (let i = 0; i < 14 && (await story.count()) > 0; i++) {
      await press(page, A);
      await page.waitForTimeout(150);
    }
    await expect(story).toHaveCount(0);

    // The hearth: the stick carries the flame to the gold marker, and the prompt says A.
    const root = hearth(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-step', 'carryFlame');
    await walk(page, 'goal', promptIs(page, 'hearthstone'));
    await expect(glyphs(root.locator('.hw-hearth-prompt'))).toHaveText(['A']);
    await shot(page, 'gamepad-r6/hearth-first-prompt-pad');
    // Hold A to light it.
    await hold(page, A);
    await expect(root).toHaveAttribute('data-lit', '1');
    await release(page, A);
    await expect(root).toHaveAttribute('data-step', 'pickBerries');
  });

  test('prompts follow the hand: pad buttons on the pad, keys after a key press', async ({
    page,
  }) => {
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = screen(page, 'expedition');
    await expect(root).toBeVisible();
    const strike = glyphs(root.locator('.hwx-slot[data-act="strike"]'));
    const step = glyphs(root.locator('.hwx-slot[data-act="sidestep"]'));
    const cast = glyphs(root.locator('.hwx-slot[data-blessing="galeStep"]'));
    const eat = glyphs(root.locator('.hwx-pack'));

    // Before the pad is touched, the keys.
    await expect(strike).toHaveText(['J']);
    await expect(eat).toHaveText(['Q']);

    await press(page, RIGHT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    await expect(strike).toHaveText(['X']);
    await expect(step).toHaveText(['B']);
    await expect(cast).toHaveText(['LB']);
    await expect(eat).toHaveText(['Y']);
    await shot(page, 'gamepad-r6/road-hud-pad');

    // A key press puts the keys back; the stick alone brings the pad's names back.
    await page.keyboard.press('KeyD');
    await expect(overlay(page)).toHaveAttribute('data-device', 'keys');
    await expect(strike).toHaveText(['J']);
    await expect(step).toHaveText(['Space']);
    await expect(cast).toHaveText(['1']);
    await stick(page, 1, 0);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    await expect(strike).toHaveText(['X']);
    await stick(page, 0, 0);

    // How to play: a column for each, and the notes in the buttons of the hand in use. Y eats
    // and Plans is the right stick pressed in: no button is named twice (D-046).
    const how = await openHow(page);
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText(['X', 'B', 'Y', 'A']);
    await expect(padColumn(how)).toHaveText([
      'Left stick or d-pad',
      'A',
      'X',
      'B',
      'LBRBLTRT',
      'Y',
      'Start',
      'D-pad or stick to move. A chooses, B goes back.',
    ]);
    await shot(page, 'join-r7/how-pad-road-1280');
    await page.keyboard.press('ArrowDown');
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText(['J', 'Space', 'Q', 'E']);
  });

  test("a pad family's own names: Cross and Circle on a DualSense, in the HUD and in How to play", async ({
    page,
  }) => {
    await plugPad(page, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)');
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = screen(page, 'expedition');
    await expect(root).toBeVisible();
    await press(page, RIGHT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    await expect(glyphs(root.locator('.hwx-slot[data-act="strike"]'))).toHaveText(['Square']);
    await expect(glyphs(root.locator('.hwx-slot[data-act="sidestep"]'))).toHaveText(['Circle']);
    await expect(glyphs(root.locator('.hwx-pack'))).toHaveText(['Triangle']);
    await shot(page, 'gamepad-r6/road-hud-dualsense');

    // The same names reach How to play: its notes and every row of its gamepad column.
    const how = await openHow(page);
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText([
      'Square',
      'Circle',
      'Triangle',
      'Cross',
    ]);
    await expect(padColumn(how)).toHaveText([
      'Left stick or d-pad',
      'Cross',
      'Square',
      'Circle',
      'L1R1L2R2',
      'Triangle',
      'Options',
      'D-pad or stick to move. Cross chooses, Circle goes back.',
    ]);
    await shot(page, 'join-r7/how-pad-dualsense-1280');
  });

  test("a Nintendo pad's own names reach How to play: B is the lower button", async ({ page }) => {
    await plugPad(page, 'Nintendo Switch Pro Controller (STANDARD GAMEPAD Vendor: 057e)');
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = screen(page, 'expedition');
    await expect(root).toBeVisible();
    await press(page, RIGHT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    // The standard mapping goes by where a button is: the lower one uses, and on this pad it
    // is lettered B.
    await expect(glyphs(root.locator('.hwx-slot[data-act="strike"]'))).toHaveText(['Y']);
    await expect(glyphs(root.locator('.hwx-pack'))).toHaveText(['X']);
    const how = await openHow(page);
    await expect(padColumn(how)).toHaveText([
      'Left stick or d-pad',
      'B',
      'Y',
      'A',
      'LRZLZR',
      'X',
      '+',
      'D-pad or stick to move. B chooses, A goes back.',
    ]);
    await shot(page, 'join-r7/how-pad-nintendo-1280');
  });

  test('How to play says "Not in this place" where no pad button does a thing', async ({
    page,
  }) => {
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    await expect(screen(page, 'expedition')).toBeVisible();
    // Every action has a pad button in every place today (D-046). A place that takes one away
    // (here: Eat left with its key only) must say so, never borrow the key's name.
    await page.evaluate(() => {
      type Hw = {
        __hw: { input: { pushContext(name: string, ctx: { bindings: object }): () => void } };
      };
      (window as unknown as Hw).__hw.input.pushContext('no-pad-eat', {
        bindings: { eat: [{ key: 'KeyQ' }] },
      });
    });
    await press(page, RIGHT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    const how = await openHow(page);
    const eat = how.locator('.hw-controls tbody tr', { hasText: 'Eat a berry' });
    await expect(eat.locator('td[data-col="pad"]')).toHaveText('Not in this place');
    await expect(eat.locator('td[data-col="keys"]')).toHaveText('Q');
    await expect(padColumn(how).filter({ hasText: 'Not in this place' })).toHaveCount(1);
  });

  test('a hearth task: gather by hold, the plans page, set one down, a keeper', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await laterDay(page);
    const root = hearth(page);
    await press(page, LEFT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');

    // Gather: the stick walks to a bush, the prompt says hold A, a tap picks nothing, a hold
    // picks.
    const bush = await nodeAt(page, 'berries');
    await walk(page, bush, promptIs(page, 'node'), 20);
    await expect(root.locator('.hw-hearth-prompt')).toContainText(/Hold.+to pick berries/);
    await expect(glyphs(root.locator('.hw-hearth-prompt'))).toHaveText(['A']);
    await shot(page, 'gamepad-r6/hearth-gather-pad');
    // What is picked is in the store at once (D-055).
    const berries = () => hearthState(page, (hook) => hook.state().stock.berries ?? 0);
    const had = await berries();
    await press(page, A);
    await page.waitForTimeout(500);
    expect(await berries()).toBe(had);
    await hold(page, A);
    await expect.poll(berries, { intervals: [50] }).toBeGreaterThan(had);
    await release(page, A);

    // The chip asks for a nest, and says where the plans are: a page of the book.
    await expect(root).toHaveAttribute('data-step', 'openPlans');
    await expect(root.locator('.hw-objective')).toContainText('plans page');
    const book = panel(page, 'hw-menu-panel');
    // Y eats here as on the road (D-046): a bite is taken, and no panel opens.
    const bites = async () => Number(await data(root, 'bites')) || 0;
    const bitesBefore = await bites();
    await press(page, Y);
    await expect.poll(bites).toBeGreaterThan(bitesBefore);
    await expect(root).toHaveAttribute('data-eating', '1');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    // Start opens the book; RB turns to Plans.
    await press(page, START);
    await expect(book).toBeVisible();
    await turnTo(page, 'Plans');
    await shot(page, 'gamepad-r6/hearth-plans-pad');
    // B puts the book away; Start opens it again, on the page it was left at.
    await press(page, B);
    await expect(book).toHaveCount(0);
    await expect(async () => {
      await press(page, START);
      await expect(book).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await turnTo(page, 'Plans');
    // The d-pad finds the nest, A takes it in hand.
    await focusKey(page, DOWN, 'plan:nest');
    await press(page, A);
    await expect(book).toHaveCount(0);
    await expect(root).toHaveAttribute('data-placing', 'nest');

    // B is Sidestep here as on the road (D-046): with a plan in both hands it says so, and
    // neither sets the plan down nor puts it away. (The panel that handed the plan over
    // swallows buttons for a moment as it shuts.)
    await expect(async () => {
      await press(page, B);
      await expect(root.locator('.hw-hearth-prompt')).toContainText('hands are full', {
        timeout: 1000,
      });
    }).toPass({ timeout: 10_000 });
    await expect(root).toHaveAttribute('data-placing', 'nest');
    // Start puts the plan away, the book stays shut, and nothing was set down.
    await expect(async () => {
      await press(page, START);
      await expect(root).toHaveAttribute('data-placing', '', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await expect(book).toHaveCount(0);
    expect(await hearthState(page, (hook) => hook.state().buildings.length)).toBe(
      await hearthState(page, (hook) => hook.state().buildings.filter((b) => b.built).length),
    );

    // Again, and this time the stick carries it to a spot that fits; A sets it down.
    await expect(async () => {
      await press(page, START);
      await expect(book).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await turnTo(page, 'Plans');
    await focusKey(page, DOWN, 'plan:nest');
    await press(page, A);
    await expect(root).toHaveAttribute('data-placing', 'nest');
    await walk(page, [-450, 420], promptIs(page, 'place'));
    await expect(glyphs(root.locator('.hw-hearth-prompt'))).toHaveText(['A']);
    await shot(page, 'gamepad-r6/hearth-place-pad');
    await press(page, A);
    await expect(root).toHaveAttribute('data-placing', '');
    await expect(root).toHaveAttribute('data-step', 'raisePlan');
    expect(
      await hearthState(page, (hook) =>
        hook.state().buildings.some((b) => b.kind === 'nest' && !b.built),
      ),
    ).toBe(true);

    // Raise it by hand: A looks at the site, and A again on "Help raise it".
    await walk(page, 'goal', promptIs(page, 'site'));
    const card = page.locator('.tc-panel [data-place]');
    await expect(async () => {
      await press(page, A);
      await expect(card).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await focusWith(page, DOWN, 'help');
    await press(page, A);
    await expect(card).toHaveCount(0);
    await expect
      .poll(
        () =>
          hearthState(page, (hook) =>
            hook.state().buildings.some((b) => b.kind === 'nest' && b.built),
          ),
        { timeout: 40_000 },
      )
      .toBe(true);

    // The keepers are a page of the book; A on Twigjack's row opens its place; B goes back to
    // the page, B again shuts the book.
    await expect(async () => {
      await press(page, START);
      await expect(book).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await turnTo(page, 'Keepers');
    await focusKey(page, DOWN, 'keeper:twigjack');
    await press(page, A);
    await expect(card).toBeVisible();
    await expect(card.locator('[data-part="who"]')).toContainText('Twigjack');
    await shot(page, 'gamepad-r6/hearth-ledger-pad');
    await press(page, B);
    await expect(card).toHaveCount(0);
    await expect(book).toBeVisible();
    await press(page, B);
    await expect(book).toHaveCount(0);
    await expect(root).toHaveAttribute('data-placing', '');

    // How to play, read at the hearth: the pad column never borrows a key's name (it read "Q"
    // for Eat), and it is the road's column to the letter: one set of controls.
    const how = await openHow(page);
    await expect(padColumn(how)).toHaveText([
      'Left stick or d-pad',
      'A',
      'X',
      'B',
      'LBRBLTRT',
      'Y',
      'Start',
      'D-pad or stick to move. A chooses, B goes back.',
    ]);
    await expect(padColumn(how).filter({ hasText: 'Not in this place' })).toHaveCount(0);
    await shot(page, 'join-r7/how-pad-hearth-1280');
    const cells = await how
      .locator('.hw-controls tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.querySelector('td[data-col="keys"] .hw-key')?.textContent ?? '',
          row.querySelector('td[data-col="pad"]')?.textContent ?? '',
        ]),
      );
    expect(cells.length).toBeGreaterThan(6);
    for (const [keys, pad] of cells) if (keys) expect(pad).not.toBe(keys);
    expect(cells.map(([, pad]) => pad)).toContain('Start');
  });

  test('the whole fighting kit at the hearth, by pad: the road buttons, and a real bite', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    const root = hearth(page);
    // Two berries in the pack and Gale Step carried, as the keys test has it.
    await page.evaluate(() => {
      const hook = (
        window as unknown as {
          __hwHearth: {
            state(): { pack: { berries: number }; loadout: (string | null)[] };
            changed(): void;
          };
        }
      ).__hwHearth;
      const s = hook.state();
      s.pack.berries = 2;
      s.loadout[0] = 'galeStep';
      hook.changed();
    });
    const fact = async (name: string): Promise<number> => Number(await data(root, name)) || 0;
    // Every berry the hearth has, in the pack or the store: a bite at home takes one (D-055).
    const berries = () =>
      page.evaluate(() => {
        const s = (
          window as unknown as {
            __hwHearth: { state(): { pack: { berries: number }; stock: { berries?: number } } };
          }
        ).__hwHearth.state();
        return s.pack.berries + (s.stock.berries ?? 0);
      });
    const had = await berries();
    await press(page, LEFT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    await expect(root).toHaveAttribute('data-fight', '');

    // The bar names the pad's buttons, the same ones as on the road.
    const bar = root.locator('.hw-hearth-fight');
    await expect(glyphs(bar.locator('.hwx-slot[data-act="strike"]'))).toHaveText(['X']);
    await expect(glyphs(bar.locator('.hwx-slot[data-act="sidestep"]'))).toHaveText(['B']);
    await expect(glyphs(bar.locator('.hwx-slot[data-blessing="galeStep"]'))).toHaveText(['LB']);
    await expect(root.locator('.hw-key[data-pad-act="eat"]:visible')).toHaveText(['Y']);

    // The stick walks to the straw Hollow; the prompt says what it is for.
    await walk(page, [-108, 560], promptIs(page, 'practice'), 20);
    await expect(root.locator('.hw-hearth-prompt')).toContainText('straw Hollow');
    await expect(glyphs(root.locator('.hw-hearth-prompt'))).toHaveText(['X']);
    await shot(page, 'join-r7/hearth-kit-pad-1280');

    // X strikes, held: the swings land on the figure.
    await hold(page, X);
    await expect.poll(() => fact('figure-hits'), { timeout: 15_000 }).toBeGreaterThan(0);
    await release(page, X);
    await frames(page);
    // B sidesteps. (A press in the middle of a swing's recovery is not taken, here as on the
    // road: press until one is.)
    const steps = await fact('sidesteps');
    await expect(async () => {
      await press(page, B);
      await expect.poll(() => fact('sidesteps'), { timeout: 1500 }).toBeGreaterThan(steps);
    }).toPass({ timeout: 20_000 });
    // LB calls the carried blessing.
    const casts = await fact('casts');
    await expect(async () => {
      await press(page, LB);
      await expect.poll(() => fact('casts'), { timeout: 1500 }).toBeGreaterThan(casts);
    }).toPass({ timeout: 20_000 });
    await expect(root).toHaveAttribute('data-cast', 'galeStep');
    // Y eats.
    const bites = await fact('bites');
    const bites2 = () => fact('bites');
    await expect(async () => {
      await press(page, Y);
      await expect.poll(() => fact('bites'), { timeout: 1500 }).toBeGreaterThan(bites);
    }).toPass({ timeout: 20_000 });
    await expect(root).toHaveAttribute('data-eating', '1');
    // No fighting button opened a panel or took up a plan. The bite was a real one: one berry
    // fewer at the hearth, as by keys. (Whether it left the pack or the store is the rules'
    // business: the pack is drawn from first and the two are one count at home.)
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(root).toHaveAttribute('data-placing', '');
    expect(await bites2()).toBeGreaterThan(bites);
    await expect.poll(berries).toBe(had - (await bites2()) + bites);
  });

  test('a road fight: strike, sidestep, a blessing and a berry', async ({ page }) => {
    test.setTimeout(90_000);
    // The Greenwake dev route sets out with Gale Step and a packed pack.
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = screen(page, 'expedition');
    await expect(root).toBeVisible();
    const fact = async (name: string) => Number(await root.getAttribute(`data-${name}`));

    // The stick walks.
    const x0 = await fact('tx');
    await stick(page, 1, 0);
    await expect.poll(() => fact('tx')).toBeGreaterThan(x0 + 150);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');

    // LB casts the carried blessing: its slot starts to cool.
    const slot = root.locator('.hwx-slot[data-blessing="galeStep"]');
    await expect(slot).toHaveAttribute('data-state', 'ready');
    await stick(page, 0, 0);
    await press(page, LB);
    await expect(slot).not.toHaveAttribute('data-state', 'ready');

    // The lane is shut in by a hedge, and its lamp stands beside the start: the stick walks
    // to it, the prompt names A, a press lights nothing and a hold lights it.
    await expect(root).toHaveAttribute('data-stones', '0/2');
    await expect(async () => {
      const dx = 470 - (await fact('tx'));
      const dy = 350 - (await fact('ty'));
      const d = Math.hypot(dx, dy);
      await stick(page, d > 40 ? dx / d : 0, d > 40 ? dy / d : 0);
      expect(d).toBeLessThanOrEqual(40);
    }).toPass({ timeout: 20_000, intervals: [50] });
    await expect(root).toHaveAttribute('data-prompt', 'light');
    await expect(root.locator('.hwx-prompt')).toContainText('to light the lamp');
    await expect(glyphs(root.locator('.hwx-prompt'))).toHaveText(['A']);
    await press(page, A);
    await expect(root).toHaveAttribute('data-stones', '0/2');
    await hold(page, A);
    await expect(root).toHaveAttribute('data-stones', '1/2', { timeout: 8000 });
    await release(page, A);

    // Through where the hedge stood. X strikes the first Hollow that comes.
    await stick(page, 1, 0);
    await expect.poll(() => fact('hollows'), { timeout: 30_000 }).toBeGreaterThan(0);
    await stick(page, 0, 0);
    await expect(async () => {
      await hold(page, X);
      await page.waitForTimeout(120);
      await release(page, X);
      await page.waitForTimeout(120);
      expect(await fact('hits')).toBeGreaterThan(0);
    }).toPass({ timeout: 30_000 });

    // B sidesteps the way the stick points.
    const x1 = await fact('tx');
    await stick(page, -1, 0);
    await hold(page, B);
    await expect.poll(() => fact('tx')).toBeLessThan(x1 - 60);
    await release(page, B);
    await stick(page, 0, 0);

    // Y eats: a berry leaves the pack, or the pack says why not (the flame is full).
    const berries = root.locator('.hwx-pack');
    const before = (await berries.textContent()) ?? '';
    await press(page, Y);
    await expect
      .poll(async () => (await berries.textContent()) !== before, { timeout: 5000 })
      .toBe(true);
    await shot(page, 'gamepad-r6/road-fight-pad');

    // Start pauses; B resumes, and the B that closed the menu is not a sidestep.
    await press(page, START);
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    const x2 = await fact('tx');
    await press(page, B);
    await expect(pause).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(Math.abs((await fact('tx')) - x2)).toBeLessThan(40);
  });

  test('a meadow: the stick walks up, A offers a berry, A walks home', async ({ page }) => {
    test.setTimeout(240_000);
    // The befriending is played where the Warden fell (D-064): the rules bot holds the fight,
    // hurried on the dev clock, and lets go when the Warden falls.
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=3&bot=1&seed=7&berries=4`);
    const road = screen(page, 'expedition');
    await expect(road).toHaveAttribute('data-glade', 'fight');
    await setQuery(page, 'bot', null);
    await fastForward(
      page,
      400,
      async () => (await road.getAttribute('data-glade').catch(() => null)) !== 'fight',
    );
    const root = screen(page, 'befriend');
    await expect(root).toBeVisible({ timeout: 20_000 });
    // The fight's buttons do nothing here: no berry is eaten, nothing is said.
    for (const b of [X, B, Y, LB]) await press(page, b);
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-startles', '0');
    /** Lean the stick toward the creature (it sits where the ring left it). */
    const lean = async (): Promise<void> => {
      const at = await root.evaluate((el) => [
        ...(el.getAttribute('data-hero') ?? '').split(',').map(Number),
        ...(el.getAttribute('data-seat') ?? '').split(',').map(Number),
      ]);
      const dx = (at[2] ?? 0) - (at[0] ?? 0);
      const dy = (at[3] ?? 0) - (at[1] ?? 0);
      const d = Math.hypot(dx, dy) || 1;
      await stick(page, dx / d, dy / d);
    };
    const looking = async () =>
      (await root.getAttribute('data-mood')) === 'curious' &&
      (await root.getAttribute('data-turning')) === null;

    // Walk up only while it looks, until the traveller is in the gold ring.
    for (let i = 0; i < 8 && (await root.getAttribute('data-near')) === null; i++) {
      await expect.poll(looking, { timeout: 30_000, intervals: [50] }).toBe(true);
      await lean();
      await expect
        .poll(async () => (await root.getAttribute('data-near')) !== null || !(await looking()), {
          intervals: [40],
        })
        .toBe(true);
      await stick(page, 0, 0);
    }
    await expect(root).toHaveAttribute('data-near', /.*/);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');

    // The prompt names A; A offers when it is curious.
    for (let offers = 0; offers < 12; offers++) {
      await expect
        .poll(
          async () => (await root.getAttribute('data-mood')) === 'friends' || (await looking()),
          {
            timeout: 30_000,
            intervals: [50],
          },
        )
        .toBe(true);
      if ((await root.getAttribute('data-mood')) === 'friends') break;
      if (offers === 0) {
        await expect(glyphs(root.locator('.hwx-prompt'))).toHaveText(['A']);
        await shot(page, 'gamepad-r6/meadow-offer-pad');
      }
      await press(page, A);
      await expect(root).toHaveAttribute('data-mood', /^(glad|friends)$/);
    }
    await expect(root).toHaveAttribute('data-mood', 'friends');
    await expect(root).toHaveAttribute('data-startles', '0');

    // The way home is offered with the pad's button on it, and A takes it.
    const home = root.locator('[data-action="walk-home"]');
    await expect(home).toBeVisible({ timeout: 15_000 });
    await expect(glyphs(home)).toHaveText(['A']);
    await press(page, A);
    await expect(screen(page, 'hearth')).toBeAttached({ timeout: 15_000 });
  });

  test('the map: the d-pad picks a stop, A sets out, B goes home', async ({ page }) => {
    test.setTimeout(60_000);
    await laterDay(page);
    await page.evaluate(() =>
      (window as unknown as { __hw: { flow: { openMap(): void } } }).__hw.flow.openMap(),
    );
    const map = screen(page, 'map');
    await expect(map).toBeVisible();
    await press(page, RIGHT);
    await expect(overlay(page)).toHaveAttribute('data-device', 'gamepad');
    // The stop arrows are named as the pad has them.
    await expect(glyphs(map).filter({ hasText: /^[←→]$/ })).toHaveCount(2);
    await shot(page, 'gamepad-r6/map-pad');
    const dest = await map.locator('[data-dest]').first().getAttribute('data-dest');
    await press(page, LEFT);
    await press(page, RIGHT);
    expect(await map.locator('[data-dest]').first().getAttribute('data-dest')).toBe(dest);
    // The stick picks a stop as the d-pad does: one push, one stop.
    const picked = () => map.locator('[data-dest]').first().getAttribute('data-dest');
    await press(page, RIGHT);
    const next = await picked();
    await press(page, LEFT);
    expect(await picked()).toBe(dest);
    if (next !== dest) {
      await stick(page, 1, 0);
      await expect.poll(picked).toBe(next);
      await stick(page, 0, 0);
      await frames(page);
      await stick(page, -1, 0);
      await expect.poll(picked).toBe(dest);
      await stick(page, 0, 0);
      await frames(page);
    }
    expect(next, 'a later day has more than one stop to pick').not.toBe(dest);

    // B goes home.
    await press(page, B);
    await expect(map).toHaveCount(0);
    await expect(hearth(page)).toBeVisible();

    // Back at the map, A on "Set out" sets out.
    await page.evaluate(() =>
      (window as unknown as { __hw: { flow: { openMap(): void } } }).__hw.flow.openMap(),
    );
    await expect(map).toBeVisible();
    await expect(async () => {
      const at = await focused(page);
      if (!at.startsWith('embark-')) await press(page, DOWN);
      expect(await focused(page)).toMatch(/^embark-/);
    }).toPass({ timeout: 10_000 });
    await press(page, A);
    // A light pack is asked about once: the d-pad picks the answer, A gives it.
    const ask = page.locator('.tc-panel.hw-confirm');
    const story = screen(page, 'story');
    const road = screen(page, 'expedition');
    await expect(road.or(ask).or(story)).toBeVisible({ timeout: 15_000 });
    if (await ask.isVisible()) {
      const yes = ask.getByRole('button', { name: 'Set out anyway' });
      for (let i = 0; i < 4 && !(await yes.evaluate((el) => el === document.activeElement)); i++) {
        await press(page, LEFT);
      }
      await expect(yes).toBeFocused();
      await press(page, A);
      await expect(road.or(story)).toBeVisible({ timeout: 15_000 });
    }
    // The region's page comes first on a first visit: A turns it.
    for (let i = 0; i < 8 && !(await road.isVisible()); i++) {
      await press(page, A);
      await frames(page);
    }
    await expect(road).toBeVisible({ timeout: 15_000 });
  });

  test('pause and settings: Start, the d-pad, A and B', async ({ page }) => {
    test.setTimeout(60_000);
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
    await expect(screen(page, 'expedition')).toBeVisible();
    const pause = panel(page, 'hw-pause-panel');
    const settings = panel(page, 'hw-settings-panel');

    // Start opens the book, B closes it, at once and again: no press is eaten, none counts
    // twice. On the road the focus starts on Close: nothing is one press from leaving.
    const close = pause.locator('.hw-frame-close');
    for (let i = 0; i < 3; i++) {
      await press(page, START);
      await expect(pause).toBeVisible();
      await expect(close).toBeFocused();
      await press(page, B);
      await expect(pause).toHaveCount(0);
    }
    // A on Close closes it too.
    await press(page, START);
    await expect(pause).toBeVisible();
    await press(page, A);
    await expect(pause).toHaveCount(0);

    // RB turns to Settings; down goes into the page.
    await press(page, START);
    await expect(pause).toBeVisible();
    await turnTo(page, 'Settings');
    await expect(settings).toBeVisible();
    await press(page, DOWN);
    await shot(page, 'gamepad-r6/settings-pad');

    // Left and right move a slider; down leaves it for the next row.
    const slider = settings.locator('input[type="range"]').first();
    await expect(slider).toBeFocused();
    const v0 = Number(await slider.inputValue());
    await press(page, LEFT);
    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(v0);
    await press(page, RIGHT);
    await expect.poll(async () => Number(await slider.inputValue())).toBe(v0);
    await press(page, DOWN);
    await expect(slider).not.toBeFocused();
    expect(Number(await slider.inputValue())).toBe(v0);

    // A ticks a box.
    const box = settings.locator('input[type="checkbox"]').first();
    for (let i = 0; i < 12 && !(await box.evaluate((el) => el === document.activeElement)); i++) {
      await press(page, DOWN);
    }
    await expect(box).toBeFocused();
    const was = await box.isChecked();
    await press(page, A);
    await expect.poll(() => box.isChecked()).toBe(!was);
    await press(page, A);
    await expect.poll(() => box.isChecked()).toBe(was);

    // B closes the book: Settings is a page of it, not a panel over it.
    await press(page, B);
    await expect(pause).toHaveCount(0);
    await expect(screen(page, 'expedition')).toBeVisible();
  });
});
