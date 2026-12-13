/**
 * The game by touch only, on landscape phones (844×390, 932×430) and a tablet (1180×820):
 * fingers on the screen, no key and no mouse. Start a story, walk with the left thumb, hold
 * Use, strike, pause and resume, fight on the road, and turn the device; then each way of
 * moving (free stick, fixed stick, tap to walk), left-handed, and the touch rows in Settings.
 *
 * Fingers are real touch events (CDP `Input.dispatchTouchEvent`), so two can be down at once:
 * the thumb on the stick while the other hand taps a button.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { CDPSession, Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, SCREENS_DIR, screen, shot } from './helpers';

const PHONE = { width: 844, height: 390 };
const BIG_PHONE = { width: 932, height: 430 };
const TABLET = { width: 1180, height: 820 };

test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

const overlay = (page: Page): Locator => page.locator('.tc-overlay');
const hands = (page: Page): Locator => page.locator('.hw-touch');
const hand = (page: Page, id: string): Locator => page.locator(`.hw-tb[data-touch="${id}"]`);
const hearth = (page: Page): Locator => screen(page, 'hearth');

/** By touch: Menu opens the book, and the Plans tab turns to the plans. */
async function takePlan(page: Page): Promise<void> {
  await hand(page, 'pause').tap();
  const book = page.locator('.tc-panel.hw-menu-panel');
  await expect(book).toBeVisible();
  await book.locator('[role="tab"][data-tab="plans"]').tap();
  await expect(book.locator('[data-page="plans"]')).toBeVisible();
}
const expedition = (page: Page): Locator => screen(page, 'expedition');

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Fingers on the glass. Each has an id; any number can be down together. */
class Fingers {
  private readonly down = new Map<number, { x: number; y: number }>();
  private constructor(private readonly cdp: CDPSession) {}

  static async on(page: Page): Promise<Fingers> {
    return new Fingers(await page.context().newCDPSession(page));
  }

  /**
   * A start or a move lists every finger that is down. An end lists only the fingers that
   * lift (Chromium ends the points it is given, and all of them when given none): the others
   * stay on the glass.
   */
  private send(
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    timestamp?: number,
    lifted?: { id: number; x: number; y: number },
  ): Promise<unknown> {
    const touchPoints = lifted
      ? [lifted]
      : [...this.down].map(([id, p]) => ({ id, x: p.x, y: p.y }));
    return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp });
  }

  /**
   * A quick tap: down and up 80 ms apart by the events' own clocks. (Headless Chromium can
   * take a few hundred ms to acknowledge a touch start, which would read as a hold.)
   */
  async tap(id: number, x: number, y: number): Promise<void> {
    const t = Date.now() / 1000;
    this.down.set(id, { x, y });
    await this.send('touchStart', t);
    this.down.delete(id);
    await this.send('touchEnd', t + 0.08, { id, x, y });
  }

  async press(id: number, x: number, y: number): Promise<void> {
    this.down.set(id, { x, y });
    await this.send('touchStart');
  }

  async move(id: number, x: number, y: number): Promise<void> {
    if (!this.down.has(id)) return;
    this.down.set(id, { x, y });
    await this.send('touchMove');
  }

  async lift(id: number): Promise<void> {
    const at = this.down.get(id);
    if (!at) return;
    this.down.delete(id);
    await this.send('touchEnd', undefined, { id, x: at.x, y: at.y });
  }

  /** Put a finger on the middle of an element. */
  async pressOn(id: number, target: Locator): Promise<void> {
    const box = await target.boundingBox();
    if (!box) throw new Error('nothing to press');
    await this.press(id, box.x + box.width / 2, box.y + box.height / 2);
  }
}

/** A quick tap on a play button with a second finger. */
async function tapHand(page: Page, fingers: Fingers, id: string): Promise<void> {
  await fingers.pressOn(9, hand(page, id));
  await frames(page);
  await fingers.lift(9);
  await frames(page);
}

/** The whole panel is on the phone's screen (once its opening has settled). */
async function expectOnPhone(el: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const b = await el.boundingBox();
      return b !== null && b.x >= 0 && b.y >= 0 && b.x + b.width <= 844 && b.y + b.height <= 390;
    })
    .toBe(true);
}

async function data(root: Locator, key: string): Promise<string> {
  return (await root.getAttribute(`data-${key}`)) ?? '';
}

async function point(root: Locator, key: string): Promise<[number, number] | null> {
  const raw = await data(root, key);
  if (!raw) return null;
  const [x, y] = raw.split(',').map(Number);
  return [x ?? 0, y ?? 0];
}

/**
 * The opening's staff step by touch: gather the wood, then Look at the store's workbench and
 * start the staff on its card (the bench works on alone).
 */
async function bindFirstStaff(page: Page, fingers: Fingers): Promise<void> {
  const root = hearth(page);
  const use = hand(page, 'interact');
  await expect(root).toHaveAttribute('data-step', 'gatherForGear');
  // At the marked log (a bush passed on the way also offers a pick: that is not it).
  const atGoal = async (): Promise<boolean> => {
    const hero = ((await data(root, 'hero')) ?? '').split(',').map(Number);
    const goal = ((await data(root, 'goal')) ?? '').split(',').map(Number);
    if (hero.length !== 2 || goal.length !== 2) return false;
    return Math.hypot((goal[0] ?? 0) - (hero[0] ?? 0), (goal[1] ?? 0) - (hero[1] ?? 0)) < 150;
  };
  for (let i = 0; i < 12 && (await data(root, 'step')) === 'gatherForGear'; i++) {
    await walk(
      page,
      fingers,
      'goal',
      async () =>
        ((await data(root, 'prompt')) === 'node' && (await atGoal())) ||
        (await data(root, 'step')) !== 'gatherForGear',
    );
    if ((await data(root, 'step')) !== 'gatherForGear') break;
    await fingers.pressOn(1, use);
    await page.waitForTimeout(900);
    await fingers.lift(1);
  }
  await expect(root).toHaveAttribute('data-step', 'makeGear');
  await walk(page, fingers, 'goal', async () => (await data(root, 'prompt')) === 'bench-start');
  // Look at the store: the staff's row is on its card, and one press starts it.
  await expect(async () => {
    await tapHand(page, fingers, 'interact');
    await expect(page.locator('.tc-panel [data-place]')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await page
    .locator('.tc-panel .hw-up[data-kind="gear"] .hw-up-start:not([disabled])')
    .first()
    .tap();
  await expect(
    page.locator('.tc-panel .hw-up[data-kind="gear"][data-state="making"]'),
  ).toBeVisible();
  await page.locator('.tc-panel [data-action="close"]').first().tap();
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  await expect(root).toHaveAttribute('data-step', 'strikeHollow');
}

/**
 * Walk the hearth with the left thumb toward a point (or the gold marker) until `done`. The
 * thumb comes down in the lower left and leans the way to go, steering by where the scene says
 * the hero is; when something solid is in the way it leans round it.
 */
async function walk(
  page: Page,
  fingers: Fingers,
  target: [number, number] | 'goal',
  done: () => Promise<boolean>,
  seconds = 20,
): Promise<void> {
  const root = hearth(page);
  const view = page.viewportSize() ?? PHONE;
  const ox = Math.round(view.width * 0.16);
  const oy = Math.round(view.height * 0.7);
  await fingers.press(0, ox, oy);
  const until = Date.now() + seconds * 1000;
  let last = '';
  let stuckSince = Date.now();
  let aroundUntil = 0;
  let ok = false;
  try {
    while (Date.now() < until) {
      if (await done()) {
        ok = true;
        break;
      }
      const hero = await point(root, 'hero');
      const to = target === 'goal' ? await point(root, 'goal') : target;
      if (hero && to) {
        let dx = to[0] - hero[0];
        let dy = to[1] - hero[1];
        const now = Date.now();
        const at = `${hero[0]},${hero[1]}`;
        if (at !== last) {
          last = at;
          stuckSince = now;
        } else if (now - stuckSince > 500 && now > aroundUntil) {
          aroundUntil = now + 700;
        }
        if (now < aroundUntil) [dx, dy] = Math.abs(dy) >= Math.abs(dx) ? [1, 0] : [0, 1];
        const len = Math.hypot(dx, dy) || 1;
        await fingers.move(0, ox + (dx / len) * 50, oy + (dy / len) * 50);
      }
      await page.waitForTimeout(60);
    }
  } finally {
    await fingers.lift(0);
  }
  const where = `hero ${await data(root, 'hero')}, prompt "${await data(root, 'prompt')}"`;
  expect(ok || (await done()), `walked to ${String(target)} (${where})`).toBe(true);
}

/** Title → New story → the prologue → the hearth, tapping. */
async function startStoryByTouch(page: Page): Promise<void> {
  await action(page, 'new-story').tap();
  const story = screen(page, 'story');
  await expect(story).toBeVisible();
  for (let i = 0; i < 12 && (await story.count()) > 0; i++) {
    const turn = action(page, 'turn-page');
    const last = (await turn.textContent())?.trim() === 'Begin';
    await turn.tap();
    if (last) break;
  }
  await expect(story).toHaveCount(0);
  await expect(hearth(page)).toBeVisible();
}

/**
 * Every visible play button is big enough for a thumb and inside the view. `least`: how many
 * there must be (one, Pause alone, before the hearthstone is lit and with nothing at hand).
 */
async function expectThumbSized(page: Page, least = 2): Promise<void> {
  const view = page.viewportSize() ?? PHONE;
  const boxes = await page
    .locator('.hw-tb:visible')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(boxes.length).toBeGreaterThanOrEqual(least);
  for (const b of boxes) {
    expect(b.width).toBeGreaterThanOrEqual(48);
    expect(b.height).toBeGreaterThanOrEqual(48);
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.top).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(view.width);
    expect(b.bottom).toBeLessThanOrEqual(view.height);
  }
}

/** No play button lies over a HUD chip the player has to read. */
async function expectHudClear(page: Page, chips: string): Promise<void> {
  const hits = await page.evaluate((selector) => {
    const out: string[] = [];
    const buttons = [...document.querySelectorAll<HTMLElement>('.hw-tb')].filter(
      (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden',
    );
    for (const chip of document.querySelectorAll<HTMLElement>(selector)) {
      if (chip.offsetParent === null) continue;
      const c = chip.getBoundingClientRect();
      if (c.width === 0) continue;
      for (const b of buttons) {
        const r = b.getBoundingClientRect();
        if (r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top) {
          out.push(`${b.dataset.touch} over ${chip.className}`);
        }
      }
    }
    return out;
  }, chips);
  expect(hits).toEqual([]);
}

type TouchPatch = Partial<{
  touchMove: 'float' | 'fixed' | 'tap';
  touchLeft: boolean;
  touchOpacity: number;
  touchHaptics: boolean;
}>;

/** Change a touch setting the way the Settings page does (dev build only). */
async function setTouch(page: Page, patch: TouchPatch): Promise<void> {
  await page.evaluate((p) => {
    (window as unknown as { __hw: { settings: { set(p: unknown): void } } }).__hw.settings.set(p);
  }, patch);
}

/** Where a world point is on the glass (dev build only). */
async function onGlass(page: Page, wx: number, wy: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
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
      const c = hw.surface.logicalToClient(s.x, s.y);
      return { x: c.x, y: c.y };
    },
    [wx, wy] as const,
  );
}

/** The world point under a place on the glass (dev build only). */
async function toWorld(page: Page, cx: number, cy: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([x, y]) => {
      type P = { x: number; y: number };
      const hw = (
        window as unknown as {
          __hw: {
            camera: { screenToWorld(x: number, y: number): P };
            surface: { clientToLogical(x: number, y: number): P };
          };
        }
      ).__hw;
      const l = hw.surface.clientToLogical(x, y);
      const w = hw.camera.screenToWorld(l.x, l.y);
      return { x: w.x, y: w.y };
    },
    [cx, cy] as const,
  );
}

