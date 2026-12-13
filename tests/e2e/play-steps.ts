/**
 * Steps for playing the game the way a hand does, shared by the long specs: walking at the
 * hearth by its published positions, the chores a player does at home, a road played by the
 * rules bot, the meadow by real keys.
 *
 * Everything reads what the scenes publish on their screen roots (`data-*`), the same facts a
 * player sees. The walking loop is the one from hearth.spec.ts.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { action, panel, screen, tap } from './helpers';

// ── What is on the page ─────────────────────────────────────────────────────────────────────

export type Where =
  | 'homecoming'
  | 'story'
  | 'expedition'
  | 'befriend'
  | 'ending'
  | 'map'
  | 'hearth'
  | 'title'
  | 'none';

/** The thing the player is looking at: the top page, panel or scene. */
export async function where(page: Page): Promise<Where> {
  return page.evaluate(() => {
    if (document.querySelector('.tc-panel.hw-homecoming-panel')) return 'homecoming';
    for (const name of ['story', 'expedition', 'befriend', 'ending', 'map', 'hearth', 'title']) {
      const el = document.querySelector<HTMLElement>(`.hw-screen[data-screen="${name}"]`);
      if (el && !el.hidden) return name;
    }
    return 'none';
  }) as Promise<Where>;
}

/** Wait until the player is looking at one of `names`; says which. */
export async function waitWhere(
  page: Page,
  names: readonly Where[],
  timeout = 30_000,
): Promise<Where> {
  let at: Where = 'none';
  await expect
    .poll(
      async () => {
        at = await where(page);
        return names.includes(at);
      },
      { timeout, message: `waiting for ${names.join(' | ')}` },
    )
    .toBe(true);
  return at;
}

// ── The saved game (dev build: `window.__hw`) ───────────────────────────────────────────────

export interface SavedGame {
  freed: string[];
  befriended: string[];
  stages: Record<string, number>;
  ending: string | null;
  falls: number;
  beats: string[];
  run: { destination: string; light: number; carry: unknown } | null;
  hearth: {
    day: number;
    light: number;
    rank: number;
    slots: number;
    keepers: string[];
    loadout: (string | null)[];
    pack: { berries: number; tonics: number };
    stock: Record<string, number>;
    built: string[];
  } | null;
}

/** Read the save as it stands (the hearth scene's live state is flushed on every change). */
export async function saved(page: Page): Promise<SavedGame> {
  return page.evaluate(() => {
    type Raw = {
      progress: {
        freed: string[];
        befriended: string[];
        stages: Record<string, number>;
        ending: string | null;
        stats: { falls: number };
        beats: string[];
      };
      run: { destination: string; light: number; carry: unknown } | null;
      hearth: {
        day: number;
        light: number;
        rank: number;
        slots: number;
        keepers: { id: string }[];
        loadout: (string | null)[];
        pack: { berries: number; tonics: number };
        stock: Record<string, number>;
        buildings: { kind: string; built: boolean }[];
      } | null;
    };
    const hw = (window as unknown as { __hw: { save: { get(): Raw } } }).__hw;
    const live = (window as unknown as { __hwHearth?: { state(): Raw['hearth'] } }).__hwHearth;
    const d = hw.save.get();
    const h = live?.state() ?? d.hearth;
    return {
      freed: [...d.progress.freed],
      befriended: [...d.progress.befriended],
      stages: { ...d.progress.stages },
      ending: d.progress.ending,
      falls: d.progress.stats.falls,
      beats: [...d.progress.beats],
      run: d.run
        ? { destination: d.run.destination, light: d.run.light, carry: d.run.carry }
        : null,
      hearth: h
        ? {
            day: h.day,
            light: h.light,
            rank: h.rank,
            slots: h.slots,
            keepers: h.keepers.map((k) => k.id),
            loadout: [...h.loadout],
            pack: { ...h.pack },
            stock: { ...h.stock },
            built: h.buildings.filter((b) => b.built).map((b) => b.kind),
          }
        : null,
    };
  });
}

// ── Dev switches in the query (read by a scene when it starts) ──────────────────────────────

/**
 * Set or clear a query switch without loading the page again. The expedition and the meadow
 * read `bot` and `seed` when they start, so this chooses who plays the next scene.
 */
export async function setQuery(page: Page, key: string, value: string | null): Promise<void> {
  await page.evaluate(
    ([k, v]) => {
      const url = new URL(location.href);
      if (v === null) url.searchParams.delete(k as string);
      else url.searchParams.set(k as string, v);
      history.replaceState(history.state, '', url);
    },
    [key, value] as const,
  );
}

/**
 * Let the bot's fights run `pace` sim steps a frame instead of one (dev build). Only a stage
 * the bot holds is hurried: the sim is fixed-step and the bot reads the sim, so the fight is
 * the same fight, only sooner. Everything played by hand runs in real time.
 * Call before the first `goto`; it survives reloads.
 */
