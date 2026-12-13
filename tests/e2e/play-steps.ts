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

/** Close whatever hearth panel is open. */
async function closePanel(page: Page): Promise<void> {
  const close = page.locator('.tc-panel [data-action="close"]');
  for (let i = 0; i < 3 && (await close.count()) > 0; i++) {
    await close.first().click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.tc-panel')).toHaveCount(0);
}

/** Walk to the hearthstone and open it. */
export async function openHearthstone(page: Page): Promise<void> {
  await page.waitForTimeout(400);
  await walk(page, HEARTHSTONE, promptIs(page, 'hearthstone'), 25);
  await tap(page, 'e');
  await expect(panel(page, 'hw-hearthstone-panel')).toBeVisible();
}

/**
 * At the hearthstone: carry every blessing on the bench that a slot has room for. Returns the
 * blessings set. Leaves the panel open.
 */
export async function carryBlessings(page: Page): Promise<string[]> {
  const set: string[] = [];
  for (let i = 0; i < 4; i++) {
    const go = page.locator('.tc-panel [data-action^="carry-"]:not([disabled])').first();
    if ((await go.count()) === 0) break;
    const id = ((await go.getAttribute('data-action')) ?? '').replace('carry-', '');
    await go.click();
    set.push(id);
    await page.waitForTimeout(150);
  }
  return set;
}

/** Rest at the hearthstone until morning and read the morning report. The panel must be open. */
export async function restUntilMorning(page: Page): Promise<void> {
  await action(page, 'rest').click();
  await expect(panel(page, 'hw-morning-panel')).toBeVisible({ timeout: 20_000 });
  await action(page, 'done').click();
  await expect(panel(page, 'hw-morning-panel')).toHaveCount(0);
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
  // Put the plan away.
  await tap(page, 'Backspace');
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
 * In the open Plans panel: choose a work building the store can pay for, one the hearth does
 * not have yet when there is one. Leaves the plan in hand (panel closed), or closes the panel
 * and returns null when nothing can be chosen.
 */
async function chooseWorkPlan(page: Page): Promise<string | null> {
  // A keeper with no work comes first: prefer a kind of building the hearth does not have yet.
  const have = new Set((await saved(page)).hearth?.built ?? []);
  const plans = page.locator(
    '.tc-panel [data-action^="plan-"]:not([disabled]):not([data-action="plan-nest"])',
  );
  const kinds = await plans.evaluateAll((els) =>
    els.map((el) => (el.getAttribute('data-action') ?? '').replace('plan-', '')),
  );
  const kind = kinds.find((k) => !have.has(k)) ?? kinds[0];
  if (!kind) {
    await closePanel(page);
    return null;
  }
  await action(page, `plan-${kind}`).click();
  await expect(panel(page, 'hw-plans-panel')).toHaveCount(0);
  return kind;
}

/**
 * Hold a game key while `on` stays true, for up to `ms`. True if `on` turned false in time:
 * how a player lends a hand at a site or a bench until the chip moves on.
 */
async function holdWhile(
  page: Page,
  key: string,
  on: () => Promise<boolean>,
  ms: number,
): Promise<boolean> {
  const until = Date.now() + ms;
  await page.keyboard.down(key);
  try {
    while (Date.now() < until) {
      if ((await page.locator('.hw-moment').count()) > 0) {
        // Something won is shown mid-hold: let go, take it, and take hold again, unless the
        // hold is already done (a new press would then be a press on whatever is there now).
        await page.keyboard.up(key);
        await takeMoments(page);
        if (!(await on())) return true;
        await page.keyboard.down(key);
        continue;
      }
      if (!(await on())) return true;
      await page.waitForTimeout(250);
    }
  } finally {
    await page.keyboard.up(key);
  }
  return !(await on());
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
 * it, carry the new blessing, fill the pack, read the ledger. This is the attentive player's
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
      await tap(page, 'b');
      await expect(panel(page, 'hw-plans-panel')).toBeVisible();
      const plan = action(page, 'plan-nest');
      if ((await plan.count()) === 0 || !(await plan.isEnabled())) {
        await closePanel(page);
        out.gaveUp = 'openPlans';
        break;
      }
      await plan.click();
      await expect(panel(page, 'hw-plans-panel')).toHaveCount(0);
    } else if (step === 'placePlan') {
      const placed = await setDownHere(page, nest);
      nest += 1;
      if (!placed) {
        out.gaveUp = 'placePlan';
        break;
      }
    } else if (step === 'raisePlan') {
      if (!(await walk(page, 'goal', promptIs(page, 'site'), 25, false))) {
        out.gaveUp = 'raisePlan';
        break;
      }
      await page.keyboard.down('e');
      await expect
        .poll(async () => (await hearthFact(page, 'step')) !== 'raisePlan', { timeout: 60_000 })
        .toBe(true);
      await page.keyboard.up('e');
      out.built += 1;
    } else if (step === 'helpRaise' || step === 'helpGear') {
      // Work under way that a keeper finishes alone: lend a hand (hold E) until the chip moves
      // on. The hearth says how many seconds are left (D-042), so a hand is never a blind wait.
      const at = step === 'helpRaise' ? 'site' : 'craft';
      if (!(await walk(page, 'goal', promptIs(page, at), 25, false))) {
        // Say what stood in the way: the spot the traveller ended on.
        out.gaveUp = `${step}: never reached it (prompt "${await hearthFact(page, 'prompt')}")`;
        break;
      }
      const stillHere = async () =>
        (await hearthFact(page, 'step')) === step && (await hearthFact(page, 'prompt')) === at;
      await holdWhile(page, 'e', stillHere, 90_000);
      if ((await hearthFact(page, 'step')) === step && (await hearthFact(page, 'prompt')) !== at) {
        // Walked off or pushed aside: try again from the top of the loop.
        continue;
      }
      if ((await hearthFact(page, 'step')) === step) {
        out.gaveUp = `${step}: still under way after 90 s of helping`;
        break;
      }
      if (step === 'helpRaise') out.built += 1;
      same = 0;
    } else if (step === 'feed') {
      // A keeper went hungry: berries in the pack go to its supper at the store, or else the
      // chip points at a bush to pick from (D-042).
      const fed = async () => (await hearthFact(page, 'step')) !== 'feed';
      const there = async () => {
        const p = await hearthFact(page, 'prompt');
        return p === 'store-feed' || p === 'node' || (await fed());
      };
      if (!(await walk(page, 'goal', there, 25, false))) {
        out.gaveUp = 'feed';
        break;
      }
      const p = await hearthFact(page, 'prompt');
      if (p === 'store-feed') await tap(page, 'e');
      else if (p === 'node') await holdKey(page, 'e', 1300);
      await page.waitForTimeout(300);
      same = 0;
    } else if (step === 'buildWork') {
      // A keeper has nowhere to work and the store can pay: Plans (B), the work building, and
      // the chip turns to `placePlan`, then `raisePlan`/`helpRaise`, which the loop follows.
      await tap(page, 'b');
      await expect(panel(page, 'hw-plans-panel')).toBeVisible();
      const kind = await chooseWorkPlan(page);
      if (!kind) {
        out.gaveUp = 'buildWork';
        break;
      }
      out.work.push(kind);
      same = 0;
    } else if (step === 'makeGear') {
      // The marker stands at the bench. Goods waiting there come off first (the same spot is a
      // bench once it is cleared); a tap at the bench opens the gear page. The store shelf is a
      // bench with no tap of its own, so its gear is asked for at the hearthstone.
      const there = async () => {
        const p = await hearthFact(page, 'prompt');
        return (
          p === 'bench' || p === 'bench-start' || p === 'haul' || p === 'store' || p === 'craft'
        );
      };
      // Whatever stands in the way at the bench (a keeper at work there takes the prompt), the
      // hearthstone asks for gear too: not reaching the bench is no reason to stop.
      const reached = await walk(page, 'goal', there, 25, false);
      const at = reached ? await hearthFact(page, 'prompt') : '';
      if (at === 'haul') {
        await tap(page, 'e');
        await settles(page, async () => (await hearthFact(page, 'prompt')) !== 'haul', 2000);
        // A keeper may carry the goods off between the look and the press: the spot is then a
        // bench, and a tap at a bench shows the gear page. Close it and read the chip again.
        if ((await panel(page, 'hw-gear-panel').count()) > 0) await closePanel(page);
        continue;
      }
      if (at === 'bench-start') {
        // The bench has a piece it can start: a one-second hold starts it (D-049.5), and the
        // chip on the hearth names the piece being made. Anything owed is taken first: a
        // press let go at once (for a moment) would be a tap, and a tap opens the gear page.
        await settleWon(page);
        if ((await hearthFact(page, 'prompt')) !== 'bench-start') continue;
        const started = await holdWhile(
          page,
          'e',
          async () => (await hearthFact(page, 'prompt')) === 'bench-start',
          6000,
        );
        if (!started) {
          out.gaveUp = 'makeGear: held Use at the bench and nothing started';
          break;
        }
        const chip = screen(page, 'hearth').locator('.hw-gearchip');
        out.gear.push((await chip.getAttribute('data-gear-making')) ?? '?');
        same = 0;
        continue;
      }
      if (at === 'bench') {
        await tap(page, 'e');
        await expect(panel(page, 'hw-gear-panel')).toBeVisible();
      } else {
        await openHearthstone(page);
        await action(page, 'open-gear').click();
        await expect(panel(page, 'hw-gear-panel')).toBeVisible();
      }
      const go = page.locator('.tc-panel [data-action^="gear-"]:not([disabled])').first();
      if ((await go.count()) === 0) {
        await closePanel(page);
        out.gaveUp = `makeGear: the gear page offers nothing (asked at "${at || 'hearthstone'}")`;
        break;
      }
      out.gear.push(((await go.getAttribute('data-action')) ?? '').replace('gear-', ''));
      await go.click();
      await page.waitForTimeout(200);
      await closePanel(page);
      same = 0;
    } else if (step === 'haul') {
      // Goods wait at a worksite: one press carries them to the store.
      if (!(await walk(page, 'goal', promptIs(page, 'haul'), 25, false))) {
        // A keeper carried them first, or gear began there: read the chip again.
        continue;
      }
      await tap(page, 'e');
      await settles(page, async () => (await hearthFact(page, 'prompt')) !== 'haul', 2000);
      same = 0;
    } else if (step === 'gatherFor' || step === 'gatherForGear' || step === 'pickForPack') {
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
      if ((await page.locator('.tc-panel.hw-hearthstone-panel').count()) === 0) {
        await openHearthstone(page);
      }
      out.carried.push(...(await carryBlessings(page)));
      await closePanel(page);
    } else if (step === 'fillPack') {
      if (!(await walk(page, 'goal', promptIs(page, 'store'), 25, false))) {
        out.gaveUp = 'fillPack';
        break;
      }
      await tap(page, 'e');
      await page.waitForTimeout(300);
      // One press tops the pack up when it has room and the store has food; otherwise it opens.
      if ((await panel(page, 'hw-store-panel').count()) === 0) {
        out.packed = true;
      } else {
        const fill = action(page, 'pack-fill');
        if (await fill.isEnabled()) {
          await fill.click();
          out.packed = true;
        }
        await closePanel(page);
      }
    } else if (step === 'openLedger') {
      // The keepers are a page of the book (menus-r8): Esc, then its tab.
      await tap(page, 'Escape');
      const book = panel(page, 'hw-menu-panel');
      await expect(book).toBeVisible();
      await book.locator('[role="tab"][data-tab="keepers"]').click();
      await expect(book.locator('[data-page="keepers"]')).toBeVisible();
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
 * What the homecoming page and the ledger ask for and the chip does not: set down one work
 * building the store can pay for (Plans, B). Returns the building set down, or null.
 */
export async function setDownWork(page: Page, from = 3): Promise<string | null> {
  await page.waitForTimeout(400);
  await tap(page, 'b');
  await expect(panel(page, 'hw-plans-panel')).toBeVisible();
  const kind = await chooseWorkPlan(page);
  if (!kind) return null;
  return (await setDownHere(page, from)) ? kind : null;
}

/** In Plans: take every upgrade the store can pay for. Returns how many. */
export async function upgradeBuildings(page: Page): Promise<number> {
  await page.waitForTimeout(400);
  await tap(page, 'b');
  await expect(panel(page, 'hw-plans-panel')).toBeVisible();
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const up = page.locator('.tc-panel [data-action^="upgrade-"]:not([disabled])').first();
    if ((await up.count()) === 0) break;
    await up.click();
    n += 1;
    await page.waitForTimeout(200);
  }
  await closePanel(page);
  return n;
}

/**
 * At the open hearthstone: ask for every piece of gear the store can pay for (staff, cloak,
 * pack). Returns what was asked for. Leaves the hearthstone panel closed.
 */
export async function askForGear(page: Page): Promise<string[]> {
  const asked: string[] = [];
  const open = action(page, 'open-gear');
  if ((await open.count()) === 0 || !(await open.isEnabled())) {
    await closePanel(page);
    return asked;
  }
  await open.click();
  await expect(panel(page, 'hw-gear-panel')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    const go = page.locator('.tc-panel [data-action^="gear-"]:not([disabled])').first();
    if ((await go.count()) === 0) break;
    asked.push(((await go.getAttribute('data-action')) ?? '').replace('gear-', ''));
    await go.click();
    await page.waitForTimeout(200);
  }
  await closePanel(page);
  return asked;
}

/** Walk to the store shelf and fill the pack from it. True if the pack took something. */
export async function fillPackAtStore(page: Page): Promise<boolean> {
  await page.waitForTimeout(400);
  if (!(await walk(page, STORE, promptIs(page, 'store'), 25, false))) return false;
  await tap(page, 'e');
  await page.waitForTimeout(300);
  // One press tops the pack up when it has room and the store has food; otherwise it opens.
  if ((await panel(page, 'hw-store-panel').count()) === 0) return true;
  const fill = action(page, 'pack-fill');
  const can = (await fill.count()) > 0 && (await fill.isEnabled());
  if (can) await fill.click();
  await closePanel(page);
  return can;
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
      }))
      .catch(() => null);
  const t0 = Date.now();
  let held = '';
  const hold = async (key: string) => {
    if (key === held) return;
    if (held !== '') await page.keyboard.up(held);
    if (key !== '') await page.keyboard.down(key);
    held = key;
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
        await hold('KeyA');
      } else if (looking && !now.near && now.prompt !== 'befriend.prompt.drawn') {
        await hold('KeyD');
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
