/**
 * Room at the hearth (D-049): the light's edge and what it means for a plan in hand, moving a
 * building by keys, by a click and by touch, and a hearth level arriving as a moment.
 *
 * The scene publishes what it shows on its HUD root (`data-placing`, `data-moving`,
 * `data-picking`, `data-cold`, `data-level-up`, …); the specs wait on those, never on time.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, screen, shot, tap } from './helpers';

const hud = (page: Page): Locator => screen(page, 'hearth');
const hint = (page: Page): Locator => hud(page).locator('.hw-hearth-prompt');
const moment = (page: Page): Locator => page.locator('.hw-moment[data-kind="hearth"]');

interface Building {
  uid: number;
  kind: string;
  x: number;
  y: number;
  built: boolean;
  progress: number;
  level: number;
  owner: string | null;
  waiting: Record<string, number>;
  paid: Record<string, number>;
}

interface Hook {
  state(): {
    rank: number;
    rankShown?: number;
    light: number;
    stock: Record<string, number>;
    buildings: Building[];
    keepers: { id: string; job: unknown; pin: string | null }[];
  };
  changed(): void;
  scene: { hero: { x: number; y: number }; cell: { x: number; y: number } };
}

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** A later day: the first visit done, Twigjack home. Dev build (`?scene=hearth`). */
async function laterDay(page: Page): Promise<void> {
  await boot(page, DEV_URL);
  await page.evaluate(() => {
    type Save = { progress: { tutorialDone: boolean; freed: string[]; befriended: string[] } };
    const { save } = (
      window as unknown as {
        __hw: { save: { update(fn: (d: Save) => void): void; flush(): void } };
      }
    ).__hw;
    save.update((d) => {
      d.progress.tutorialDone = true;
      d.progress.freed = ['highDraught'];
      d.progress.befriended = ['twigjack'];
    });
    save.flush();
  });
  await boot(page, `${DEV_URL}?scene=hearth`);
  await expect(hud(page)).toHaveAttribute('data-lit', '1');
}

const buildings = (page: Page): Promise<Building[]> =>
  page.evaluate(() =>
    (window as unknown as { __hwHearth: Hook }).__hwHearth
      .state()
      .buildings.map((b) => ({ ...b, waiting: { ...b.waiting }, paid: { ...b.paid } })),
  );

/** Where a world point is on the glass (client px). */
const glass = (page: Page, wx: number, wy: number): Promise<{ x: number; y: number }> =>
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

/**
 * Point at the middle of a grid cell (150 px cells, the hearthstone at the origin) until the
 * carried thing is shown there: the camera may still be easing, so the aim is taken again.
 */
async function pointAtCell(page: Page, cx: number, cy: number): Promise<void> {
  await expect(async () => {
    const at = await glass(page, cx * 150 + 75, cy * 150 + 75);
    await page.mouse.move(at.x + 1, at.y + 1);
    await page.mouse.move(at.x, at.y);
    await frames(page);
    const cell = await page.evaluate(() => {
      const c = (window as unknown as { __hwHearth: Hook }).__hwHearth.scene.cell;
      return [c.x, c.y];
    });
    expect(cell).toEqual([cx, cy]);
  }).toPass({ timeout: 10_000 });
}

/** A click as the game sees one: held across a few frames. */
async function press(page: Page): Promise<void> {
  await page.mouse.down();
  await frames(page);
  await frames(page);
  await page.mouse.up();
  await frames(page);
}

/** Stand the traveller somewhere (dev build): the walking itself is hearth.spec's business. */
async function standAt(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(
    ([x, y]) => {
      const hero = (window as unknown as { __hwHearth: Hook }).__hwHearth.scene.hero;
      hero.x = x;
      hero.y = y;
    },
    [x, y] as const,
  );
  await frames(page);
}