export async function hurryBot(page: Page, pace: number): Promise<void> {
  if (pace <= 1) return;
  await page.addInitScript((n) => {
    type Top = { update(dt: number): void };
    type Hw = {
      stack: { top?: Top; transitioning: boolean };
      ui: { stack: { hasModal: boolean } };
    };
    const tick = (): void => {
      const hw = (window as unknown as { __hw?: Hw }).__hw;
      const fight = document.querySelector(
        '.hw-screen[data-screen="expedition"][data-bot="1"][data-scene="play"]',
      );
      if (hw && fight && !hw.ui.stack.hasModal) {
        const top = hw.stack.top;
        for (let i = 1; i < n && top && hw.stack.top === top && !hw.stack.transitioning; i++) {
          top.update(1 / 60);
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, pace);
}

// ── Walking at the hearth ───────────────────────────────────────────────────────────────────

export const hearthHud = (page: Page): Locator => screen(page, 'hearth');

export async function hearthFact(page: Page, key: string): Promise<string> {
  return (await hearthHud(page).getAttribute(`data-${key}`)) ?? '';
}

export async function hearthPoint(page: Page, key: string): Promise<[number, number] | null> {
  const raw = await hearthFact(page, key);
  if (!raw) return null;
  const [x, y] = raw.split(',').map(Number);
  return [x ?? 0, y ?? 0];
}

// ── Things won: the moment that waits for a press (ui/moment.ts) ────────────────────────────

/**
 * Every moment the run saw, by kind. A small one (it takes no press and goes by itself) is
 * counted as `<kind> (small)`. The whole-story run prints this.
 */
export const momentsSeen: Record<string, number> = {};

/** `gear 3, hearth 2, building (small) 5`: the count, for a log line. */
export function momentsLine(): string {
  const keys = Object.keys(momentsSeen).sort();
  return keys.length > 0 ? keys.map((k) => `${k} ${momentsSeen[k]}`).join(', ') : 'none';
}

/**
 * Take every moment that is up, as a player does: wait until its guard is down (it ignores
 * presses until then, so nothing is closed early), then press its own button. Moments queue, so
 * this goes on until none is left. Small ones are only counted. Returns how many were taken.
 */
export async function takeMoments(page: Page): Promise<number> {
  const small = await page.evaluate(() => {
    const kinds: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.hw-moment-small')) {
      if (el.dataset.e2eSeen !== undefined) continue;
      el.dataset.e2eSeen = '';
      kinds.push(el.dataset.kind ?? '?');
    }
    return kinds;
  });
  for (const kind of small) {
    momentsSeen[`${kind} (small)`] = (momentsSeen[`${kind} (small)`] ?? 0) + 1;
  }
  let taken = 0;
  for (;;) {
    const el = await page.$('.hw-moment');
    if (!el) return taken;
    const kind = (await el.getAttribute('data-kind')) ?? '?';
    await page.waitForFunction((m) => !m.isConnected || m.hasAttribute('data-armed'), el, {
      timeout: 15_000,
    });
    if (await el.evaluate((m) => m.isConnected)) {
      const go = await el.$('[data-role="take"]');
      if (!go) throw new Error(`a ${kind} moment with no button of its own`);
      await go.click();
      await page.waitForFunction((m) => !m.isConnected, el, { timeout: 10_000 });
      momentsSeen[kind] = (momentsSeen[kind] ?? 0) + 1;
      taken += 1;
    }
    await el.dispose();
  }
}

/**
 * Wait for whatever the hearth still owes the traveller (a keeper come home, a finished piece,
 * a hearth level: `data-won`, `data-level-up`) to be shown, and take each as it comes. A player
 * sees these arrive in the first second at home and would not start a chore across them.
 */
export async function settleWon(page: Page): Promise<void> {
  const hud = hearthHud(page);
  const until = Date.now() + 30_000;
  let quiet = 0;
  while (Date.now() < until) {
    const busy =
      (await takeMoments(page)) > 0 ||
      (await hud.getAttribute('data-won')) !== null ||
      (await hud.getAttribute('data-level-up')) !== null;
    quiet = busy ? 0 : quiet + 1;
    if (quiet >= 2) return;
    await page.waitForTimeout(150);
  }
  throw new Error('the hearth still owes a moment after 30 s and never showed it');
}

const KEYS = ['w', 'a', 's', 'd'] as const;

/** Hold a game key down for a while: how things are gathered, at home and in a glade. */
export async function holdKey(page: Page, key: string, ms: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

/**
 * Walk toward a point (or the objective's gold marker) until `done` says so. Steers by the
 * hero's published position, eight ways, the way a hand on WASD does. Returns whether it got
 * there; `must` makes not getting there a failure.
 */
export async function walk(
  page: Page,
  target: [number, number] | 'goal',
  done: () => Promise<boolean>,
  seconds = 14,
  must = true,
): Promise<boolean> {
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
  let until = Date.now() + seconds * 1000;
  let last = '';
  let stuckSince = 0;
  let aroundUntil = 0;
  let turn = false;
  try {
    while (Date.now() < until) {
      // Something won is being shown: hands off the keys, take it, and walk on. The time it
      // took is not the walk's.
      if ((await page.locator('.hw-moment').count()) > 0) {
        const t0 = Date.now();
        for (const key of KEYS) await set(key, false);
        await takeMoments(page);
        until += Date.now() - t0;
        continue;
      }
      if (await done()) return true;
      const hero = await hearthPoint(page, 'hero');
      const to = target === 'goal' ? await hearthPoint(page, 'goal') : target;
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
          turn = !turn;
        }
        if (now < aroundUntil) {
          const sideways = Math.abs(dy) >= Math.abs(dx);
          await set('d', sideways && turn);
          await set('a', sideways && !turn);
          await set('s', !sideways && turn);
          await set('w', !sideways && !turn);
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
  const ok = await done();
  if (must) {
    const at = `hero ${await hearthFact(page, 'hero')}, prompt "${await hearthFact(page, 'prompt')}"`;
    expect(ok, `walked to ${String(target)} in ${seconds}s (${at})`).toBe(true);
  }
  return ok;
}

export const promptIs =
  (page: Page, kind: string): (() => Promise<boolean>) =>
  async () =>
    (await hearthFact(page, 'prompt')) === kind;

export const nearPoint =
  (page: Page, x: number, y: number, r: number): (() => Promise<boolean>) =>
  async () => {
    const hero = await hearthPoint(page, 'hero');
    return hero !== null && Math.hypot(hero[0] - x, hero[1] - y) < r;
  };

/** Where the hearthstone and the road sign stand (scenes/hearth/world.ts). */
export const HEARTHSTONE: [number, number] = [0, 100];
export const ROAD_SIGN: [number, number] = [0, 1320];
/** In front of the store shelf the hearth starts with. */
export const STORE: [number, number] = [450, 150];

// ── The first visit ─────────────────────────────────────────────────────────────────────────

/**
 * The opening's staff step by keys: gather the wood, then Look at the store's workbench and
 * start the staff on its card. The bench works on alone; the staff is ready at the first homecoming.
 */
export async function bindFirstStaff(
  page: Page,
  beat: (name: string) => Promise<unknown> = async () => {},
): Promise<void> {
  const hud = hearthHud(page);
  await expect(hud).toHaveAttribute('data-step', 'gatherForGear');
  await beat('staff-wood');
  // At the marked log (a bush passed on the way also offers a pick: that is not it).
  const atGoal = async (): Promise<boolean> => {
    const hero = await hearthPoint(page, 'hero');
    const goal = await hearthPoint(page, 'goal');
    return !!hero && !!goal && Math.hypot(goal[0] - hero[0], goal[1] - hero[1]) < 150;
  };
  for (let i = 0; i < 12 && (await hearthFact(page, 'step')) === 'gatherForGear'; i++) {
    await walk(
      page,
      'goal',
      async () =>
        ((await hearthFact(page, 'prompt')) === 'node' && (await atGoal())) ||
        (await hearthFact(page, 'step')) !== 'gatherForGear',
    );
    if ((await hearthFact(page, 'step')) !== 'gatherForGear') break;
    await holdKey(page, 'e', 900);
  }
  await expect(hud).toHaveAttribute('data-step', 'makeGear');
  await walk(page, 'goal', promptIs(page, 'bench-start'));
  await beat('staff-bench');
  // Look at the store: the staff's row is on its card, and one press starts it.
  await expect(async () => {
    await tap(page, 'e');
    await expect(page.locator('.tc-panel [data-place]')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await page
    .locator('.tc-panel .hw-up[data-kind="gear"] .hw-up-start:not([disabled])')
    .first()
    .click();
  // The row turns to "being made"; put the card away and the light draws the first Hollow.
  await expect(
    page.locator('.tc-panel .hw-up[data-kind="gear"][data-state="making"]'),
  ).toBeVisible();
  await tap(page, 'Escape');
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  await expect(hud).toHaveAttribute('data-step', 'strikeHollow');
  await beat('staff-started');
}

/**
 * The hearth's first visit by real keys: carry the flame, light the hearthstone, pick berries,
 * strike the Hollow, take the road. Ends with the map open. `beat` is called at each step.
 */
export async function playFirstVisit(
  page: Page,
  beat: (name: string) => Promise<unknown> = async () => {},
): Promise<void> {
  const hud = hearthHud(page);
  await expect(hud).toHaveAttribute('data-step', 'carryFlame');
  await beat('first-visit-start');
  await walk(page, 'goal', promptIs(page, 'hearthstone'));
  await expect(hud).toHaveAttribute('data-step', 'lightHearthstone');
  await page.keyboard.down('e');
  await expect(hud).toHaveAttribute('data-lit', '1');
  await page.keyboard.up('e');
  await expect(hud).toHaveAttribute('data-step', 'pickBerries');
  await beat('first-visit-lit');

  for (let i = 0; i < 8 && (await hearthFact(page, 'step')) === 'pickBerries'; i++) {
    await walk(
      page,
      'goal',
      async () =>
        (await hearthFact(page, 'prompt')) === 'node' ||
        (await hearthFact(page, 'step')) !== 'pickBerries',
    );
    if ((await hearthFact(page, 'step')) !== 'pickBerries') break;
    await holdKey(page, 'e', 900);
  }
  await bindFirstStaff(page, beat);
  await expect(hud).toHaveAttribute('data-step', 'strikeHollow');

  await page.waitForTimeout(600);
  const foe = await hearthPoint(page, 'goal');
  expect(foe, 'the first Hollow is marked').not.toBeNull();
  if (!foe) return;
  await walk(page, foe, nearPoint(page, foe[0], foe[1], 60));
  await beat('first-visit-hollow');
  for (let i = 0; i < 24 && (await hearthFact(page, 'step')) === 'strikeHollow'; i++) {
    await tap(page, 'j');
    await page.waitForTimeout(330);
  }
  await expect(hud).toHaveAttribute('data-step', 'takeRoad');

  await walk(page, 'goal', promptIs(page, 'sign'), 20);
  await beat('first-visit-road');
  await tap(page, 'e');
  await expect(screen(page, 'map')).toBeVisible();
}

// ── Chores at home ──────────────────────────────────────────────────────────────────────────

/** Close whatever is open at the hearth: a card, the book. */
async function closePanel(page: Page): Promise<void> {
  for (let i = 0; i < 3 && (await page.locator('.tc-panel').count()) > 0; i++) {
    const close = page.locator('.tc-panel [data-action="close"]');
    if ((await close.count()) > 0) await close.last().click();
    else await tap(page, 'Escape');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.tc-panel')).toHaveCount(0);
}

const book = (page: Page): Locator => panel(page, 'hw-menu-panel');

/**
 * Open the book (Esc, or as it stands) at one of the hearth's pages. False when the book has
 * no such page yet (nothing is shown before it works, D-054): the book is then closed again.
 */
export async function openBook(page: Page, tab: string): Promise<boolean> {
  await page.waitForTimeout(400);
  await expect(async () => {
    if ((await book(page).count()) === 0) await tap(page, 'Escape');
    await expect(book(page)).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  const t = book(page).locator(`[role="tab"][data-tab="${tab}"]`);
  if ((await t.count()) === 0) {
    await closePanel(page);
    return false;
  }
  await t.click();
  await expect(book(page).locator(`[data-page="${tab}"]`)).toBeVisible();
  return true;
}

/** Walk to the hearthstone and look at it: the book opens at its Hearth page. */
export async function openHearthstone(page: Page): Promise<void> {
  await page.waitForTimeout(400);
  await expect(async () => {
    await walk(page, HEARTHSTONE, promptIs(page, 'hearthstone'), 25);
    await tap(page, 'e');
    await expect(book(page).locator('[data-page="hearth"]')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 40_000 });
}

/**
 * On the open Hearth page: carry every blessing a slot has room for. Returns the blessings
 * set. Leaves the book open.
 */
export async function carryBlessings(page: Page): Promise<string[]> {
  const set: string[] = [];
  for (let i = 0; i < 4; i++) {
    const go = book(page).locator('[data-key^="blessing:"][data-act="carry"]').first();
    if ((await go.count()) === 0) break;
    const id = ((await go.getAttribute('data-key')) ?? '').replace('blessing:', '');
    await go.click();
    // A full hand refuses: the row stays as it was.
    if (set.includes(id)) break;
    set.push(id);
    await page.waitForTimeout(150);
  }
  return set;
}

/** Rest until morning and read the morning report. The book must be open at its Hearth page. */
export async function restUntilMorning(page: Page): Promise<void> {
  await book(page).locator('[data-action="rest"]').click();
  await expect(panel(page, 'hw-morning-panel')).toBeVisible({ timeout: 20_000 });
  await action(page, 'done').click();
  await expect(panel(page, 'hw-morning-panel')).toHaveCount(0);
}

/** Start every row of the open page that can be started. Returns the rows' ids. */
async function startRows(page: Page, rows: string): Promise<string[]> {
  const started: string[] = [];
  for (let i = 0; i < 4; i++) {
    const go = page.locator(`.tc-panel ${rows} .hw-up-start:not([disabled])`).first();
    if ((await go.count()) === 0) break;
    const id = (await go.getAttribute('data-key')) ?? '?';
    if (started.includes(id)) break;
    await go.click();
    started.push(id);
    await page.waitForTimeout(200);
  }
  return started;
}

/** Places to try a plan, in order (world px; clear of the hearthstone, the store and the bushes). */
const PLAN_SPOTS: readonly [number, number][] = [
  [-450, 420],
  [450, 480],
  [-750, 150],
  [-150, 700],
  [300, 760],
  [-600, -450],
  [-900, 600],
  [750, -300],
  [0, -600],
  [900, 300],
  [-1050, -150],
  [600, 1000],
];

/** Carry the plan in hand to the first spot it fits and set it down. False if nowhere took it. */
async function setDownHere(page: Page, from: number): Promise<boolean> {
  // A spot out in the cold also "fits", but there the first Enter only asks. Wait for the plain
  // `place` prompt: it fits and it is in the warm light, so one press sets the plan down.
  const fits = promptIs(page, 'place');
  const down = async () => (await hearthFact(page, 'placing')) === '';
  for (let k = 0; k < PLAN_SPOTS.length; k++) {
    const spot = PLAN_SPOTS[(from + k) % PLAN_SPOTS.length];
    if (!spot) continue;
    if (!(await walk(page, spot, fits, 10, false))) continue;
    await tap(page, 'Enter');
    if (await settles(page, down, 2000)) return true;
  }
  // Put the plan away: Esc with a plan in hand does that, and the book stays shut.
  await tap(page, 'Escape');
  await settles(page, down, 2000);
  return false;
}

/** Poll `ok` for up to `ms`; true as soon as it holds. For facts that follow a press. */
async function settles(page: Page, ok: () => Promise<boolean>, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await ok()) return true;
    await page.waitForTimeout(100);
  }
  return ok();
}

/**
 * From the book's Plans page: take a work building the store can pay for, one the hearth does
 * not have yet when there is one. Leaves the plan in hand (book closed), or closes the book
 * and returns null when nothing can be taken.
 */
async function chooseWorkPlan(page: Page): Promise<string | null> {
  if (!(await openBook(page, 'plans'))) return null;
  // A keeper with no work comes first: prefer a kind of building the hearth does not have yet.
  const have = new Set((await saved(page)).hearth?.built ?? []);
  const plans = book(page).locator(
    '.hw-up[data-up^="plan:"]:not([data-up="plan:nest"]) .hw-up-start:not([disabled])',
  );
  const kinds = await plans.evaluateAll((els) =>
    els.map((el) => (el.getAttribute('data-key') ?? '').replace('plan:', '')),
  );
  const kind = kinds.find((k) => !have.has(k)) ?? kinds[0];
  if (!kind) {
    await closePanel(page);
    return null;
  }
  await book(page).locator(`.hw-up[data-up="plan:${kind}"] .hw-up-start`).click();
  await expect(book(page)).toHaveCount(0);
  return kind;
}

/**
 * Look at the place the gold marker stands at (its card opens). False if it was never reached
 * or nothing opened.
 */
async function lookAtGoal(page: Page, prompts: readonly string[]): Promise<boolean> {
  const there = async () => prompts.includes(await hearthFact(page, 'prompt'));
  if (!(await walk(page, 'goal', there, 25, false))) return false;
  await tap(page, 'e');
  return settles(
    page,
    async () => (await page.locator('.tc-panel [data-place]').count()) > 0,
    2000,
  );
}

/**
 * For a failure's message: note each page (`.tc-panel`) as it opens, with what the hearth said
 * and the last keys, so "a page was left open" says what opened it. Installed once per document.
 */
async function watchPages(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __e2ePages?: string[] };
    if (w.__e2ePages) return;
    const log: string[] = [];
    w.__e2ePages = log;
    const keys: string[] = [];
    const key = (e: KeyboardEvent): void => {
      keys.push(`${e.type === 'keydown' ? '+' : '-'}${e.key}@${Math.round(performance.now())}`);
      if (keys.length > 8) keys.shift();
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (!(n instanceof HTMLElement)) continue;
          const panel = n.matches('.tc-panel') ? n : n.querySelector('.tc-panel');
          if (!panel) continue;
          const hud = document.querySelector<HTMLElement>('[data-screen="hearth"]');
          log.push(
            `${panel.className.split(' ').pop()}@${Math.round(performance.now())} prompt=${hud?.dataset.prompt} step=${hud?.dataset.step} moments=${document.querySelectorAll('.hw-moment').length} keys=${keys.join(',')}`,
          );
          if (log.length > 4) log.shift();
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
}

/** The pages `watchPages` saw open, newest last. */
async function pageLog(page: Page): Promise<string> {
  const log = await page.evaluate(
    () => (window as unknown as { __e2ePages?: string[] }).__e2ePages ?? [],
  );
  return `pages opened: ${log.join(' | ') || 'none seen'}`;
}

/** What the chores did, for the spec to assert on and to print. */
export interface Chores {
  steps: string[];
  carried: string[];
  built: number;
  packed: boolean;
  /** Work buildings set down because the chip asked (`buildWork`). */
  work: string[];
  /** Gear asked for because the chip asked (`makeGear`). */
  gear: string[];
  gaveUp: string | null;
}

/**
 * Do what the objective chip asks until it says to take the road: raise a nest, gather for
 * it, carry the new blessing, pick for the road, read the Keepers page. This is the attentive player's
 * visit, driven only by the chip (`data-step`) and the gold marker (`data-goal`).
 */
export async function followChip(page: Page, budget = 14): Promise<Chores> {
  const out: Chores = {
    steps: [],
    carried: [],
    built: 0,
    packed: false,
    work: [],
    gear: [],
    gaveUp: null,
  };
  await watchPages(page);
  let nest = 0;
  let same = 0;
  let before = '';
  for (let i = 0; i < budget; i++) {
    // The hearth ignores keys for a moment after a panel closes, so a held key does not leak.
    await page.waitForTimeout(400);
    // Something won is shown before anything else is asked: take it, then read the chip.
    await settleWon(page);
    const step = await hearthFact(page, 'step');
    out.steps.push(step);
    same = step === before ? same + 1 : 0;
    before = step;
    if (same >= 3) {
      out.gaveUp = step;
      break;
    }
    // `rest` is the chip once the story is told: nothing left that the road wants.
    if (step === 'takeRoad' || step === 'stay' || step === 'rest') break;
    if (step === 'openPlans') {
      if (!(await openBook(page, 'plans'))) {
        out.gaveUp = 'openPlans: the book has no Plans page';
        break;
      }
      const plan = book(page).locator('.hw-up[data-up="plan:nest"] .hw-up-start:not([disabled])');
      if ((await plan.count()) === 0) {
        await closePanel(page);
        out.gaveUp = 'openPlans';
        break;
      }
      await plan.click();
      await expect(book(page)).toHaveCount(0);
    } else if (step === 'placePlan') {
      const placed = await setDownHere(page, nest);
      nest += 1;
      if (!placed) {
        out.gaveUp = 'placePlan';
        break;
      }
    } else if (step === 'raisePlan' || step === 'helpRaise') {
      // Look at the site and press "Help raise it" once: the traveller works on with no key
      // held until it stands (the hearth says how many seconds are left, D-042).
      if (!(await lookAtGoal(page, ['site', 'building']))) {
        // A keeper finished it first, or something stood in the way: read the chip again.
        continue;
      }
      const help = page.locator('.tc-panel [data-action="help"]');
      if ((await help.count()) === 0) {
        await closePanel(page);
        continue;
      }
      await help.click();
      await expect(page.locator('.tc-panel')).toHaveCount(0);
      const until = Date.now() + 90_000;
      while (Date.now() < until && (await hearthFact(page, 'step')) === step) {
        if ((await page.locator('.hw-moment').count()) > 0) await takeMoments(page);
        else if ((await hearthFact(page, 'raising')) === '') break;
        else await page.waitForTimeout(250);
      }
      if ((await hearthFact(page, 'step')) !== step) {
        out.built += 1;
        same = 0;
      }
    } else if (step === 'helpGear') {
      // A piece under way is the keeper's work: nothing for the traveller's hands. The chip
      // says so; the walker reads it and waits a breath.
      await page.waitForTimeout(1500);
    } else if (step === 'feed' || step === 'pickForRoad') {
      // A keeper went hungry, or the road wants berries: the chip points at a bush.
      const there = async () =>
        (await hearthFact(page, 'prompt')) === 'node' || (await hearthFact(page, 'step')) !== step;
      if (!(await walk(page, 'goal', there, 25, false))) {
        out.gaveUp = step;
        break;
      }
      if ((await hearthFact(page, 'prompt')) === 'node') await holdKey(page, 'e', 2600);
      await page.waitForTimeout(300);
      if (step === 'pickForRoad') out.packed = true;
      same = 0;
    } else if (step === 'buildWork') {
      // A keeper has nowhere to work and the store can pay: the book's Plans page, the work
      // building, and the chip turns to `placePlan`, then `raisePlan`, which the loop follows.
      const kind = await chooseWorkPlan(page);
      if (!kind) {
        out.gaveUp = 'buildWork';
        break;
      }
      out.work.push(kind);
      same = 0;
    } else if (step === 'makeGear') {
      // The marker stands at the bench: its card has the piece's row, and one press starts it.
      // If the bench is not reached (a keeper at work there takes the prompt), the book's Gear
      // page has the same row.
      await settleWon(page);
      const looked = await lookAtGoal(page, ['bench-start', 'bench', 'store', 'building']);
      if (!looked) await openBook(page, 'gear');
      const got = await startRows(page, '.hw-up[data-kind="gear"]');
      await closePanel(page);
      if (got.length === 0) {
        out.gaveUp = `makeGear: no row could be started (${looked ? 'card' : 'book'})`;
        break;
      }
      out.gear.push(...got);
      same = 0;
    } else if (step === 'gatherFor' || step === 'gatherForGear') {
      const found = await walk(
        page,
        'goal',
        async () =>
          (await hearthFact(page, 'prompt')) === 'node' ||
          (await hearthFact(page, 'step')) !== step,
        20,
        false,
      );
      if (found && (await hearthFact(page, 'prompt')) === 'node') {
        await holdKey(page, 'e', 1300);
        same = 0;
      }
    } else if (step === 'chooseBlessing' || step === 'carryBlessing') {
      await openHearthstone(page);
      out.carried.push(...(await carryBlessings(page)));
      await closePanel(page);
    } else if (step === 'openLedger') {
      // The keepers are a page of the book.
      if (!(await openBook(page, 'keepers'))) {
        out.gaveUp = 'openLedger: the book has no Keepers page';
        break;
      }
      await closePanel(page);
    } else {
      out.gaveUp = step;
      break;
    }
  }
  // Every chore closes what it opened: a page left up would swallow the next key.
  const open = page.locator('.tc-panel');
  if ((await open.count()) > 0) {
    const name = (await open.first().getAttribute('class')) ?? '';
    throw new Error(
      `the chores left a page open (${name}) after: ${out.steps.slice(-4).join(' ')}; ${await pageLog(page)}`,
    );
  }
  return out;
}

/**
 * What the homecoming page and the Keepers page ask for and the chip does not: set down one
 * work building the store can pay for. Returns the building set down, or null.
 */
export async function setDownWork(page: Page, from = 3): Promise<string | null> {
  const kind = await chooseWorkPlan(page);
  if (!kind) return null;
  return (await setDownHere(page, from)) ? kind : null;
}

/** On the book's Plans page: start every better building the store can pay for. How many. */
export async function upgradeBuildings(page: Page): Promise<number> {
  if (!(await openBook(page, 'plans'))) return 0;
  const got = await startRows(page, '.hw-up[data-kind="building"]:not([data-up^="plan:"])');
  await closePanel(page);
  return got.length;
}

/** On the book's Gear page: start every piece the store can pay for. Returns what was started. */
export async function askForGear(page: Page): Promise<string[]> {
  if (!(await openBook(page, 'gear'))) return [];
  const got = await startRows(page, '.hw-up[data-kind="gear"]');
  await closePanel(page);
  return got;
}

/** Walk to the road sign and open the map. */
export async function takeRoad(page: Page): Promise<void> {
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  await page.waitForTimeout(400);
  await walk(page, ROAD_SIGN, promptIs(page, 'sign'), 40);
  await tap(page, 'e');
  // A light pack is said once at the sign; it never stops the traveller leaving.
  await page.waitForTimeout(300);
  const anyway = page
    .locator('.tc-panel.hw-confirm')
    .getByRole('button', { name: 'Set out anyway' });
  if ((await anyway.count()) > 0) await anyway.click();
  await expect(screen(page, 'map')).toBeVisible();
}

// ── The road ────────────────────────────────────────────────────────────────────────────────

/** Read the open story chapter to its last page and close it. Says which chapter it was. */
export async function readOpenChapter(page: Page): Promise<string> {
  const story = screen(page, 'story');
  await expect(story).toBeVisible();
  const chapter = (await story.getAttribute('data-chapter')) ?? '';
  const here = page.locator(`.hw-screen[data-screen="story"][data-chapter="${chapter}"]`);
  for (let i = 0; i < 14; i++) {
    const turn = here.locator('[data-action="turn-page"]');
    // The last page is marked `data-last`; an older reader only says "Begin" there.
    const last =
      (await turn.getAttribute('data-last')) === 'true' || (await turn.textContent()) === 'Begin';
    await turn.click();
    if (last) break;
  }
  await expect(here).toHaveCount(0);
  return chapter;
}

export interface StageNote {
  stage: number;
  /** Flame when the stage began and when it ended (cleared or fell). */
  flameIn: number;
  flameOut: number;
  status: string;
  seconds: number;
}

/**
 * Watch one stage the bot plays, to its end. Returns how it went; the page is then on whatever
 * came next (the next stage, the meadow, the last page, or home after a fall).
 */
export async function watchStage(page: Page, timeoutMs: number): Promise<StageNote> {
  const root = screen(page, 'expedition');
  await expect(root).toHaveAttribute('data-status', 'active', { timeout: 30_000 });
  await expect(root).toHaveAttribute('data-bot', '1');
  const stage = Number(await root.getAttribute('data-stage'));
  const t0 = Date.now();
  const flameIn = Number(await root.getAttribute('data-flame'));
  let flameOut = flameIn;
  let status = 'active';
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
          return el
            ? {
                status: el.dataset.status ?? '',
                stage: el.dataset.stage ?? '',
                flame: el.dataset.flame ?? '',
              }
            : null;
        });
        if (!now) return true;
        if (Number(now.stage) !== stage) return true;
        if (now.flame !== '') flameOut = Number(now.flame);
        if (now.status !== 'active') status = now.status;
        return false;
      },
      { timeout: timeoutMs, intervals: [250], message: `stage ${stage} ends` },
    )
    .toBe(true);
  if (status !== 'fell') status = 'cleared';
  return { stage, flameIn, flameOut, status, seconds: (Date.now() - t0) / 1000 };
}

export interface RouteNote extends StageNote {
  /** Lamps burning at the end, and how many the stage has ("2/3" on the page). */
  lit: number;
  lamps: number;
  /** The coldest the dark got, 0–100 (100 is where it starts to take flame). */
  chill: number;
  /** Lowest the flame stood. */
  flameLow: number;
  /** Each place the gold marker stood, in the order it led. */
  goals: string[];
}

/**
 * Watch the bot cross one shaped stage to its end, by what the road publishes about its
 * shape: `data-stones` (lamps lit of all), `data-chill` (the cold of the dark) and `data-goal`
 * (where the gold marker stands). The page must already be on the stage (dev route, `bot=1`);
 * it is then on whatever came next, as with `watchStage`.
 */
export async function watchRoute(page: Page, timeoutMs: number): Promise<RouteNote> {
  const root = screen(page, 'expedition');
  await expect(root).toHaveAttribute('data-status', 'active', { timeout: 30_000 });
  await expect(root).toHaveAttribute('data-bot', '1');
  const stage = Number(await root.getAttribute('data-stage'));
  const t0 = Date.now();
  const flameIn = Number(await root.getAttribute('data-flame'));
  const note: RouteNote = {
    stage,
    flameIn,
    flameOut: flameIn,
    status: 'active',
    seconds: 0,
    lit: 0,
    lamps: 0,
    chill: 0,
    flameLow: flameIn,
    goals: [],
  };
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>('.hw-screen[data-screen="expedition"]');
          const d = el?.dataset;
          return d
            ? {
                status: d.status ?? '',
                stage: d.stage ?? '',
                flame: d.flame ?? '',
                stones: d.stones ?? '',
                chill: d.chill ?? '',
                goal: d.goal ?? '',
              }
            : null;
        });
        if (!now || Number(now.stage) !== stage) return true;
        if (now.flame !== '') {
          note.flameOut = Number(now.flame);
          note.flameLow = Math.min(note.flameLow, note.flameOut);
        }
        const [lit, lamps] = now.stones.split('/').map(Number);
        if (Number.isFinite(lit) && Number.isFinite(lamps)) {
          note.lit = lit as number;
          note.lamps = lamps as number;
        }
        note.chill = Math.max(note.chill, Number(now.chill) || 0);
        if (now.goal !== '' && note.goals[note.goals.length - 1] !== now.goal)
          note.goals.push(now.goal);
        if (now.status !== 'active') note.status = now.status;
        // On to the exit after the last Hollow: a lamp may still stand between.
        return now.status === 'fell';
      },
      { timeout: timeoutMs, intervals: [200], message: `stage ${stage} ends` },
    )
    .toBe(true);
  if (note.status !== 'fell') note.status = 'cleared';
  note.seconds = (Date.now() - t0) / 1000;
  return note;
}

export interface MeadowNote {
  keeper: string;
  startles: number;
  seconds: number;
}

/**
 * The keeper's meadow by real keys, read the way a player reads it: walk up while it is
 * looking, stand still while it is not, offer when it is curious, step back from a berry set
 * down. Every key follows a fact on the page; a look that turns first only costs a beat.
 */
export async function playMeadow(
  page: Page,
  beat: (name: string) => Promise<unknown> = async () => {},
): Promise<MeadowNote> {
  const root = screen(page, 'befriend');
  await expect(root).toBeVisible();
  const keeper = (await root.getAttribute('data-keeper')) ?? '';
  const facts = () =>
    root
      .evaluate((el) => ({
        mood: el.getAttribute('data-mood') ?? '',
        near: el.hasAttribute('data-near'),
        turning: el.hasAttribute('data-turning'),
        laid: el.hasAttribute('data-laid'),
        prompt: el.getAttribute('data-prompt') ?? '',
        startles: Number(el.getAttribute('data-startles') ?? 0),
        // The creature sits where the ring left it, on any side of the traveller (D-064).
        hero: (el.getAttribute('data-hero') ?? '').split(',').map(Number),
        seat: (el.getAttribute('data-seat') ?? '').split(',').map(Number),
      }))
      .catch(() => null);
  const t0 = Date.now();
  let held = '';
  /** Hold these keys ("KeyD KeyS") and no others. */
  const hold = async (keys: string) => {
    if (keys === held) return;
    for (const k of held.split(' ')) if (k && !keys.includes(k)) await page.keyboard.up(k);
    for (const k of keys.split(' ')) if (k && !held.includes(k)) await page.keyboard.down(k);
    held = keys;
  };
  /** The keys that walk toward the creature (`to` 1) or back from it (-1). */
  const way = (now: { hero: number[]; seat: number[] }, to: 1 | -1): string => {
    const dx = ((now.seat[0] ?? 0) - (now.hero[0] ?? 0)) * to;
    const dy = ((now.seat[1] ?? 0) - (now.hero[1] ?? 0)) * to;
    const x = Math.abs(dx) > 24 ? (dx > 0 ? 'KeyD' : 'KeyA') : '';
    const y = Math.abs(dy) > 24 ? (dy > 0 ? 'KeyS' : 'KeyW') : '';
    return `${x} ${y}`.trim() || (to > 0 ? 'KeyD' : 'KeyA');
  };

  let startles = 0;
  let shown = false;
  // The meadow cannot be failed and ends inside two minutes whatever is done.
  const end = Date.now() + 170_000;
  try {
    while (Date.now() < end) {
      const now = await facts();
      if (!now || now.mood === 'friends') break;
      startles = now.startles;
      const looking = now.mood === 'curious' && !now.turning;
      if (now.laid) {
        // It will not eat from the hand: back out of the ring.
        await hold(way(now, -1));
      } else if (looking && !now.near && now.prompt !== 'befriend.prompt.drawn') {
        await hold(way(now, 1));
      } else {
        await hold('');
        if (looking && now.near) {
          if (!shown) {
            shown = true;
            await beat(`meadow-${keeper}`);
          }
          await tap(page, 'KeyE');
          // The offer is answered (glad, set down, or friends) before the next is thought of.
          await expect
            .poll(
              async () => {
                const f = await facts();
                return f?.mood !== 'curious' || f.laid;
              },
              { timeout: 10_000, intervals: [50] },
            )
            .toBe(true);
          continue;
        }
      }
      await page.waitForTimeout(50);
    }
  } finally {
    await hold('');
  }
  // Friends: the plate stays until the player chooses to walk home together.
  await root.locator('[data-action="walk-home"]').click({ timeout: 20_000 });
  await expect(root).toHaveCount(0, { timeout: 20_000 });
  return { keeper, startles, seconds: (Date.now() - t0) / 1000 };
}

/** The open homecoming page: how the traveller came home and what the page says. */
export async function readHomecoming(
  page: Page,
): Promise<{ kind: string; headline: string; text: string }> {
  const sheet = panel(page, 'hw-homecoming-panel');
  await expect(sheet).toBeVisible({ timeout: 30_000 });
  const home = sheet.locator('.hw-home');
  return {
    kind: (await home.getAttribute('data-kind')) ?? '',
    headline: (await sheet.locator('[data-role="headline"]').textContent()) ?? '',
    text: (await sheet.textContent()) ?? '',
  };
}

export async function closeHomecomingPage(page: Page): Promise<void> {
  await action(page, 'close-homecoming').click();
  await expect(panel(page, 'hw-homecoming-panel')).toHaveCount(0);
}