/**
 * Where a Hollow stands on the glass right now, by the road's own answer (`hwHollowAt`), or
 * null. Looks only in the open field: right of `left`, clear of the chips and the buttons.
 */
async function hollowOnGlass(
  page: Page,
  left: number,
  right = PHONE.width - 280,
): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    ([x0, x1, y1]) => {
      type P = { x: number; y: number };
      const hw = (
        window as unknown as { __hw: { surface: { clientToLogical(x: number, y: number): P } } }
      ).__hw;
      const road = document.querySelector('.hw-screen[data-screen="expedition"]') as
        | (HTMLElement & { hwHollowAt?: (x: number, y: number) => number })
        | null;
      if (!road?.hwHollowAt) return null;
      for (let y = 70; y <= y1; y += 12) {
        for (let x = x0; x <= x1; x += 12) {
          const l = hw.surface.clientToLogical(x, y);
          if (road.hwHollowAt(l.x, l.y) >= 0) return { x, y };
        }
      }
      return null;
    },
    [left, right, PHONE.height - 150] as const,
  );
}

/** A quick tap on the glass. */
async function tapGlass(page: Page, fingers: Fingers, x: number, y: number): Promise<void> {
  // Down and straight up: a tap is short (under TAP_MS), however slow the frames are.
  await fingers.tap(5, x, y);
  await frames(page);
}

const ROAD = `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`;
/** On `ROAD`: the wind lane over the first straight begins here (world px). */
const WIND_FROM = 420;
/**
 * On `ROAD`: a glow on the first straight, past the wind and before anything wakes. (The glow
 * nearest the start as the crow flies is across the drop, on the road's second bend.)
 */
const GLOW = { x: 1060, y: 1300 };