/** Take the nest's plan from the book's Plans page. */
async function takeNest(page: Page): Promise<void> {
  const book = page.locator('.tc-panel.hw-menu-panel');
  await expect(async () => {
    if ((await book.count()) === 0) await tap(page, 'Escape');
    await expect(book).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await book.locator('[role="tab"][data-tab="plans"]').click();
  await book.locator('.hw-up[data-up="plan:nest"] .hw-up-start').click();
  await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
}

/** Set a nest's plan down at a cell with the pointer, and say which building it became. */
async function setNestAt(page: Page, cx: number, cy: number): Promise<Building> {
  await takeNest(page);
  await pointAtCell(page, cx, cy);
  await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
  await expect(async () => {
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '', { timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  const nest = (await buildings(page)).find((b) => b.kind === 'nest');
  expect(nest).toBeDefined();
  return nest as Building;
}

/** The nest is raised (the hearth's own state: a card moves only what stands). */
async function raised(page: Page, uid: number): Promise<void> {
  await page.evaluate((id) => {
    const h = (window as unknown as { __hwHearth: Hook & { changed(): void } }).__hwHearth;
    const b = h.state().buildings.find((x) => x.uid === id) as unknown as {
      built: boolean;
    };
    b.built = true;
    h.changed();
  }, uid);
}

/** Stand before the building, Look, and "Move it" on its card: it is in both hands. */
async function startMove(
  page: Page,
  b: Building,
  look: () => Promise<void>,
  finger = false,
): Promise<void> {
  await expect(async () => {
    await standAt(page, b.x * 150 + 75, b.y * 150 + 260);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'building', { timeout: 1500 });
    await look();
    await expect(page.locator('.tc-panel [data-action="move"]')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  const move = page.locator('.tc-panel [data-action="move"]');
  await (finger ? move.tap() : move.click());
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  await expect(hud(page)).toHaveAttribute('data-moving', String(b.uid));
  // The camera eases after the traveller: wait until the picture is still, so that a spot
  // pointed at stays the spot.
  let last = await glass(page, 0, 0);
  await expect(async () => {
    await frames(page);
    const now = await glass(page, 0, 0);
    const still = Math.abs(now.x - last.x) + Math.abs(now.y - last.y) < 0.01;
    last = now;
    expect(still).toBe(true);
  }).toPass({ timeout: 10_000 });
}

test.describe('room at the hearth', () => {
  test('a plan in hand shows the light, and every spot that does not fit says the way out', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await takeNest(page);
    // The next level's ring is tagged, and the bar says what that level lights.
    await expect(hud(page).locator('[data-role="next-level"]')).toHaveText('Level 2');
    await expect(hud(page).locator('[data-role="next-lights"]')).toHaveText(
      /Level 2 lights \d+ more cells/,
    );
    // Free and lit: gold, and the prompt sets it down.
    await pointAtCell(page, -5, -1);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
    await expect(hint(page)).toContainText('In the light');
    await shot(page, 'space-r7/keys-1280-level1-lit');
    // The hearthstone's own ground, and the road: each says where to go instead.
    await pointAtCell(page, -1, -1);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'put-away');
    await expect(hint(page)).toContainText('hearthstone');
    await pointAtCell(page, -1, 3);
    await expect(hint(page)).toContainText('road');
    await shot(page, 'space-r7/keys-1280-level1-road');
    // Free, in the dark: not refused, and the line says which level lights it.
    await pointAtCell(page, 4, 1);
    await expect(hud(page)).toHaveAttribute('data-cold', 'ask');
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place-cold');
    await expect(hint(page)).toContainText('Raise the hearth to level 2');
    await shot(page, 'space-r7/keys-1280-level1-dark');
    // The first press only asks; the second line says what the dark costs.
    await expect(async () => {
      await tap(page, 'Enter');
      await expect(hud(page)).toHaveAttribute('data-cold', 'sure', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await expect(hud(page)).toHaveAttribute('data-placing', 'nest');
    await expect(hint(page)).toContainText('Outside the light');
    expect((await buildings(page)).some((b) => b.kind === 'nest')).toBe(false);
    // Back in the light, one press sets it down.
    await pointAtCell(page, -5, -1);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
    await tap(page, 'Enter');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    const nest = (await buildings(page)).find((b) => b.kind === 'nest');
    expect(nest && [nest.x, nest.y]).toEqual([-5, -1]);
    // With nothing in hand the tag and the note are gone.
    await expect(hud(page).locator('[data-role="next-level"]')).toBeHidden();
    await expect(hud(page).locator('[data-role="next-lights"]')).toBeHidden();
  });

  test('a building is lifted and set down by keys, free, with all it holds', async ({ page }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    const nest = await setNestAt(page, -5, -1);
    const stock = (): Promise<Record<string, number>> =>
      page.evaluate(() => ({
        ...(window as unknown as { __hwHearth: Hook }).__hwHearth.state().stock,
      }));
    const before = await stock();

    // A card moves what stands: Look at the nest, then "Move it".
    await raised(page, nest.uid);
    await startMove(page, nest, () => tap(page, 'e'));
    await shot(page, 'space-r7/keys-1280-pick');
    await expect(hud(page)).toHaveAttribute('data-placing', 'nest');

    // Carried like a plan: a fighting key says the hands are full, and nothing moves yet.
    await expect(async () => {
      await tap(page, 'Space');
      await expect(hint(page)).toContainText('hands are full', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    expect((await buildings(page)).find((b) => b.uid === nest.uid)).toMatchObject({
      x: nest.x,
      y: nest.y,
    });
    // Its own old ground does not block it; the road still does, and says so.
    await pointAtCell(page, nest.x + 1, nest.y);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
    await pointAtCell(page, -1, 3);
    await expect(hint(page)).toContainText('road');
    await expect(hint(page)).toContainText('put it back');
    // Backspace puts it back where it stood.
    await tap(page, 'Backspace');
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).toHaveAttribute('data-moving', '');
    expect((await buildings(page)).find((b) => b.uid === nest.uid)).toMatchObject({
      x: nest.x,
      y: nest.y,
    });

    // Again, and this time it is set down somewhere else: at once, and nothing is paid.
    await startMove(page, nest, () => tap(page, 'e'));
    await pointAtCell(page, -4, 2);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
    await expect(hint(page)).toContainText('to set it down');
    await shot(page, 'space-r7/keys-1280-carry');
    await expect(async () => {
      await tap(page, 'Enter');
      await expect(hud(page)).toHaveAttribute('data-moving', '', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await expect(hud(page)).toHaveAttribute('data-placing', '');
    await expect(hud(page)).toHaveAttribute('data-moved', '1');
    await expect(page.locator('.tc-toast').last()).toContainText('The nest stands here now');
    const all = await buildings(page);
    const moved = all.find((b) => b.uid === nest.uid);
    expect(moved).toMatchObject({
      x: -4,
      y: 2,
      kind: 'nest',
      owner: nest.owner,
      level: nest.level,
      paid: nest.paid,
    });
    expect(moved?.progress).toBeGreaterThanOrEqual(nest.progress);
    expect(all.filter((b) => b.kind === 'nest')).toHaveLength(1);
    expect(await stock()).toEqual(before);
  });

  test('a building moved from its card is set down with a click', async ({ page }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    const nest = await setNestAt(page, -5, -1);
    await raised(page, nest.uid);
    await startMove(page, nest, () => tap(page, 'e'));
    await pointAtCell(page, -4, 2);
    await expect(hud(page)).toHaveAttribute('data-prompt', 'place');
    await expect(async () => {
      await press(page);
      await expect(hud(page)).toHaveAttribute('data-moving', '', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    expect((await buildings(page)).find((b) => b.uid === nest.uid)).toMatchObject({ x: -4, y: 2 });
  });

  test('a hearth level arrives once: the light grows, then the moment, and no toast', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await laterDay(page);
    await expect(hud(page)).not.toHaveAttribute('data-level-up');
    // Enough light came home for level 2, as a homecoming would leave it.
    await page.evaluate(() => {
      const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
      const s = hook.state();
      s.light += 200;
      s.rank = 2;
      hook.changed();
    });
    await expect(hud(page)).toHaveAttribute('data-level-up', /grow|moment/);
    await expect(moment(page)).toBeVisible();
    await expect(hud(page)).toHaveAttribute('data-level-up', 'moment');
    await expect(hud(page)).toHaveAttribute('data-level-shown', '2');
    await expect(moment(page)).toContainText('The hearth grew');
    await expect(moment(page)).toContainText('Hearth level 2');
    await expect(moment(page)).toContainText(/The light reaches further/);
    // One telling: no toast says it as well.
    await expect(page.locator('.tc-toast', { hasText: 'hearth level' })).toHaveCount(0);
    await shot(page, 'space-r7/keys-1280-level-moment');
    // Let it go (it will not be let go by the press that was already down).
    await expect(async () => {
      await tap(page, 'Enter');
      await expect(moment(page)).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(hud(page)).not.toHaveAttribute('data-level-up');
    // The new level's ring stays a breath, tagged with the level after.
    await expect(hud(page).locator('[data-role="next-level"]')).toHaveText('Level 3');
    await shot(page, 'space-r7/keys-1280-level2-after');
    // It was watched, and that is kept: coming back does not show it again.
    const shown = await page.evaluate(
      () => (window as unknown as { __hwHearth: Hook }).__hwHearth.state().rankShown,
    );
    expect(shown).toBe(2);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(hud(page)).toHaveAttribute('data-lit', '1');
    await frames(page);
    await expect(hud(page)).not.toHaveAttribute('data-level-up');
    await expect(moment(page)).toHaveCount(0);
  });
});

test.describe('room at the hearth, by touch (667×375)', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  const use = (page: Page): Locator => page.locator('.hw-tb[data-touch="interact"]');

  /** A finger on a play button, down across a few frames. */
  async function tapUse(page: Page): Promise<void> {
    const box = await use(page).boundingBox();
    if (!box) throw new Error('no Use button');
    const cdp = await page.context().newCDPSession(page);
    const at = { id: 7, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const t = Date.now() / 1000;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await frames(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
      timestamp: t + 0.08,
    });
    await frames(page);
    await cdp.detach();
  }

  test('the same verbs move a building: Look, Move it, then Set, and Menu puts it back', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await laterDay(page);
    const root = hud(page);
    // A nest's plan, set down beside the traveller with Use.
    await page.locator('[data-touch="pause"]').tap();
    const book = page.locator('.tc-panel.hw-menu-panel');
    await book.locator('[role="tab"][data-tab="plans"]').tap();
    await book.locator('.hw-up[data-up="plan:nest"] .hw-up-start').tap();
    await expect(root).toHaveAttribute('data-placing', 'nest');
    await standAt(page, -500, 150);
    await expect(root).toHaveAttribute('data-prompt', 'place');
    await expect(use(page)).toContainText('Set');
    await shot(page, 'space-r7/touch-667-level1-plan');
    await expect(async () => {
      await tapUse(page);
      await expect(root).toHaveAttribute('data-placing', '', { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    const nest = (await buildings(page)).find((b) => b.kind === 'nest') as Building;
    expect(nest).toBeDefined();

    // Look at the nest that stands; "Move it" on its card puts it in both hands.
    await raised(page, nest.uid);
    await startMove(page, nest, () => tapUse(page), true);
    await shot(page, 'space-r7/touch-667-pick');
    // Menu puts it back (as Esc does by keys), and the book stays shut.
    await page.locator('.hw-tb[data-touch="pause"]').tap();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(root).toHaveAttribute('data-moving', '');
    await expect(root).toHaveAttribute('data-placing', '');
    expect((await buildings(page)).find((b) => b.uid === nest.uid)).toMatchObject({
      x: nest.x,
      y: nest.y,
    });

    // Lift it again, carry it across the meadow, and Use sets it down.
    await startMove(page, nest, () => tapUse(page), true);
    await standAt(page, 480, -420);
    await expect(root).toHaveAttribute('data-prompt', 'place');
    await expect(use(page)).toContainText('Set');
    await shot(page, 'space-r7/touch-667-carry');
    await expect(async () => {
      await tapUse(page);
      await expect(root).toHaveAttribute('data-moving', '', { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(root).toHaveAttribute('data-moved', '1');
    const moved = (await buildings(page)).find((b) => b.uid === nest.uid);
    expect(moved && (moved.x !== nest.x || moved.y !== nest.y)).toBe(true);
    expect(moved).toMatchObject({ owner: nest.owner, paid: nest.paid });
  });
});
