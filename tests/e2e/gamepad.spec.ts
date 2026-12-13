/**
 * The game on a gamepad, end to end: the title, the first page, a hearth task (gather by hold,
 * set a plan down), a road fight (strike, sidestep, a blessing, a berry), a meadow, the map,
 * pause and settings. And the page's words: prompts and how-to-play name the pad's buttons
 * while the pad is the hand in use, and the keys again after a key press.
 *
 * The pad here is a stand-in for `navigator.getGamepads()` with the standard mapping. It proves
 * the game reads the Gamepad API the way the spec lays it out; it is not a real pad (no driver,
 * no dead zone drift, no browser quirks).
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, screen, shot } from './helpers';

/** Standard mapping button indices. */
const A = 0;
const B = 1;
const X = 2;
const Y = 3;
const LB = 4;
const SELECT = 8;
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

/** Step the focus with a d-pad button until `id` has it. */
async function focusWith(page: Page, button: number, id: string): Promise<void> {
  for (let i = 0; i < 16 && (await focused(page)) !== id; i++) await press(page, button);
  expect(await focused(page)).toBe(id);
}

/** Step the focus with a d-pad button until `target` has it. */
async function focusOn(page: Page, button: number, target: Locator): Promise<void> {
  const has = () => target.evaluate((el) => el === document.activeElement);
  for (let i = 0; i < 16 && !(await has()); i++) await press(page, button);
  await expect(target).toBeFocused();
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

    // How to play: a column for each, and the notes in the buttons of the hand in use.
    await press(page, START);
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    await focusOn(page, DOWN, pause.getByRole('button', { name: 'How to play' }));
    await press(page, A);
    const how = panel(page, 'hw-how-panel');
    await expect(how).toBeVisible();
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText(['X', 'B', 'Y', 'A']);
    const padColumn = how.locator('.hw-controls tbody td[data-col="pad"]');
    await expect(padColumn).toHaveText([
      'Left stick or d-pad',
      'A',
      'X',
      'B',
      'LBRBLTRT',
      'Y',
      'Y',
      'Select',
      'Start',
      'D-pad, then A. B goes back.',
    ]);
    await page.keyboard.press('ArrowDown');
    await expect(glyphs(how.locator('[data-how="road"]'))).toHaveText(['J', 'Space', 'Q', 'E']);
  });

  test("a pad family's own names: Cross and Circle on a DualSense", async ({ page }) => {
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
  });

  test('a hearth task: gather by hold, open the plans, set one down, the ledger', async ({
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
    const berries = () => hearthState(page, (hook) => hook.state().pack.berries);
    await press(page, A);
    await page.waitForTimeout(500);
    expect(await berries()).toBe(0);
    await hold(page, A);
    await expect.poll(berries, { intervals: [50] }).toBeGreaterThan(0);
    await release(page, A);

    // The chip asks for a nest and names the pad's button for the plans.
    await expect(root).toHaveAttribute('data-step', 'openPlans');
    await expect(glyphs(action(page, 'plans'))).toHaveText(['Y']);
    await expect(glyphs(action(page, 'ledger'))).toHaveText(['Select']);
    await press(page, Y);
    const plans = panel(page, 'hw-plans-panel');
    await expect(plans).toBeVisible();
    await shot(page, 'gamepad-r6/hearth-plans-pad');
    // B puts the panel away; Y opens it again.
    await press(page, B);
    await expect(plans).toHaveCount(0);
    await expect(async () => {
      await press(page, Y);
      await expect(plans).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    // The d-pad finds the nest, A takes it in hand.
    await focusWith(page, DOWN, 'plan-nest');
    await press(page, A);
    await expect(plans).toHaveCount(0);
    await expect(root).toHaveAttribute('data-placing', 'nest');

    // B puts the plan away, and nothing was set down.
    await expect(async () => {
      await press(page, B);
      await expect(root).toHaveAttribute('data-placing', '', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    expect(await hearthState(page, (hook) => hook.state().buildings.length)).toBe(
      await hearthState(page, (hook) => hook.state().buildings.filter((b) => b.built).length),
    );

    // Again, and this time the stick carries it to a spot that fits; A sets it down.
    await expect(async () => {
      await press(page, Y);
      await expect(plans).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await focusWith(page, DOWN, 'plan-nest');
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

    // Raise it by hand: hold A at the site.
    await walk(page, 'goal', promptIs(page, 'site'));
    await hold(page, A);
    await expect
      .poll(
        () =>
          hearthState(page, (hook) =>
            hook.state().buildings.some((b) => b.kind === 'nest' && b.built),
          ),
        { timeout: 40_000 },
      )
      .toBe(true);
    await release(page, A);

    // Select opens the ledger; the d-pad and A give Twigjack a job; B closes it.
    const ledger = panel(page, 'hw-ledger-panel');
    await expect(async () => {
      await press(page, SELECT);
      await expect(ledger).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await focusWith(page, DOWN, 'pin-twigjack-lumber');
    await press(page, A);
    expect(await hearthState(page, (hook) => hook.state().keepers[0]?.pin ?? null)).toBe('lumber');
    await shot(page, 'gamepad-r6/hearth-ledger-pad');
    await press(page, B);
    await expect(ledger).toHaveCount(0);
    await expect(root).toHaveAttribute('data-placing', '');

    // How to play, read at the hearth: the pad column never borrows a key's name for a thing
    // no pad button does here (it read "Q" for Eat).
    await press(page, START);
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    await focusOn(page, DOWN, pause.getByRole('button', { name: 'How to play' }));
    await press(page, A);
    const how = panel(page, 'hw-how-panel');
    await expect(how).toBeVisible();
    const cells = await how
      .locator('.hw-controls tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.querySelector('td[data-col="keys"] .hw-key')?.textContent ?? '',
          row.querySelector('td[data-col="pad"]')?.textContent ?? '',
        ]),
      );
    expect(cells.length).toBeGreaterThan(8);
    for (const [keys, pad] of cells) if (keys) expect(pad).not.toBe(keys);
    expect(cells.map(([, pad]) => pad)).toContain('Select');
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

    // X strikes the first Hollow that comes.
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
    test.setTimeout(150_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4&berries=4`);
    const root = screen(page, 'befriend');
    await expect(root).toBeVisible();
    const looking = async () =>
      (await root.getAttribute('data-mood')) === 'curious' &&
      (await root.getAttribute('data-turning')) === null;

    // Walk right only while it looks, until the traveller is in the gold ring.
    for (let i = 0; i < 8 && (await root.getAttribute('data-near')) === null; i++) {
      await expect.poll(looking, { timeout: 30_000, intervals: [50] }).toBe(true);
      await stick(page, 1, 0);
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

    // Start pauses, B resumes, at once and again: no press is eaten, none counts twice.
    for (let i = 0; i < 3; i++) {
      await press(page, START);
      await expect(pause).toBeVisible();
      await expect(pause.getByRole('button', { name: 'Resume' })).toBeFocused();
      await press(page, B);
      await expect(pause).toHaveCount(0);
    }
    // A on Resume resumes too.
    await press(page, START);
    await expect(pause).toBeVisible();
    await press(page, A);
    await expect(pause).toHaveCount(0);

    // Down to Settings, A opens it.
    await press(page, START);
    await expect(pause).toBeVisible();
    await press(page, DOWN);
    await expect(pause.getByRole('button', { name: 'Settings' })).toBeFocused();
    await press(page, A);
    await expect(settings).toBeVisible();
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

    // B closes one panel at a time.
    await press(page, B);
    await expect(settings).toHaveCount(0);
    await expect(pause).toBeVisible();
    await press(page, B);
    await expect(pause).toHaveCount(0);
  });
});