test.describe('touch', () => {
  test.beforeAll(() => {
    mkdirSync(join(SCREENS_DIR, 'touch-arpg'), { recursive: true });
    mkdirSync(join(SCREENS_DIR, 'shell-polish'), { recursive: true });
  });

  test('the first visit by touch: start, walk, hold, tap, strike, pause', async ({ page }) => {
    test.setTimeout(150_000);
    await boot(page);
    const fingers = await Fingers.on(page);

    // A touch device starts in touch mode, and the title has no play buttons: it is tapped.
    await expect(overlay(page)).toHaveAttribute('data-input', 'touch');
    await expect(hands(page)).toBeHidden();
    await shot(page, 'touch-844-title');
    await startStoryByTouch(page);

    // The hands are out, and the first prompt speaks of a thumb, not of keys.
    const root = hearth(page);
    await expect(hands(page)).toBeVisible();
    await expect(root).toHaveAttribute('data-step', 'carryFlame');
    await expect(root.locator('.hw-hearth-prompt')).toContainText('your left thumb');
    await expect(root.locator('.hw-hearth-prompt .hw-key:visible')).toHaveCount(1);
    // No fire yet, and nothing at hand: no fighting buttons, and no Use.
    await expectThumbSized(page, 1);
    await expect(hand(page, 'strike')).toBeHidden();
    await expect(hand(page, 'interact')).toBeHidden();
    await expectHudClear(page, '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip');
    await shot(page, 'touch-844-hearth-first');

    // Walk to the hearthstone. The Use button wakes and says what it will do.
    await walk(page, fingers, 'goal', async () => (await data(root, 'prompt')) === 'hearthstone');
    await expect(root).toHaveAttribute('data-step', 'lightHearthstone');
    const use = hand(page, 'interact');
    await expect(use).toHaveAttribute('data-live', '');
    await expect(use).toBeVisible();
    await expect(use).toContainText('Light');
    await expect(use).toContainText('hold');
    await expect(use).toHaveAttribute('data-hold', '');
    // The prompt names the button as it reads.
    await expect(root.locator('.hw-hearth-prompt')).toContainText('to light the hearthstone');
    await expect(root.locator('.hw-hearth-prompt .hw-key[data-for="touch"]')).toHaveText('Light');
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip');
    await shot(page, 'touch-844-hearth-hold');

    // Hold it to light the stone, with the walking thumb still resting on the glass. The
    // finger slides a little off the button on the way, and the hold goes on: the ring fills.
    await fingers.press(0, 130, 290);
    const box = await use.boundingBox();
    if (!box) throw new Error('no Use button');
    const ux = box.x + box.width / 2;
    const uy = box.y + box.height / 2;
    await fingers.press(1, ux, uy);
    await expect(use).toHaveAttribute('data-down', '');
    await fingers.move(1, ux - box.width / 2 - 24, uy - 10);
    await expect(use).toHaveAttribute('data-down', '');
    await expect
      .poll(() => use.evaluate((el) => Number(el.style.getPropertyValue('--hold'))))
      .toBeGreaterThan(0.2);
    await shot(page, 'touch-844-hearth-holding');
    await expect(root).toHaveAttribute('data-lit', '1');
    await fingers.lift(1);
    await fingers.lift(0);
    await expect(root).toHaveAttribute('data-step', 'pickBerries');
    // The fire is lit: the fighting buttons are out, as on the road.
    await expect(hand(page, 'strike')).toBeVisible();
    await expect(hand(page, 'sidestep')).toBeVisible();

    // Pick berries: hold Use, as everywhere.
    for (let i = 0; i < 6 && (await data(root, 'step')) === 'pickBerries'; i++) {
      await walk(
        page,
        fingers,
        'goal',
        async () =>
          (await data(root, 'prompt')) === 'node' || (await data(root, 'step')) !== 'pickBerries',
      );
      if ((await data(root, 'step')) !== 'pickBerries') break;
      await expect(root.locator('.hw-hearth-prompt')).toContainText('Hold');
      await expect(use).toContainText('hold');
      await fingers.pressOn(1, use);
      await page.waitForTimeout(900);
      await fingers.lift(1);
    }
    await bindFirstStaff(page, fingers);
    await expect(root).toHaveAttribute('data-step', 'strikeHollow');

    // Pause and resume, by touch, in the middle of it.
    const pause = panel(page, 'hw-pause-panel');
    await hand(page, 'pause').tap();
    await expect(pause).toBeVisible();
    await expect(hands(page)).toBeHidden();
    await shot(page, 'touch-844-pause');
    await pause.locator('.hw-frame-close').tap();
    await expect(pause).toHaveCount(0);
    await expect(hands(page)).toBeVisible();

    // The first Hollow: walk up and strike it.
    await page.waitForTimeout(600);
    const foe = await point(root, 'goal');
    expect(foe).not.toBeNull();
    if (!foe) return;
    await walk(page, fingers, foe, async () => {
      const hero = await point(root, 'hero');
      return hero !== null && Math.hypot(hero[0] - foe[0], hero[1] - foe[1]) < 190;
    });
    await shot(page, 'touch-844-hearth-strike');
    // A finger that slides far off Strike lets go; sliding back on presses again.
    const sb = await hand(page, 'strike').boundingBox();
    if (!sb) throw new Error('no Strike button');
    await fingers.press(2, sb.x + sb.width / 2, sb.y + sb.height / 2);
    await expect(hand(page, 'strike')).toHaveAttribute('data-down', '');
    await fingers.move(2, sb.x - 140, sb.y - 60);
    await expect(hand(page, 'strike')).not.toHaveAttribute('data-down', '');
    await fingers.move(2, sb.x + sb.width / 2, sb.y + sb.height / 2);
    await expect(hand(page, 'strike')).toHaveAttribute('data-down', '');
    await fingers.lift(2);
    await expect(hand(page, 'strike')).not.toHaveAttribute('data-down', '');
    for (let i = 0; i < 20 && (await data(root, 'step')) === 'strikeHollow'; i++) {
      await tapHand(page, fingers, 'strike');
      await page.waitForTimeout(330);
    }
    await expect(root).toHaveAttribute('data-step', 'takeRoad');

    // The road sign opens the map, and the map is tapped: no play buttons there.
    await walk(page, fingers, 'goal', async () => (await data(root, 'prompt')) === 'sign');
    await tapHand(page, fingers, 'interact');
    await expect(
      page.locator('.hw-screen[data-screen="map"], .hw-screen[data-stub="map"]'),
    ).toBeVisible();
    await expect(hands(page)).toBeHidden();
    await shot(page, 'touch-844-map');
  });

  test('Pause opens under a slow thumb and a quick one, and stays open', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(hands(page)).toBeVisible();
    const fingers = await Fingers.on(page);
    const pause = panel(page, 'hw-pause-panel');
    const box = await hand(page, 'pause').boundingBox();
    if (!box) throw new Error('no Pause button');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    // A real thumb rests on the glass for many frames. The menu must not open under it and
    // then take the same tap's click as a click outside the menu, which closes it.
    for (const ms of [0, 60, 180, 320]) {
      await fingers.press(3, x, y);
      if (ms > 0) await page.waitForTimeout(ms);
      await fingers.lift(3);
      await expect(pause).toBeVisible();
      await frames(page);
      await frames(page);
      await expect(pause).toBeVisible();
      await expect(hands(page)).toBeHidden();
      await pause.locator('.hw-frame-close').tap();
      await expect(pause).toHaveCount(0);
      await expect(hands(page)).toBeVisible();
    }
  });

  test('on the road: the thumb walks, Step and Strike answer, the HUD stays clear', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(root).toBeVisible();
    await expect(hands(page)).toBeVisible();
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');
    // The scene's own key bar is put away: the buttons are the bar now.
    await expect(root.locator('.hwx-bar')).toBeHidden();
    // A first trip carries no blessing, so there is no blessing button.
    await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(0);

    const fingers = await Fingers.on(page);
    const x0 = await fact('tx');
    await fingers.press(0, 140, 280);
    await fingers.move(0, 196, 280);
    await expect.poll(() => fact('tx')).toBeGreaterThan(x0 + 150);

    // With the thumb still down, the other hand sidesteps and strikes.
    const x1 = await fact('tx');
    await tapHand(page, fingers, 'sidestep');
    await expect.poll(() => fact('tx')).toBeGreaterThan(x1 + 60);
    await tapHand(page, fingers, 'strike');
    await expect(root).toHaveAttribute('data-status', 'active');
    await expect(root).toHaveAttribute('data-face', 'right');

    // The first Hollow: the prompt names the button, and the button glows for it.
    await expect.poll(() => fact('hollows'), { timeout: 20_000 }).toBeGreaterThan(0);
    await expect(root).toHaveAttribute('data-prompt', 'lesson.strike');
    await expect(root.locator('.hwx-prompt')).toContainText('Strike');
    // In touch words: a phone has nothing to click, and no key to name.
    await expect(root.locator('.hwx-prompt')).not.toContainText(/click|mouse|key|press/i);
    await expect(hands(page)).toHaveAttribute('data-want', 'strike');
    await shot(page, 'touch-844-expedition');
    await fingers.lift(0);

    // A key puts the hands away and the keys back on the prompts; a finger brings them back.
    await page.keyboard.press('KeyD');
    await expect(overlay(page)).toHaveAttribute('data-input', 'keys');
    await expect(hands(page)).toBeHidden();
    await expect(root.locator('.hwx-bar')).toBeVisible();
    await fingers.press(0, 140, 280);
    await fingers.lift(0);
    await expect(overlay(page)).toHaveAttribute('data-input', 'touch');
    await expect(hands(page)).toBeVisible();
  });

  test('carried blessings are buttons, and a tap casts one', async ({ page }) => {
    // The Greenwake dev route sets out with what the campaign expects there: Gale Step.
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = expedition(page);
    await expect(root).toBeVisible();
    const slot = root.locator('.hwx-slot[data-blessing="galeStep"]');
    await expect(slot).toHaveCount(1);
    const buttons = page.locator('.hw-touch-blessings .hw-tb:visible');
    await expect(buttons).toHaveCount(1);
    await expect(buttons.locator('img')).toHaveAttribute('src', /.+/);
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');
    await shot(page, 'touch-844-expedition-blessings');

    // A tap casts it: the scene's own slot starts its cooldown, and the button shows it too.
    const fingers = await Fingers.on(page);
    await expect(slot).toHaveAttribute('data-state', 'ready');
    await tapHand(page, fingers, 'blessing1');
    await expect(slot).not.toHaveAttribute('data-state', 'ready');
    await expect(buttons.first()).not.toHaveAttribute('data-state', 'ready');

    // A dimmed slot (its keeper went without) still casts a tier lower: the button greys its
    // picture as the HUD does and keeps its cooldown sweep.
    const button = buttons.first();
    await expect(button).not.toHaveAttribute('data-dimmed');
    await slot.evaluate((el) => el.toggleAttribute('data-dimmed', true));
    await expect(button).toHaveAttribute('data-dimmed', '');
    await expect(button).toHaveAttribute('data-state', 'cooling');
    await expect(button.locator('img')).toHaveCSS('opacity', '0.4');
    const sweep = () =>
      button.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--cd')) || 0);
    expect(await sweep()).toBeGreaterThan(0);
    await slot.evaluate((el) => el.toggleAttribute('data-dimmed', false));
    await expect(button).not.toHaveAttribute('data-dimmed');
  });

  test('the tablet: the same hands, larger, clear of the page', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(TABLET);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(hearth(page)).toBeVisible();
    await expect(hands(page)).toBeVisible();
    await expectThumbSized(page, 1);
    await expectHudClear(page, '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip');
    await shot(page, 'touch-1180-hearth-first');

    await page.evaluate(() => {
      const { flow } = (
        window as unknown as { __hw: { flow: { completeTutorial(): void; toHearth(): void } } }
      ).__hw;
      flow.completeTutorial();
      flow.toHearth();
    });
    await expect(hearth(page)).not.toHaveAttribute('data-step', 'carryFlame');
    await expectHudClear(
      page,
      '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip, .hw-hearth-pack',
    );
    await shot(page, 'touch-1180-hearth');

    // The hearth's pages are in the book: Menu opens it, a tab turns the page. (Keepers and
    // Plans are pages only once there is a keeper or a plan; this hearth is a first day's.)
    await hand(page, 'pause').tap();
    const book = panel(page, 'hw-menu-panel');
    await expect(book).toBeVisible();
    await book.locator('[role="tab"][data-tab="hearth"]').tap();
    await expect(book.locator('[data-page="hearth"]')).toBeVisible();
    await expect(hands(page)).toBeHidden();
    await shot(page, 'touch-1180-ledger');
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-panel')).toBeHidden();

    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=7`);
    await expect(expedition(page)).toBeVisible();
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');
    await shot(page, 'touch-1180-expedition');
    await hand(page, 'pause').tap();
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await shot(page, 'touch-1180-pause');
  });

  test('a plan by touch: Menu, the Plans page, the plan, Use sets it down', async ({ page }) => {
    await boot(page, DEV_URL);
    // A hearth with one keeper home, so a nest is a plan the player has.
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
    await expect(hearth(page)).toBeVisible();
    const built = () =>
      page.evaluate(() =>
        (
          window as unknown as { __hwHearth: { state(): { buildings: { kind: string }[] } } }
        ).__hwHearth
          .state()
          .buildings.map((b) => b.kind)
          .join(),
      );
    expect(await built()).not.toContain('nest');

    const plans = page.locator('.tc-panel');
    await takePlan(page);
    // The page fits the phone.
    await expectOnPhone(plans);
    await shot(page, 'touch-844-plans');
    await plans.locator('.hw-up[data-up="plan:nest"] .hw-up-start').tap();
    await expect(plans).toBeHidden();

    // With the plan in hand the Menu button puts it away (the book stays shut), and Use sets
    // it down.
    await expect(hearth(page)).toHaveAttribute('data-placing', 'nest');
    await expect(hands(page)).toBeVisible();
    await hand(page, 'pause').tap();
    await expect(hearth(page)).not.toHaveAttribute('data-placing', 'nest');
    await expect(plans).toHaveCount(0);

    await takePlan(page);
    await plans.locator('.hw-up[data-up="plan:nest"] .hw-up-start').tap();
    // The plan sits where the traveller faces. The road south is kept clear (no.road), so walk
    // east with it until the ghost fits.
    const from = (await point(hearth(page), 'hero')) ?? [0, 0];
    await walk(page, await Fingers.on(page), [from[0] + 400, from[1]], async () => {
      return (await data(hearth(page), 'prompt')) === 'place';
    });
    await expect(hearth(page)).toHaveAttribute('data-prompt', 'place');
    await expect(hand(page, 'interact')).toHaveAttribute('data-live', '');
    await shot(page, 'touch-844-plan-in-hand');
    await tapHand(page, await Fingers.on(page), 'interact');
    await expect.poll(built).toContain('nest');
  });

  test('how to play shows the touch column on touch', async ({ page }) => {
    await boot(page);
    await action(page, 'how-to-play').tap();
    const how = panel(page, 'hw-how-panel');
    await expect(how).toBeVisible();
    await expect(how.locator('th[data-col="touch"]')).toBeVisible();
    await expect(how.locator('th[data-col="keys"]')).toBeHidden();
    await expect(how.locator('td[data-col="touch"]').first()).toContainText('Drag');
    // The page fits the phone, and the rest of it comes up under a finger.
    await expectOnPhone(how);
    await shot(page, 'touch-844-how');
    await how.getByRole('button', { name: 'Close' }).scrollIntoViewIfNeeded();
    await how.getByRole('button', { name: 'Close' }).tap();
    await expect(how).toBeHidden();
  });

  test('portrait asks for a turn, and landscape gives the game back', async ({ page }) => {
    await boot(page);
    const turn = page.locator('.hw-rotate');
    await expect(turn).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(turn).toBeVisible();
    await expect(turn).toContainText('Turn your device');
    await shot(page, 'touch-portrait');
    await page.setViewportSize(PHONE);
    await expect(turn).toBeHidden();
    await expect(action(page, 'new-story')).toBeVisible();
  });

  test('the free stick: starts under the thumb, follows it, walks and runs', async ({ page }) => {
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    const pad = page.locator('.hw-touch-pad');
    const stick = page.locator('.hw-touch-stick');
    const at = () =>
      stick.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    await expect(pad).toHaveAttribute('data-move', 'float');
    // Before the first drag a faint ring shows where a thumb may rest.
    await expect(stick).toHaveAttribute('data-rest', '');
    // Nothing is in reach, so there is no Use button to wonder about.
    if ((await data(root, 'prompt')) === '') {
      await expect(hand(page, 'interact')).toBeHidden();
    }
    await shot(page, 'touch-arpg/844-road-free-stick-rest');

    const fingers = await Fingers.on(page);
    // The right side of the field does not start a stick. (Asked at the start of the road,
    // where nothing but a stick moves the traveller: further on a wind lane carries it.)
    const x0 = await fact('tx');
    await fingers.press(0, 500, 150);
    await fingers.move(0, 560, 150);
    await page.waitForTimeout(400);
    expect(await fact('tx')).toBe(x0);
    await expect(stick).toHaveAttribute('data-rest', '');
    await fingers.lift(0);

    // The stick appears where the thumb lands, anywhere on the left.
    await fingers.press(0, 250, 150);
    await expect(stick).not.toHaveAttribute('data-rest', '');
    await expect.poll(async () => Math.round((await at()).x)).toBe(250);
    expect(Math.round((await at()).y)).toBe(150);
    // A small lean walks; the rim runs. Pace is read over a stretch of road, from one step of
    // the published place to a later one, so neither its rounding nor a busy machine tells.
    const pace = (far: number): Promise<number> =>
      root.evaluate(
        (el, dist) =>
          new Promise<number>((done) => {
            const x = (): number => Number((el as HTMLElement).dataset.tx);
            const first = x();
            let from = Number.NaN;
            let t0 = 0;
            const tick = (now: number): void => {
              const at = x();
              if (Number.isNaN(from)) {
                if (at !== first) {
                  from = at;
                  t0 = now;
                }
              } else if (at - from >= dist) {
                done(((at - from) * 1000) / (now - t0));
                return;
              }
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
        far,
      );
    await fingers.move(0, 250 + 20, 150);
    const slow = await pace(60);
    await fingers.move(0, 250 + 56, 150);
    const fast = await pace(120);
    expect(slow).toBeGreaterThan(0);
    expect(fast).toBeGreaterThan(slow * 1.6);
    // Dragged far past the rim, the stick comes along: the thumb stays one radius from centre.
    await fingers.move(0, 370, 150);
    const radius = Math.round(((await stick.boundingBox())?.width ?? 0) / 2);
    expect(radius).toBeGreaterThanOrEqual(56);
    await expect.poll(async () => Math.round((await at()).x)).toBe(370 - radius);
    await shot(page, 'touch-arpg/844-road-free-stick');
    // So turning back is a short pull, not a long one.
    await fingers.move(0, 370 - radius - 50, 150);
    await expect(root).toHaveAttribute('data-face', 'left');
    await fingers.lift(0);
    await expect(stick).toHaveAttribute('data-rest', '');
    // The resting ring has done its job: it is gone after the first use.
    await expect(stick).toHaveCSS('opacity', '0');
  });

  test("the fixed stick: pinned in the picture's corner, and only there", async ({ page }) => {
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'fixed' });
    const pad = page.locator('.hw-touch-pad');
    const stick = page.locator('.hw-touch-stick');
    await expect(pad).toHaveAttribute('data-move', 'fixed');
    await expect(stick).toBeVisible();
    const box = await stick.boundingBox();
    if (!box) throw new Error('no stick');
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // In the lower left of the picture itself: clear of the dark bar beside it.
    const frame = await page.locator('canvas').boundingBox();
    if (!frame) throw new Error('no canvas');
    expect(box.x).toBeGreaterThanOrEqual(frame.x + 8);
    expect(cx).toBeLessThan(frame.x + 200);
    expect(cy).toBeGreaterThan(PHONE.height - 140);
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height);
    await shot(page, 'touch-arpg/844-road-fixed-stick');

    const fingers = await Fingers.on(page);
    // A thumb far from the stick does not take it. (Asked at the start of the road, where
    // nothing but a stick moves the traveller: the wind lane begins 200 px further on.)
    const x0 = await fact('tx');
    await fingers.press(0, 300, 90);
    await fingers.move(0, 360, 90);
    await page.waitForTimeout(400);
    expect(await fact('tx')).toBe(x0);
    await fingers.lift(0);

    await fingers.press(0, cx, cy);
    await fingers.move(0, cx + 200, cy);
    await expect.poll(() => fact('tx')).toBeGreaterThan(x0 + 120);
    // It did not follow the thumb.
    const after = await stick.boundingBox();
    expect(after?.x).toBeCloseTo(box.x, 0);
    // The other hand strikes while the thumb walks: the swing answers and the walk goes on.
    await tapHand(page, fingers, 'strike');
    await expect(root).toHaveAttribute('data-face', 'right');
    await frames(page);
    await expect(stick).not.toHaveAttribute('data-rest');
    await fingers.lift(0);
    await expect(stick).toHaveAttribute('data-rest', '');
  });

  test('tap to walk: a tap goes there, a hold steers, a tap on a thing uses it', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    const pad = page.locator('.hw-touch-pad');
    const mark = page.locator('.hw-touch-mark');
    await expect(pad).toHaveAttribute('data-move', 'tap');
    await expect(page.locator('.hw-touch-stick')).toBeHidden();
    await expect(page.locator('.hw-touch-hint')).toContainText('Tap the ground to walk');
    await expect(mark).toBeHidden();
    await shot(page, 'touch-arpg/844-road-tap-hint');

    const fingers = await Fingers.on(page);
    // A tap: a gold mark on the ground, and the traveller walks to it and stops.
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const el = document.querySelector('.hw-touch-mark');
      if (!el) return;
      const w = window as unknown as { __markShown: number };
      w.__markShown = 0;
      new MutationObserver(() => {
        if (!(el as HTMLElement).hidden) w.__markShown += 1;
      }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
    // The place is on the quiet ground before the wind lane (which begins 200 px from the
    // start and carries whoever stands in it): where a walk ends is then the walk's doing.
    const x0 = await fact('tx');
    const tapAt = await onGlass(page, x0 + 160, await fact('ty'));
    const there = await toWorld(page, tapAt.x, tapAt.y);
    expect(there.x).toBeGreaterThan(x0 + 150);
    expect(there.x).toBeLessThan(WIND_FROM - 30);
    await tapGlass(page, fingers, tapAt.x, tapAt.y);
    await expect.poll(() => fact('tx')).toBeGreaterThan(x0 + 60);
    await expect(page.locator('.hw-touch-hint')).toBeHidden();
    // It walks on with no finger down and stops on the place (or, with a Hollow in reach, a
    // strike's step short of it), and the mark goes out.
    await expect.poll(() => fact('tx'), { timeout: 15_000 }).toBeGreaterThan(there.x - 200);
    await expect(mark).toBeHidden();
    expect(
      await page.evaluate(() => (window as unknown as { __markShown: number }).__markShown),
    ).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    const stopped = await fact('tx');
    const short = (await fact('target')) >= 0 ? 200 : 60;
    expect(there.x - stopped).toBeLessThanOrEqual(short);
    expect(there.x - stopped).toBeGreaterThanOrEqual(-20);
    await page.waitForTimeout(300);
    expect(await fact('tx')).toBe(stopped);

    // A hold steers for as long as the finger is down, and stops when it lifts.
    const here = await onGlass(page, stopped, await fact('ty'));
    await fingers.press(0, here.x - 150, here.y);
    await expect(mark).toBeVisible();
    await shot(page, 'touch-arpg/844-road-tap-walking');
    await expect.poll(() => fact('tx')).toBeLessThan(stopped - 100);
    await expect(root).toHaveAttribute('data-face', 'left');
    // The other hand strikes while the finger steers.
    await tapHand(page, fingers, 'strike');
    await fingers.lift(0);
    await page.waitForTimeout(250);
    const rest = await fact('tx');
    await page.waitForTimeout(300);
    expect(await fact('tx')).toBe(rest);
    await expect(mark).toBeHidden();

    // A tap on something to gather walks to it; a tap gathers nothing (D-033). Once there,
    // Use offers, and the same hold as with the stick gathers it.
    const nodes = await fact('nodes');
    expect(nodes).toBeGreaterThan(0);
    const use = hand(page, 'interact');
    for (let i = 0; i < 12 && (await fact('nodes')) === nodes; i++) {
      if ((await use.getAttribute('data-live')) === null) {
        const p = await onGlass(page, GLOW.x, GLOW.y);
        const x = Math.max(90, Math.min(PHONE.width - 240, p.x));
        const y = Math.max(60, Math.min(PHONE.height - 40, p.y));
        await tapGlass(page, fingers, x, y);
        await page.waitForTimeout(1500);
        continue;
      }
      // There, and nothing is gathered until the player holds.
      expect(await fact('nodes')).toBe(nodes);
      await fingers.pressOn(9, use);
      await expect.poll(() => fact('nodes'), { timeout: 6000 }).toBeLessThan(nodes);
      await fingers.lift(9);
    }
    expect(await fact('nodes')).toBeLessThan(nodes);
  });

  test('tap to walk: with Hollows about, a tap walks into reach and strikes', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    const fingers = await Fingers.on(page);
    // Walk on down the road by taps until the first Hollows stand up.
    for (let i = 0; i < 30 && !((await fact('hollows')) > 0); i++) {
      const p = await onGlass(page, (await fact('tx')) + 380, await fact('ty'));
      await tapGlass(page, fingers, Math.min(p.x, PHONE.width - 260), p.y);
      await page.waitForTimeout(900);
    }
    expect(await fact('hollows')).toBeGreaterThan(0);
    // Tap ahead: the traveller closes in and swings without the Strike button being touched.
    const hits = (await fact('hits')) || 0;
    for (let i = 0; i < 40 && ((await fact('hits')) || 0) === hits; i++) {
      const p = await onGlass(page, (await fact('tx')) + 140, await fact('ty'));
      await tapGlass(page, fingers, Math.min(p.x, PHONE.width - 260), p.y);
      await page.waitForTimeout(700);
    }
    expect((await fact('hits')) || 0).toBeGreaterThan(hits);
    await shot(page, 'touch-arpg/844-road-tap-strike');
  });

  for (const move of ['float', 'tap'] as const) {
    test(`a tap on a Hollow strikes it (${move === 'tap' ? 'tap to walk' : 'stick'})`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await boot(page, ROAD);
      const root = expedition(page);
      const fact = async (name: string): Promise<number> => Number(await data(root, name));
      await expect(hands(page)).toBeVisible();
      await setTouch(page, { touchMove: move });
      const fingers = await Fingers.on(page);
      // Down the road until the first Hollows stand up.
      if (move === 'tap') {
        for (let i = 0; i < 30 && !((await fact('hollows')) > 0); i++) {
          const p = await onGlass(page, (await fact('tx')) + 380, await fact('ty'));
          await tapGlass(page, fingers, Math.min(p.x, PHONE.width - 260), p.y);
          await page.waitForTimeout(900);
        }
      } else {
        await fingers.press(0, 140, 280);
        await fingers.move(0, 196, 280);
        await expect.poll(() => fact('hollows'), { timeout: 30_000 }).toBeGreaterThan(0);
        await fingers.lift(0);
      }
      expect(await fact('hollows')).toBeGreaterThan(0);
      // Tap the Hollows themselves, wherever they stand on the glass: never the Strike button,
      // never the ground by the traveller. The traveller swings, and a swing lands.
      const hits = (await fact('hits')) || 0;
      let tapped = 0;
      // With a stick only the far half of the glass takes such a tap (the near half is the
      // thumb's). A Hollow that has come round to the thumb's side is not waited for: step past
      // it, so it stands in the open half again. Bounded by time, not by a count of tries.
      // Near the road's start the camera stops at the road's edge, so the traveller stands on
      // the thumb's side of the glass and so does any Hollow beside them: no tap can reach it
      // there. So the steps keep to the stretch where the camera follows (`FOLLOWS` px on),
      // short of the next Hollows (they stand up from 1290 px).
      const FOLLOWS = 760;
      const until = Date.now() + 60_000;
      while (Date.now() < until && ((await fact('hits')) || 0) === hits) {
        const at = await hollowOnGlass(page, move === 'tap' ? 90 : PHONE.width / 2 + 10);
        if (at) {
          tapped++;
          await tapGlass(page, fingers, at.x, at.y);
          // With a stick each tap is a short held swing: tap on without a pause, so the swings
          // run on while the Hollow closes. A tap to walk is a walk first: give it its time.
          if (move === 'tap') await page.waitForTimeout(400);
        } else if (move === 'float') {
          // A short step, measured in road and not in time: back from it, so it follows into
          // the open half (or on past it, while the road's start is close behind).
          const x0 = await fact('tx');
          const back = x0 >= FOLLOWS;
          await fingers.press(0, 140, 280);
          await fingers.move(0, back ? 84 : 196, 280);
          await expect
            .poll(async () => Math.abs((await fact('tx')) - x0), { timeout: 8000 })
            .toBeGreaterThanOrEqual(back ? 80 : 220);
          await fingers.lift(0);
        } else {
          await page.waitForTimeout(400);
        }
      }
      expect(tapped).toBeGreaterThan(0);
      expect((await fact('hits')) || 0).toBeGreaterThan(hits);
      await shot(page, `touch-arpg/844-road-tap-hollow-${move}`);
    });
  }

  test('tap to walk in a meadow: a tap walks there, and only the button offers', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4&berries=4`);
    const root = screen(page, 'befriend');
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    await expect(page.locator('.hw-touch-pad')).toHaveAttribute('data-move', 'tap');
    const fingers = await Fingers.on(page);
    const hero = async (): Promise<[number, number]> => (await point(root, 'hero')) ?? [0, 0];
    const [x0, y0] = await hero();
    expect(x0).toBeGreaterThan(0);
    // A tap on the grass ahead: the gold mark, and the traveller walks to it and stops there.
    const p = await onGlass(page, x0 + 320, y0 + 40);
    await tapGlass(page, fingers, p.x, p.y);
    await expect(page.locator('.hw-touch-mark')).toBeVisible();
    await expect.poll(async () => (await hero())[0], { timeout: 15_000 }).toBeGreaterThan(x0 + 270);
    await expect(page.locator('.hw-touch-mark')).toBeHidden();
    const [x1] = await hero();
    expect(x1).toBeLessThan(x0 + 370);
    await shot(page, 'touch-arpg/844-meadow-tap-walk');
    // A tap on the creature itself walks up to it; nothing is offered and no "no way" cue shows.
    // (It sits where the ring left it: the page says where, `data-seat`.)
    const [kx, ky] = (await point(root, 'seat')) ?? [0, 0];
    const k = await onGlass(page, kx, ky);
    await tapGlass(page, fingers, k.x, k.y);
    await expect(root).toHaveAttribute('data-near', '', { timeout: 15_000 });
    await expect(page.locator('.hw-touch-mark')).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('.hw-touch-no')).toBeHidden();
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-spent', '0');
  });

  test('tap to walk: round the hearthstone, and a place with no way to it says so', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, `${DEV_URL}?scene=hearth`);
    const root = hearth(page);
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    const no = page.locator('.hw-touch-no');
    const mark = page.locator('.hw-touch-mark');
    await expect(no).toBeHidden();
    const fingers = await Fingers.on(page);
    await page.waitForTimeout(600);
    const hero = async (): Promise<[number, number]> => (await point(root, 'hero')) ?? [0, 0];
    /** Tap a place in the world and wait for the walk there to end. */
    const tapWorld = async (wx: number, wy: number): Promise<void> => {
      const p = await onGlass(page, wx, wy);
      await tapGlass(page, fingers, p.x, p.y);
      let last = '';
      await expect
        .poll(
          async () => {
            const now = `${await data(root, 'hero')} ${await mark.isHidden()}`;
            const still = now === last && now.endsWith('true');
            last = now;
            return still;
          },
          { timeout: 15_000, intervals: [400] },
        )
        .toBe(true);
    };

    // Stand to the left of the hearthstone, level with it, and tap the far side: the stone is
    // in the way, and the traveller goes round it.
    await tapWorld(-260, 300);
    await tapWorld(-260, 0);
    const left = await hero();
    expect(Math.hypot(left[0] + 260, left[1])).toBeLessThanOrEqual(60);
    await tapWorld(260, 0);
    const far = await hero();
    expect(Math.hypot(far[0] - 260, far[1])).toBeLessThanOrEqual(60);
    await expect(no).toBeHidden();
    // The store stands just there, so arriving opens it (a tap by a gold thing uses it).
    const open = page.locator('.tc-panel');
    if ((await open.count()) > 0) {
      await open.getByRole('button', { name: 'Close' }).tap();
      await expect(open).toHaveCount(0);
    }

    // Down the stub of road to the sign: grass on both sides that nobody walks on.
    for (let i = 0; i < 8 && (await hero())[1] < 1340; i++) {
      await tapWorld(-150, Math.min((await hero())[1] + 330, 1380));
    }
    const stub = await hero();
    expect(Math.abs(stub[0] + 150)).toBeLessThanOrEqual(70);
    expect(stub[1]).toBeGreaterThan(1300);
    // Tap the grass well off the road: the walk stops at the road's edge and says why.
    const off = await onGlass(page, stub[0] - 750, stub[1]);
    await tapGlass(page, fingers, Math.max(70, off.x), Math.min(off.y, PHONE.height - 20));
    await expect(no).toBeVisible();
    await expect(no).toHaveText('No way there');
    await expect(mark).toBeHidden();
    await shot(page, 'shell-polish/844-tap-blocked');
    // Gold, as everything of the player's is: never the frost of harm.
    const colour = await no.evaluate((el) => getComputedStyle(el).color);
    expect(colour).not.toBe('rgb(191, 238, 230)');
    // The traveller has stopped short, well before a second of pushing, and stays put; the
    // cue goes out by itself.
    const at = await hero();
    expect(at[0]).toBeGreaterThan(stub[0] - 200);
    await expect(no).toBeHidden({ timeout: 5000 });
    expect(await hero()).toEqual(at);
    // The next tap walks as before.
    await tapWorld(at[0] + 60, at[1] - 400);
    expect((await hero())[1]).toBeLessThan(at[1] - 300);
  });

  test('tap to walk at the hearth: tap the hearthstone, and the traveller lights it', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await boot(page, `${DEV_URL}?scene=hearth`);
    const root = hearth(page);
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    await expect(root).toHaveAttribute('data-step', 'carryFlame');
    await expect(root.locator('.hw-hearth-prompt')).toContainText('a tap on the ground');
    await shot(page, 'touch-arpg/844-hearth-tap');
    const fingers = await Fingers.on(page);
    // Tap the gold marker (the hearthstone) until the traveller stands at it and Use offers.
    const use = hand(page, 'interact');
    for (let i = 0; i < 6 && (await use.getAttribute('data-live')) === null; i++) {
      const goal = await point(root, 'goal');
      if (!goal) break;
      const p = await onGlass(page, goal[0], goal[1]);
      const x = Math.max(90, Math.min(PHONE.width - 240, p.x));
      const y = Math.max(70, Math.min(PHONE.height - 50, p.y));
      await tapGlass(page, fingers, x, y);
      await expect(use)
        .toHaveAttribute('data-live', '', { timeout: 6000 })
        .catch(() => {});
    }
    // A tap does not light it: the player holds Use, as with the stick (D-033).
    await page.waitForTimeout(800);
    expect(await data(root, 'lit')).not.toBe('1');
    await fingers.pressOn(9, use);
    await expect(root).toHaveAttribute('data-lit', '1', { timeout: 10_000 });
    await fingers.lift(9);
  });

  test('left-handed: the buttons on the left, the thumb on the right', async ({ page }) => {
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    const right = await hand(page, 'strike').boundingBox();
    expect(right?.x).toBeGreaterThan(PHONE.width / 2);
    await setTouch(page, { touchLeft: true, touchOpacity: 50 });
    await expect(overlay(page)).toHaveAttribute('data-hand', 'left');
    const left = await hand(page, 'strike').boundingBox();
    expect(left?.x).toBeLessThan(120);
    await expect(hand(page, 'strike')).toHaveCSS('opacity', '0.5');
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');
    await shot(page, 'touch-arpg/844-road-left-handed');

    const fingers = await Fingers.on(page);
    const x0 = await fact('tx');
    // The left side is the buttons' now: no stick starts there.
    await fingers.press(0, 300, 120);
    await fingers.move(0, 360, 120);
    await page.waitForTimeout(400);
    expect(await fact('tx')).toBe(x0);
    await fingers.lift(0);
    // The right side walks.
    await fingers.press(0, 640, 200);
    await fingers.move(0, 700, 200);
    await expect.poll(() => fact('tx')).toBeGreaterThan(x0 + 100);
    await fingers.lift(0);
  });

  test('Settings has the touch rows, and they are remembered', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'settings').tap();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();
    const rows = settings.locator('[data-touch-settings]');
    await expect(rows).toHaveCount(1);
    await rows.scrollIntoViewIfNeeded();
    await expect(rows.locator('h3')).toHaveText('Touch');
    await expect(rows.locator('[data-move="float"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.locator('[data-opacity="90"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.getByLabel('Left-handed buttons')).not.toBeChecked();
    await expect(rows.getByLabel('Buzz on press')).toBeChecked();
    await shot(page, 'touch-arpg/844-settings-touch');
    // The rows are part of the page: first while playing by touch (panels-r5). (The title's
    // book has no story to end, and Close is at the top of the sheet: menus-r8.)
    const order = await settings.evaluate((el) => {
      const all = [...el.querySelectorAll('h3')];
      const at = (name: string) => all.findIndex((e) => e.textContent === name);
      return { comfort: at('Comfort'), touch: at('Touch') };
    });
    expect(order.touch).toBeGreaterThanOrEqual(0);
    expect(order.comfort).toBeGreaterThan(order.touch);
    await expect(settings.locator('[data-action="reset-story"]')).toHaveCount(0);

    await rows.locator('[data-move="fixed"]').tap();
    await expect(rows.locator('[data-move="fixed"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.locator('[data-move="float"]')).toHaveAttribute('aria-pressed', 'false');
    await rows.locator('[data-opacity="70"]').tap();
    await rows.getByLabel('Left-handed buttons').check();
    await rows.getByLabel('Buzz on press').uncheck();
    const close = settings.getByRole('button', { name: 'Close' });
    await close.scrollIntoViewIfNeeded();
    await close.tap();
    await expect(settings).toHaveCount(0);

    // After a reload the page shows the same choices, and the road plays by them.
    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await action(page, 'settings').tap();
    await expect(rows.locator('[data-move="fixed"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.locator('[data-opacity="70"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.getByLabel('Left-handed buttons')).toBeChecked();
    await expect(rows.getByLabel('Buzz on press')).not.toBeChecked();

    await boot(page, ROAD);
    await expect(hands(page)).toBeVisible();
    await expect(page.locator('.hw-touch-pad')).toHaveAttribute('data-move', 'fixed');
    await expect(overlay(page)).toHaveAttribute('data-hand', 'left');
    await expect(hand(page, 'strike')).toHaveCSS('opacity', '0.7');
    const stick = await page.locator('.hw-touch-stick').boundingBox();
    expect((stick?.x ?? 0) + (stick?.width ?? 0) / 2).toBeGreaterThan(PHONE.width - 200);
  });

  test('a bigger phone (932×430): the same buttons, thumb-sized and clear of the page', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(BIG_PHONE);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(hearth(page)).toBeVisible();
    await expect(hands(page)).toBeVisible();
    await expectThumbSized(page, 1);
    await expectHudClear(page, '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip');
    await shot(page, 'touch-arpg/932-hearth-first');
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    await expect(expedition(page)).toBeVisible();
    await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(1);
    await expectThumbSized(page);
    await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');
    // Eat shows how many berries are in the pack.
    await expect(hand(page, 'eat').locator('b')).toHaveText(/^\d+$/);
    await shot(page, 'touch-arpg/932-road');
    for (const move of ['fixed', 'tap'] as const) {
      await setTouch(page, { touchMove: move });
      await expect(page.locator('.hw-touch-pad')).toHaveAttribute('data-move', move);
      await shot(page, `touch-arpg/932-road-${move}`);
    }
  });

  test('a mouse and keyboard player never sees the hands', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      hasTouch: false,
      isMobile: false,
    });
    const page = await context.newPage();
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
    await expect(expedition(page)).toBeVisible();
    await expect(overlay(page)).toHaveAttribute('data-input', 'keys');
    await expect(hands(page)).toBeHidden();
    await expect(page.locator('.hw-key[data-for="touch"]:visible')).toHaveCount(0);
    await context.close();
  });
});

