/**
 * The kit under test: the helpers every spec leans on, proven on toy pages that only record
 * what reached them. If one of these fails, distrust every spec built on that helper first.
 * No game and no server here.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  answerPage,
  Fingers,
  facts,
  gameClock,
  gameSeconds,
  installClock,
  press,
  until,
  walkTo,
} from './kit';

const URL = 'http://kit.test/';

/** Serve `body` as a page of its own (a real navigation, so init scripts run). */
async function toy(page: Page, body: string): Promise<void> {
  await installClock(page.context());
  await page.route(URL, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">${body}`,
    }),
  );
  await page.goto(URL);
}

test.describe('kit: fingers', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  /** The x of every finger the page believes is on the glass, in order. */
  const onGlass = (page: Page): Promise<number[]> =>
    page.evaluate(() => (window as unknown as { glass: () => number[] }).glass());

  const GLASS = `<div id="pad" style="width:100vw;height:100vh;touch-action:none"></div><script>
    const down = new Map(); window.log = [];
    const note = (e) => { window.log.push(e.type + ':' + [...e.changedTouches].map((t) => Math.round(t.clientX)).join(','));
      down.clear(); for (const t of e.touches) down.set(t.identifier, Math.round(t.clientX)); e.preventDefault(); };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
      document.addEventListener(type, note, { passive: false });
    window.glass = () => [...down.values()].sort((a, b) => a - b);
  </script>`;

  test('lifting one finger leaves the others on the glass', async ({ page }) => {
    await toy(page, GLASS);
    const fingers = await Fingers.on(page);
    await fingers.press(1, 100, 200);
    await fingers.press(2, 700, 200);
    await expect.poll(() => onGlass(page)).toEqual([100, 700]);
    await fingers.lift(2);
    await expect.poll(() => onGlass(page)).toEqual([100]);
    await fingers.press(2, 600, 100);
    await fingers.lift(1);
    await expect.poll(() => onGlass(page)).toEqual([600]);
    await fingers.liftAll();
    await expect.poll(() => onGlass(page)).toEqual([]);
    expect(fingers.held).toEqual([]);
  });

  test('a tap with a second finger does not lift the first, and a move moves only its own', async ({
    page,
  }) => {
    await toy(page, GLASS);
    const fingers = await Fingers.on(page);
    await fingers.press(1, 120, 300);
    await fingers.tap(2, 700, 150);
    await expect.poll(() => onGlass(page)).toEqual([120]);
    const log = await page.evaluate(() => (window as unknown as { log: string[] }).log);
    expect(log).toEqual(['touchstart:120', 'touchstart:700', 'touchend:700']);
    await fingers.move(1, 180, 300);
    await expect.poll(() => onGlass(page)).toEqual([180]);
    // A finger that is not down cannot move.
    await fingers.move(2, 10, 10);
    await expect.poll(() => onGlass(page)).toEqual([180]);
    await fingers.liftAll();
    await expect.poll(() => onGlass(page)).toEqual([]);
  });
});

test.describe('kit: waiting and pressing', () => {
  /** A toy "place": a counter of key presses and a prompt that comes up after 5 frames. */
  const PLACE = `<div class="hw-screen" data-screen="toy" data-step="start" data-presses="0" style="width:400px;height:300px">
      <div class="hw-prompt" hidden>Press E</div></div><script>
    const root = document.querySelector('.hw-screen'); let n = 0, frame = 0, held = false, saw = false;
    addEventListener('keydown', (e) => { if (e.key === 'e' && !e.repeat) held = true; });
    addEventListener('keyup', (e) => { if (e.key === 'e') held = false; });
    const tick = () => { frame++;
      if (frame === 5) { root.querySelector('.hw-prompt').hidden = false; root.dataset.prompt = 'use'; }
      // Input is read once a frame, as the game reads it: a press counts on the frame it is seen down.
      if (held && !saw) { n++; root.dataset.presses = String(n); if (root.dataset.prompt) root.dataset.step = 'used'; }
      saw = held; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  </script>`;

  test('the clock counts game time on any page, never more than the wall', async ({ page }) => {
    await toy(page, PLACE);
    const from = await gameClock(page);
    expect(from.source).toBe('mirror');
    await gameSeconds(page, 0.5);
    const to = await gameClock(page);
    // To within a frame of the sim (8 steps), which is how `gameSeconds` counts.
    expect(to.sim - from.sim).toBeGreaterThanOrEqual(0.5 - 8 / 60 - 1e-9);
    expect(to.sim - from.sim).toBeLessThanOrEqual(to.wall - from.wall + 0.05);
  });

  test('a press waits until the place can take it, lands once, and waits for its effect', async ({
    page,
  }) => {
    await toy(page, PLACE);
    const data = async () => (await facts(page)).data;
    await press(page, 'e', {
      what: 'the toy to be used',
      ready: async () => (await data()).prompt === 'use',
      ok: async () => (await data()).step === 'used',
    });
    expect((await data()).presses).toBe('1');
  });

  test('a wait that fails says what it waited for and where things stood', async ({ page }) => {
    await toy(page, PLACE);
    await until(page, 'the prompt', async () => (await facts(page)).prompt !== '');
    const err = await until(page, 'the toy to turn blue', () => false, { game: 0.5 }).catch(
      (e: Error) => e,
    );
    expect(err).toBeInstanceOf(Error);
    const text = (err as Error).message;
    expect(text).toContain('waited 0.5 s of game time for the toy to turn blue');
    expect(text).toMatch(/now: toy · step=start/);
    expect(text).toContain('prompt "Press E"');
  });

  test('a press with no effect fails with the key, the aim and the screen at the press', async ({
    page,
  }) => {
    await toy(page, PLACE);
    const err = await press(
      page,
      'q',
      { what: 'the toy to be used', ok: async () => (await facts(page)).data.step === 'used' },
      { game: 0.5 },
    ).catch((e: Error) => e);
    expect((err as Error).message).toMatch(/^pressed q for the toy to be used; waited 0.5 s/);
    expect((err as Error).message).toContain('at the press: toy');
  });
});