/** Rounded-rect shapes of the visible play buttons, in client px. */
async function buttonShapes(
  page: Page,
): Promise<{ id: string; l: number; t: number; r: number; b: number; rad: number }[]> {
  return page.locator('.hw-tb:visible').evaluateAll((els) =>
    els
      .filter((el) => getComputedStyle(el).visibility !== 'hidden')
      .map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const raw = cs.borderTopLeftRadius;
        const rad = raw.endsWith('%')
          ? (Number.parseFloat(raw) / 100) * r.width
          : Number.parseFloat(raw) || 0;
        return {
          id: (el as HTMLElement).dataset.touch ?? '',
          l: r.left,
          t: r.top,
          r: r.right,
          b: r.bottom,
          rad: Math.min(rad, r.width / 2, r.height / 2),
        };
      }),
  );
}

/** The narrowest gap between two rounded rects: their cores' distance less both radii. */
function shapeGap(
  a: { l: number; t: number; r: number; b: number; rad: number },
  b: { l: number; t: number; r: number; b: number; rad: number },
): number {
  const dx = Math.max(0, b.l + b.rad - (a.r - a.rad), a.l + a.rad - (b.r - b.rad));
  const dy = Math.max(0, b.t + b.rad - (a.b - a.rad), a.t + a.rad - (b.b - b.rad));
  return Math.hypot(dx, dy) - a.rad - b.rad;
}

const MEADOW_ROAD = `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`;

test.describe('touch, round 5', () => {
  test.beforeAll(() => {
    mkdirSync(join(SCREENS_DIR, 'touch-r5'), { recursive: true });
  });

  test('tap to walk: a finger on the thing, or on Use, never turns into a walk', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    const fingers = await Fingers.on(page);
    const use = hand(page, 'interact');
    // Tap the nearest thing to gather until the traveller stands at it and Use offers.
    for (let i = 0; i < 12 && (await use.getAttribute('data-live')) === null; i++) {
      const p = await onGlass(page, GLOW.x, GLOW.y);
      await tapGlass(
        page,
        fingers,
        Math.max(90, Math.min(PHONE.width - 240, p.x)),
        Math.max(60, Math.min(PHONE.height - 40, p.y)),
      );
      await expect(use)
        .toHaveAttribute('data-live', '', { timeout: 2500 })
        .catch(() => {});
    }
    await expect(use).toHaveAttribute('data-live', '');
    const useBox = await use.boundingBox();
    if (!useBox) throw new Error('no Use button');
    const nodes = await fact('nodes');
    // A finger down by the traveller, on the thing at hand: that is a hold of Use.
    // Let the walk end where it ends (Use offers a step before the place).
    let last = '';
    await expect
      .poll(
        async () => {
          const now = `${await fact('tx')},${await fact('ty')}`;
          const still = now === last;
          last = now;
          return still;
        },
        { intervals: [300] },
      )
      .toBe(true);
    await expect(use).toHaveAttribute('data-live', '');
    const at = await onGlass(page, await fact('tx'), await fact('ty'));
    const x0 = await fact('tx');
    const y0 = await fact('ty');
    await fingers.press(0, at.x + 20, at.y - 10);
    await expect(use).toHaveAttribute('data-down', '');
    await shot(page, 'touch-r5/844-road-hold-at-hand');
    await expect.poll(() => fact('nodes'), { timeout: 6000 }).toBeLessThan(nodes);
    // Gathered. The finger stays down, slides away, and lifts: the traveller stays put.
    await page.waitForTimeout(800);
    await fingers.move(0, at.x + 160, at.y + 40);
    await page.waitForTimeout(800);
    expect([await fact('tx'), await fact('ty')]).toEqual([x0, y0]);
    await fingers.lift(0);
    await page.waitForTimeout(500);
    expect([await fact('tx'), await fact('ty')]).toEqual([x0, y0]);
    await expect(use).not.toHaveAttribute('data-down', '');

    // Use stands outside the ring, over the field, and only while something is at hand. Once it
    // has gone (and a late thumb's moment has passed) its place is ground again: a tap walks.
    await expect(use).not.toHaveAttribute('data-live', '');
    await expect(use).toBeHidden();
    await tapGlass(page, fingers, useBox.x + useBox.width / 2, useBox.y + useBox.height / 2);
    await expect
      .poll(async () => `${await fact('tx')},${await fact('ty')}`)
      .not.toBe(`${x0},${y0}`);
  });

  test('a change of place drops the held thumb until it lifts', async ({ page }) => {
    test.setTimeout(60_000);
    await boot(page, ROAD);
    const root = expedition(page);
    await expect(hands(page)).toBeVisible();
    const fingers = await Fingers.on(page);
    const x0 = Number(await data(root, 'tx'));
    await fingers.press(0, 140, 280);
    await fingers.move(0, 200, 280);
    await expect.poll(async () => Number(await data(root, 'tx'))).toBeGreaterThan(x0 + 60);
    // The road gives way to the hearth with the thumb still leaning right.
    await page.evaluate(() => {
      (window as unknown as { __hw: { flow: { toHearth(): void } } }).__hw.flow.toHearth();
    });
    const home = hearth(page);
    await expect(home).toBeVisible();
    await expect(hands(page)).toBeVisible();
    await page.waitForTimeout(400);
    const h0 = await data(home, 'hero');
    await fingers.move(0, 210, 280);
    await page.waitForTimeout(800);
    expect(await data(home, 'hero')).toBe(h0);
    await fingers.lift(0);
    // A new touch walks again.
    await fingers.press(0, 140, 280);
    await fingers.move(0, 200, 280);
    await expect.poll(() => data(home, 'hero')).not.toBe(h0);
    await fingers.lift(0);
  });

  for (const view of [PHONE, { width: 667, height: 375 }, TABLET]) {
    test(`${view.width}×${view.height}: buttons apart, no key names, stick in the picture, and the corners told`, async ({
      page,
    }) => {
      await page.setViewportSize(view);
      await boot(page, MEADOW_ROAD);
      await expect(expedition(page)).toBeVisible();
      await expect(hands(page)).toBeVisible();
      await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(1);
      // No number or key on a blessing: its picture says what it is.
      await expect(page.locator('.hw-touch-blessings .hw-tb b')).toHaveCount(0);
      expect(await page.locator('.hw-touch-blessings').textContent()).not.toMatch(/\d/);
      await expect(page.locator('.hw-touch kbd')).toHaveCount(0);
      // At least 8 px of glass between any two buttons.
      const shapes = await buttonShapes(page);
      expect(shapes.length).toBeGreaterThan(3);
      for (let i = 0; i < shapes.length; i++) {
        for (let j = i + 1; j < shapes.length; j++) {
          const a = shapes[i];
          const b = shapes[j];
          if (!a || !b) continue;
          expect(shapeGap(a, b), `${a.id} to ${b.id}`).toBeGreaterThanOrEqual(8);
        }
      }
      await expectThumbSized(page);
      await expectHudClear(page, '.hw-objective, .hw-meter, .hwx-pack, .hwx-tr > *, .hwx-prompt');

      // A fixed stick sits in the picture, clear of the bar beside it, and is a thumb wide.
      await setTouch(page, { touchMove: 'fixed' });
      const stick = page.locator('.hw-touch-stick');
      await expect(stick).toBeVisible();
      const s = await stick.boundingBox();
      const frame = await page.locator('canvas').boundingBox();
      if (!s || !frame) throw new Error('no stick or picture');
      expect(s.x).toBeGreaterThanOrEqual(frame.x + 8);
      expect(s.y + s.height).toBeLessThanOrEqual(frame.y + frame.height);
      const strike = await hand(page, 'strike').boundingBox();
      expect(s.width).toBeGreaterThanOrEqual((strike?.width ?? 0) * 1.3);
      await shot(page, `touch-r5/${view.width}-road-fixed`);

      // The corners the controls take are told to the scenes, and cover the controls.
      const corners = await page.evaluate(() => {
        const root = document.querySelector('.tc-overlay') as HTMLElement;
        const v = (n: string) => Number.parseFloat(root.style.getPropertyValue(n)) || 0;
        return {
          lw: v('--hw-touch-left-w'),
          lh: v('--hw-touch-left-h'),
          rw: v('--hw-touch-right-w'),
          rh: v('--hw-touch-right-h'),
        };
      });
      const right = frame.x + frame.width;
      const bottom = frame.y + frame.height;
      expect(s.x + s.width).toBeLessThanOrEqual(frame.x + corners.lw + 1);
      expect(s.y).toBeGreaterThanOrEqual(bottom - corners.lh - 1);
      for (const b of await buttonShapes(page)) {
        if (b.id === 'pause') continue;
        expect(b.l, b.id).toBeGreaterThanOrEqual(right - corners.rw - 1);
        expect(b.t, b.id).toBeGreaterThanOrEqual(bottom - corners.rh - 1);
      }
      // Left-handed, the corners swap.
      await setTouch(page, { touchLeft: true });
      await expect(overlay(page)).toHaveAttribute('data-hand', 'left');
      await expect
        .poll(() =>
          page.evaluate(() =>
            Number.parseFloat(
              (document.querySelector('.tc-overlay') as HTMLElement).style.getPropertyValue(
                '--hw-touch-right-w',
              ),
            ),
          ),
        )
        .toBeCloseTo(corners.lw, 0);
      const ls = await stick.boundingBox();
      expect((ls?.x ?? 0) + (ls?.width ?? 0)).toBeLessThanOrEqual(right - 8);
      await shot(page, `touch-r5/${view.width}-road-fixed-left`);
      // A panel open: the hands hide and the corners are free.
      await hand(page, 'pause').tap();
      await expect(panel(page, 'hw-pause-panel')).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate(() =>
            (document.querySelector('.tc-overlay') as HTMLElement).style.getPropertyValue(
              '--hw-touch-left-w',
            ),
          ),
        )
        .toBe('0px');
    });
  }

  test("a touch on an open panel is the panel's: it scrolls, and nothing walks", async ({
    page,
  }) => {
    await boot(page, ROAD);
    const root = expedition(page);
    await expect(hands(page)).toBeVisible();
    await hand(page, 'pause').tap();
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    await pause.getByRole('tab', { name: 'Settings' }).tap();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings).toBeVisible();
    // The book's page is what scrolls; its tabs and its foot stay (menus-r8).
    const target = settings.locator('.hw-panel-body').first();
    await expect(target).toBeVisible();
    const before = await target.evaluate((el) => {
      let e: HTMLElement | null = el as HTMLElement;
      while (e && e.scrollHeight <= e.clientHeight + 1) e = e.parentElement;
      return e ? e.scrollTop : -1;
    });
    const box = await target.boundingBox();
    if (!box) throw new Error('no settings');
    const x0 = await data(root, 'tx');
    const fingers = await Fingers.on(page);
    // A thumb drags up the page, from the lower left where the stick would be.
    const sx = box.x + Math.min(120, box.width / 3);
    await fingers.press(0, sx, box.y + box.height - 40);
    for (let i = 1; i <= 8; i++) {
      await fingers.move(0, sx, box.y + box.height - 40 - i * 25);
      await frames(page);
    }
    await fingers.lift(0);
    await page.waitForTimeout(300);
    if (before >= 0) {
      const after = await target.evaluate((el) => {
        let e: HTMLElement | null = el as HTMLElement;
        while (e && e.scrollHeight <= e.clientHeight + 1) e = e.parentElement;
        return e ? e.scrollTop : -1;
      });
      expect(after).toBeGreaterThan(before);
    }
    await expect(hands(page)).toBeHidden();
    expect(await data(root, 'tx')).toBe(x0);
    await shot(page, 'touch-r5/844-settings-swipe');
  });
});