test.describe('kit: pages and walking', () => {
  const PAGES = `<div class="hw-screen" data-screen="toy" data-read="0" style="width:400px;height:300px"></div>
    <div class="tc-panel hw-note-panel" data-settling><h2>A note</h2>
      <button data-action="close">Close</button><button data-action="go-on">Go on</button></div><script>
    const root = document.querySelector('.hw-screen'); const panel = document.querySelector('.tc-panel');
    setTimeout(() => panel.removeAttribute('data-settling'), 400);
    panel.addEventListener('click', (e) => { const a = e.target.dataset.action; if (!a) return;
      if (panel.hasAttribute('data-settling')) { root.dataset.early = a; return; }
      root.dataset.read = a; panel.remove(); });
  </script>`;

  test('a page is answered with its one way on, after it has settled', async ({ page }) => {
    await toy(page, PAGES);
    expect((await facts(page)).page).toMatchObject({ kind: 'hw-note-panel', title: 'A note' });
    const pressed = await answerPage(page);
    expect(pressed?.action).toBe('go-on');
    const f = await facts(page);
    expect(f.page).toBeNull();
    expect(f.data.read).toBe('go-on');
    expect(f.data.early).toBeUndefined();
  });

  test('a page with two ways on is not guessed at', async ({ page }) => {
    await toy(
      page,
      `<div class="hw-screen" data-screen="toy" style="width:400px;height:300px"></div>
       <div class="tc-panel hw-fork-panel"><h2>Which way</h2>
         <button data-action="left">Left</button><button data-action="right">Right</button></div>`,
    );
    const err = await answerPage(page).catch((e: Error) => e);
    expect((err as Error).message).toContain('has no one button to press: it offers [left, right]');
    await expect(page.locator('.tc-panel')).toBeVisible();
  });

  test('a walk follows the marker round a wall and lets go of every key', async ({ page }) => {
    // A traveller at 0,0, a marker at 300,0, and a wall across the straight line between them.
    await toy(
      page,
      `<div class="hw-screen" data-screen="toy" data-hero="0,0" data-goal="300,0" data-held="" style="width:400px;height:300px"></div><script>
      const root = document.querySelector('.hw-screen'); const held = new Set(); let x = 0, y = 0;
      addEventListener('keydown', (e) => held.add(e.key)); addEventListener('keyup', (e) => held.delete(e.key));
      const blocked = (px, py) => px > 140 && px < 160 && Math.abs(py) < 60;
      // 240 px a second by the clock, as the game moves: not so many px a frame.
      let last = performance.now();
      const tick = (t) => { const d = Math.min((t - last) / 1000, 0.25) * 240; last = t;
        const nx = x + (held.has('d') ? d : 0) - (held.has('a') ? d : 0);
        const ny = y + (held.has('s') ? d : 0) - (held.has('w') ? d : 0);
        if (!blocked(nx, y)) x = nx; if (!blocked(x, ny)) y = ny;
        root.dataset.hero = Math.round(x) + ',' + Math.round(y); root.dataset.held = [...held].join('');
        if (Math.hypot(300 - x, 0 - y) < 50) root.dataset.prompt = 'marker'; else delete root.dataset.prompt;
        requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    </script>`,
    );
    await walkTo(page, 'goal', (d) => d.prompt === 'marker');
    await until(page, 'every key to be let go', async () => (await facts(page)).data.held === '');
    const inWall = await walkTo(page, [150, 0], (d) => d.hero === '150,0', {
      game: 1.5,
      must: false,
    });
    expect(inWall).toBe(false);
    // (The toy says what is held once a frame, so the fact is waited for, not read at once.)
    await until(page, 'every key to be let go', async () => (await facts(page)).data.held === '', {
      game: 2,
    });
  });
});