const SMALL = { width: 667, height: 375 };

/** A hearth after the first road: lit, one keeper home, its blessing carried, a berry packed. */
async function laterHearth(page: Page): Promise<void> {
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
  await expect(hearth(page)).toHaveAttribute('data-lit', '1');
  await expect(hearth(page)).toHaveAttribute('data-fight', '');
  // Its blessing carried and two berries packed, as after an evening at the hearthstone.
  await page.evaluate(() => {
    type Hook = {
      state(): { pack: { berries: number }; loadout: (string | null)[] };
      changed(): void;
    };
    const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
    const s = hook.state();
    s.pack.berries = 2;
    s.loadout[0] = 'galeStep';
    hook.changed();
  });
  await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(1);
}

/** Where each fighting button is, by name. */
async function kitBoxes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const out: Record<string, string> = {};
    for (const el of document.querySelectorAll<HTMLElement>('.hw-tb')) {
      const id = el.dataset.touch ?? '';
      if (id === 'interact' || id === 'pause') continue;
      if (el.offsetParent === null || getComputedStyle(el).visibility === 'hidden') continue;
      // Where it is laid out (a pressed button shrinks for a moment: that is not a move).
      out[`${id}${el.dataset.slot ?? ''}`] = `${el.offsetLeft},${el.offsetTop},${el.offsetWidth}`;
    }
    return out;
  });
}

/** Use overlaps no fighting button, and is no smaller than any of them but Strike. */
async function expectUseApart(page: Page): Promise<void> {
  const hits = await page.evaluate(() => {
    const use = document.querySelector<HTMLElement>('.hw-tb[data-touch="interact"]');
    if (!use) return ['no Use'];
    const u = use.getBoundingClientRect();
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.hw-tb')) {
      if (el === use || el.offsetParent === null) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top) {
        out.push(`Use over ${el.dataset.touch}`);
      }
      // Further from the thumb's corner than every fighting button.
    }
    if (u.width < 44 || u.height < 44) out.push('Use under 44 px');
    return out;
  });
  expect(hits).toEqual([]);
}

test.describe('touch, round 6: the fighting kit at home, and Use in its own place', () => {
  test.beforeAll(() => {
    mkdirSync(join(SCREENS_DIR, 'hearth-r6'), { recursive: true });
  });

  for (const view of [SMALL, PHONE] as const) {
    test(`every fighting verb at the hearth by touch (${view.width}×${view.height})`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(view);
      await laterHearth(page);
      const root = hearth(page);
      const fact = async (name: string): Promise<number> => Number(await data(root, name)) || 0;
      const fingers = await Fingers.on(page);
      await expect(hands(page)).toHaveAttribute('data-arms', '');
      for (const id of ['strike', 'sidestep', 'eat']) await expect(hand(page, id)).toBeVisible();
      await expect(hand(page, 'sidestep')).toHaveText('Sidestep');
      await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(1);
      await expectThumbSized(page, 5);
      const home = await kitBoxes(page);

      // Up to the straw Hollow by the hearthstone. Nothing is at hand there: no Use.
      await walk(page, fingers, [-108, 560], async () => {
        const hero = await point(root, 'hero');
        return hero !== null && Math.hypot(hero[0] + 108, hero[1] - 560) < 110;
      });
      await expect(root.locator('.hw-hearth-prompt')).toContainText('straw Hollow');
      await expectHudClear(
        page,
        '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip, .hw-hearth-pack',
      );
      await shot(page, `hearth-r6/touch-${view.width}-figure`);

      // Strike, held: the swings land on it.
      await fingers.pressOn(1, hand(page, 'strike'));
      await expect.poll(() => fact('figure-hits'), { timeout: 10_000 }).toBeGreaterThan(0);
      await fingers.lift(1);
      // Sidestep, a blessing, a bite: one tap each, each where it is on the road.
      const steps = await fact('sidesteps');
      await tapHand(page, fingers, 'sidestep');
      await expect.poll(() => fact('sidesteps')).toBeGreaterThan(steps);
      const casts = await fact('casts');
      await fingers.pressOn(9, page.locator('.hw-touch-blessings .hw-tb:visible').first());
      await frames(page);
      await fingers.lift(9);
      await expect.poll(() => fact('casts')).toBeGreaterThan(casts);
      const bites = await fact('bites');
      // (A tap in the middle of the Gale Step's dash is not taken, here as on the road: tap
      // until the bite is.)
      await expect(async () => {
        await tapHand(page, fingers, 'eat');
        await expect.poll(() => fact('bites'), { timeout: 1500 }).toBeGreaterThan(bites);
      }).toPass({ timeout: 20_000 });
      // Nothing moved while they were used.
      expect(await kitBoxes(page)).toEqual(home);

      // At the hearthstone Use comes, with its own word, in its own place: nothing else moves.
      await walk(
        page,
        fingers,
        [0, 230],
        async () => (await data(root, 'prompt')) === 'hearthstone',
      );
      const use = hand(page, 'interact');
      await expect(use).toHaveAttribute('data-live', '');
      await expect(use).toBeVisible();
      await expect(use).toContainText('Look');
      await expectUseApart(page);
      expect(await kitBoxes(page)).toEqual(home);
      await expectHudClear(
        page,
        '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip, .hw-hearth-pack',
      );
      await shot(page, `hearth-r6/touch-${view.width}-at-hand`);

      // On the road the same buttons are in the same places.
      await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
      await expect(expedition(page)).toBeVisible();
      await expect(page.locator('.hw-touch-blessings .hw-tb:visible')).toHaveCount(1);
      expect(await kitBoxes(page)).toEqual(home);
      await shot(page, `hearth-r6/touch-${view.width}-road`);
    });
  }

  for (const view of [SMALL, { width: 740, height: 360 }, PHONE, TABLET] as const) {
    for (const left of [false, true]) {
      test(`no two buttons touch with four blessings out (${view.width}×${view.height}, ${left ? 'left' : 'right'} hand)`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.setViewportSize(view);
        await laterHearth(page);
        await page.evaluate(() => {
          type Hook = {
            state(): { loadout: (string | null)[] };
            changed(): void;
          };
          const hook = (window as unknown as { __hwHearth: Hook }).__hwHearth;
          hook.state().loadout[0] = 'galeStep';
          hook.changed();
        });
        const fingers = await Fingers.on(page);
        // With something at hand too, so every button there can be is out at once.
        await walk(
          page,
          fingers,
          [0, 230],
          async () => (await data(hearth(page), 'prompt')) === 'hearthstone',
        );
        if (left) await setTouch(page, { touchLeft: true });
        await frames(page);
        await expect(hand(page, 'interact')).toBeVisible();
        const clash = await page.evaluate(() => {
          // One keeper is home, so one blessing is out. The other three have their places
          // whether or not they are carried: shown here, in the same breath as the measuring.
          for (const el of document.querySelectorAll<HTMLElement>('.hw-touch-blessings .hw-tb')) {
            el.hidden = false;
          }
          const els = [...document.querySelectorAll<HTMLElement>('.hw-tb')].filter(
            (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden',
          );
          const out: string[] = [];
          const name = (el: HTMLElement) => `${el.dataset.touch}${el.dataset.slot ?? ''}`;
          for (let i = 0; i < els.length; i++) {
            const a = els[i]!.getBoundingClientRect();
            if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) {
              out.push(`${name(els[i]!)} off the glass`);
            }
            for (let j = i + 1; j < els.length; j++) {
              const b = els[j]!.getBoundingClientRect();
              if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
                out.push(`${name(els[i]!)} on ${name(els[j]!)}`);
              }
            }
          }
          return `${els.length}: ${out.join('; ')}`;
        });
        expect(clash).toBe('9: ');
        await expectHudClear(page, '.hw-objective, .hw-hearth-home, .hw-hearth-prompt .hw-chip');
        await shot(page, `hearth-r6/touch-${view.width}-four-${left ? 'left' : 'right'}`);
      });
    }
  }

  test('with a plan in both hands the fighting buttons dim, stay put, and do nothing', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await laterHearth(page);
    const root = hearth(page);
    const fingers = await Fingers.on(page);
    const home = await kitBoxes(page);
    await takePlan(page);
    await page.locator('.tc-panel .hw-up[data-up="plan:nest"] .hw-up-start').tap();
    await expect(root).toHaveAttribute('data-placing', 'nest');
    await expect(hands(page)).toHaveAttribute('data-full', '');
    expect(await kitBoxes(page)).toEqual(home);
    const strikes = Number(await data(root, 'strikes')) || 0;
    // (The moment a panel closes swallows one press, as it does a key: tap until it is heard.)
    await expect(async () => {
      await tapHand(page, fingers, 'sidestep');
      await expect(root.locator('.hw-hearth-prompt')).toContainText('hands are full', {
        timeout: 1500,
      });
    }).toPass({ timeout: 20_000 });
    await tapHand(page, fingers, 'strike');
    await frames(page);
    expect(Number(await data(root, 'strikes')) || 0).toBe(strikes);
    await expect(root).toHaveAttribute('data-placing', 'nest');
    await shot(page, 'hearth-r6/touch-844-placing');
    await hand(page, 'pause').tap();
    await expect(root).not.toHaveAttribute('data-placing', 'nest');
    await expect(hands(page)).not.toHaveAttribute('data-full', '');
  });

  test('the first Hollow at home by touch on a small phone (667×375): seen, and broken by a held Strike', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(SMALL);
    await boot(page, `${DEV_URL}?scene=hearth`);
    const root = hearth(page);
    const fingers = await Fingers.on(page);
    await expect(root).toHaveAttribute('data-step', 'carryFlame');
    // The prompt and the ring come while the traveller is still beside the stone, not on it.
    await walk(page, fingers, 'goal', async () => (await data(root, 'prompt')) === 'hearthstone');
    const hero = (await point(root, 'hero')) ?? [0, 0];
    const stone = (await point(root, 'goal')) ?? [0, 0];
    expect(Math.hypot(hero[0] - stone[0], hero[1] - stone[1])).toBeGreaterThan(40);
    expect(await data(root, 'reach')).not.toBe('');
    const use = hand(page, 'interact');
    await expect(use).toHaveAttribute('data-live', '');
    await fingers.pressOn(1, use);
    await expect(root).toHaveAttribute('data-lit', '1');
    await fingers.lift(1);
    for (let i = 0; i < 6 && (await data(root, 'step')) === 'pickBerries'; i++) {
      await walk(
        page,
        fingers,
        'goal',
        async () =>
          (await data(root, 'prompt')) === 'node' || (await data(root, 'step')) !== 'pickBerries',
      );
      if ((await data(root, 'step')) !== 'pickBerries') break;
      await fingers.pressOn(1, use);
      await page.waitForTimeout(900);
      await fingers.lift(1);
    }
    await bindFirstStaff(page, fingers);
    await expect(root).toHaveAttribute('data-step', 'strikeHollow');
    const foe = await point(root, 'goal');
    if (!foe) throw new Error('no Hollow');
    await walk(page, fingers, foe, async () => {
      const at = await point(root, 'hero');
      return at !== null && Math.hypot(at[0] - foe[0], at[1] - foe[1]) < 150;
    });
    // The Hollow is on the glass in the open: under no chip, no button, no Plans or Ledger.
    const now = (await point(root, 'goal')) ?? foe;
    const g = await onGlass(page, now[0], now[1]);
    const over = await page.evaluate(
      ([x, y]) => {
        const out: string[] = [];
        const sel = '.hw-hearth-prompt .hw-chip, .hw-hearth-pack, .hw-tb, .hw-objective';
        for (const el of document.querySelectorAll<HTMLElement>(sel)) {
          if (el.offsetParent === null || getComputedStyle(el).visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
            out.push(el.className);
          }
        }
        return out;
      },
      [g.x, g.y - 20] as const,
    );
    expect(over).toEqual([]);
    await shot(page, 'hearth-r6/touch-667-first-hollow');
    // Hold Strike: it swings again and again, turned to the Hollow, until it breaks.
    await fingers.pressOn(2, hand(page, 'strike'));
    await expect(root).toHaveAttribute('data-step', 'takeRoad', { timeout: 20_000 });
    await fingers.lift(2);
    await expect(root.locator('.hw-hearth-prompt')).not.toContainText('Too far');
  });
});

test.describe("touch, round 8: the road's seams", () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('tap to walk on the road: no way through a shut hedge, and round a corner to a place', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    // Greenwake 1: the lane in (y 250 to 550) is shut by a hedge at x 620 to 700 until its
    // lamp burns; the first bed beyond is wider than the lane, so a place low in the bed is
    // round the lane's corner from anywhere in the lane.
    await boot(page, `${DEV_URL}?scene=expedition&dest=greenwake&stage=1&seed=5`);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await setTouch(page, { touchMove: 'tap' });
    const no = page.locator('.hw-touch-no');
    const mark = page.locator('.hw-touch-mark');
    const fingers = await Fingers.on(page);
    await page.waitForTimeout(600);
    /** The road's own answer for a walk to a world point: 0 straight, > 0 round, -1 none. */
    const way = (wx: number, wy: number): Promise<number> =>
      root.evaluate(
        (el, [x, y]) =>
          (
            el as HTMLElement & {
              hwWayTo: (x: number, y: number, out: { x: number; y: number }) => number;
            }
          ).hwWayTo(x, y, { x: 0, y: 0 }),
        [wx, wy] as const,
      );
    const tapWorld = async (wx: number, wy: number): Promise<void> => {
      const p = await onGlass(page, wx, wy);
      await tapGlass(page, fingers, p.x, p.y);
    };

    // Beyond the shut hedge: there is no way, the traveller stops at the hedge and is told.
    await expect(root).toHaveAttribute('data-stones', '0/2');
    expect(await way(760, 400)).toBe(-1);
    await tapWorld(760, 400);
    await expect(no).toBeVisible({ timeout: 10_000 });
    await expect(no).toHaveText('No way there');
    await shot(page, 'road-seams-r8/844-tap-no-way');
    expect(await fact('tx')).toBeLessThan(620);
    await expect(no).toBeHidden({ timeout: 5000 });

    // Light the lamp: a tap on it walks there, Use comes, a hold lights it.
    const use = hand(page, 'interact');
    for (let i = 0; i < 8 && (await use.getAttribute('data-live')) === null; i++) {
      await tapWorld(470, 300);
      await page.waitForTimeout(900);
    }
    await expect(use).toHaveAttribute('data-live', '');
    // A place low in the first bed: the straight line to it leaves the lane through its hedge
    // wall, and the road knows a way round. The traveller takes it and arrives.
    const place = { x: 760, y: 700 };
    // Every frame from the lamp lighting on, the road's answer for that place is written down:
    // the hedge takes a moment to draw back, and in that moment the answer is never "no way".
    await root.evaluate(
      (el, [x, y]) => {
        const seen: number[] = [];
        (window as unknown as { hwWays: number[] }).hwWays = seen;
        const host = el as HTMLElement & {
          hwWayTo: (x: number, y: number, out: { x: number; y: number }) => number;
        };
        const out = { x: 0, y: 0 };
        const tick = (): void => {
          if (host.dataset.stones === '1/2') seen.push(host.hwWayTo(x, y, out));
          if (seen.length < 90) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      [place.x, place.y] as const,
    );
    await fingers.pressOn(9, use);
    await expect(root).toHaveAttribute('data-stones', '1/2', { timeout: 8000 });
    await fingers.lift(9);
    await expect(mark).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { hwWays: number[] }).hwWays.length))
      .toBe(90);
    const ways = await page.evaluate(() => (window as unknown as { hwWays: number[] }).hwWays);
    expect(ways.filter((w) => w < 0)).toHaveLength(0);
    expect(await way(place.x, place.y)).toBeGreaterThan(0);
    await tapWorld(place.x, place.y);
    await expect(mark).toBeVisible();
    await shot(page, 'road-seams-r8/844-tap-round-the-corner');
    await expect
      .poll(async () => Math.hypot((await fact('tx')) - place.x, (await fact('ty')) - place.y), {
        timeout: 15_000,
      })
      .toBeLessThanOrEqual(60);
    await expect(mark).toBeHidden();
    await expect(no).toBeHidden();
  });

  test("a stick: a finger on a Hollow in the thumb's half of the glass strikes it", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, ROAD);
    const root = expedition(page);
    const fact = async (name: string): Promise<number> => Number(await data(root, name));
    await expect(hands(page)).toBeVisible();
    await expect(page.locator('.hw-touch-pad')).toHaveAttribute('data-move', 'float');
    const fingers = await Fingers.on(page);
    // Down the road until the first Hollows stand up. The camera has not left the road's
    // start, so the traveller, and whatever closes on them, stands on the thumb's side.
    await fingers.press(0, 140, 280);
    await fingers.move(0, 196, 280);
    await expect.poll(() => fact('hollows'), { timeout: 30_000 }).toBeGreaterThan(0);
    await fingers.lift(0);
    // The thumb's half: where a finger on the open ground starts a stick.
    const half = Math.floor(PHONE.width * 0.45) - 12;
    const hits = (await fact('hits')) || 0;
    let tapped = 0;
    const until = Date.now() + 60_000;
    while (Date.now() < until && ((await fact('hits')) || 0) === hits) {
      const at = await hollowOnGlass(page, 60, half);
      if (at) {
        tapped++;
        await tapGlass(page, fingers, at.x, at.y);
      } else if ((await fact('tx')) > 760) {
        // Back toward the start, so they follow onto the thumb's side.
        const x0 = await fact('tx');
        await fingers.press(0, 140, 280);
        await fingers.move(0, 84, 280);
        await expect
          .poll(async () => x0 - (await fact('tx')), { timeout: 8000 })
          .toBeGreaterThanOrEqual(80);
        await fingers.lift(0);
      } else {
        await page.waitForTimeout(200);
      }
    }
    expect(tapped).toBeGreaterThan(0);
    expect((await fact('hits')) || 0).toBeGreaterThan(hits);
    // The taps were swings, not a walk: no stick is held.
    await expect(page.locator('.hw-touch-stick')).toHaveAttribute('data-rest', '');
  });
});
