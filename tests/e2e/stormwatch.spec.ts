/**
 * Stormwatch (D-058, docs/stormwatch.md), both ways round.
 *
 * Switched on (the committed build since D-068): a short session on the production build makes
 * no request beyond the game's own origin and the configured hub (answered in the test, never the
 * real one), shows the Stormwatch control, and ignores the dev hub override.
 *
 * Switched on (tests only): the dev server is pointed at a fake hub that this file starts on
 * 127.0.0.1 (`?sw_hub=`, dev builds and loopback addresses only). No real hub is ever spoken to.
 * The fake hub answers the routes the engine's client uses, as docs in the hub describe them:
 * `POST /v1/events`, the form `POST /v1/link/discord/start` (303 back with `#sw_session` or
 * `#sw_error`), `GET /v1/me`, `POST /v1/unlink`.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Locator, Page } from '@playwright/test';
import { STORMWATCH_HUB_URL } from '../../games/hearthwild/stormwatch/config';
import { allowErrors, expect, test } from './fixtures';
import {
  action,
  boot,
  DEV_URL,
  PREVIEW_URL,
  panel,
  screen,
  shot,
  startStory,
  tap,
} from './helpers';

interface HubEvent {
  event_id: string;
  game_id: string;
  player_id: string;
  type: string;
  payload: Record<string, unknown>;
}

interface FakeHub {
  readonly url: string;
  /** Every request the hub heard: `METHOD path`. */
  readonly heard: string[];
  /** Events accepted, in order (an event the game sends twice is counted once, as a hub does). */
  readonly events: HubEvent[];
  /** `/v1/events` batches refused while `down`. */
  refused: number;
  /** The sign-in form as it arrived. */
  start: { origin: string; url: string; fields: Record<string, string> } | null;
  /** Answer `/v1/events` with 503. */
  down: boolean;
  /** What Discord "said": link the player, or send the game back with this error. */
  signIn: 'ok' | string;
  /** Players the hub holds a link for. */
  readonly linked: Set<string>;
  unlinks: number;
  playerKeys: Set<string>;
  close(): Promise<void>;
}

const b64url = (s: string) => Buffer.from(s).toString('base64url');

/** A session token in the hub's shape: base64url(json claims) + "." + signature. */
const mint = (pid: string) =>
  `${b64url(JSON.stringify({ acc: 'acc-test', pid, gid: 'hearthwild', exp: Math.floor(Date.now() / 1000) + 3600 }))}.test-signature`;

const pidOf = (bearer: string | undefined): string | null => {
  try {
    const token = (bearer ?? '').replace(/^Bearer /, '');
    return JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString()).pid ?? null;
  } catch {
    return null;
  }
};

const readBody = (req: IncomingMessage): Promise<string> =>
  new Promise((done) => {
    let text = '';
    req.on('data', (chunk) => {
      text += chunk;
    });
    req.on('end', () => done(text));
  });

async function startHub(): Promise<FakeHub> {
  let server: Server;
  const seen = new Set<string>();
  const hub: FakeHub = {
    url: '',
    heard: [],
    events: [],
    refused: 0,
    start: null,
    down: false,
    signIn: 'ok',
    linked: new Set(),
    unlinks: 0,
    playerKeys: new Set(),
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const path = (req.url ?? '').split('?')[0] ?? '';
    const origin = String(req.headers.origin ?? '');
    const cors = {
      'access-control-allow-origin': origin || '*',
      'access-control-allow-headers': 'content-type, x-player-key, authorization',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'cache-control': 'no-store',
    };
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { ...cors, 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    hub.heard.push(`${req.method} ${path}`);
    const body = await readBody(req);
    if (req.method === 'POST' && path === '/v1/events') {
      hub.playerKeys.add(String(req.headers['x-player-key'] ?? ''));
      if (hub.down) {
        hub.refused++;
        return json(503, { error: 'internal_error' });
      }
      const batch = (JSON.parse(body) as { events: HubEvent[] }).events;
      const results = batch.map((e) => {
        const duplicate = seen.has(e.event_id);
        if (!duplicate) {
          seen.add(e.event_id);
          hub.events.push(e);
        }
        return { event_id: e.event_id, status: duplicate ? 'duplicate' : 'accepted' };
      });
      return json(200, { results, grants: [] });
    }
    if (req.method === 'POST' && path === '/v1/link/discord/start') {
      const fields = Object.fromEntries(new URLSearchParams(body));
      hub.start = { origin, url: req.url ?? '', fields };
      const pid = fields.player_id ?? '';
      const ok = hub.signIn === 'ok';
      if (ok) hub.linked.add(pid);
      const hash = ok ? `sw_session=${mint(pid)}` : `sw_error=${hub.signIn}`;
      res.writeHead(303, { location: `${fields.return_to}#${hash}`, 'cache-control': 'no-store' });
      res.end();
      return;
    }
    const pid = pidOf(req.headers.authorization);
    if (req.method === 'GET' && path === '/v1/me') {
      if (!pid || !hub.linked.has(pid)) return json(401, { error: 'stale_session' });
      return json(200, {
        account: { id: 'acc-test', name: 'Wren', avatar: null },
        member: true,
        wardrobe: [],
        game_xp: 0,
      });
    }
    if (req.method === 'POST' && path === '/v1/unlink') {
      if (!pid || !hub.linked.has(pid)) return json(401, { error: 'stale_session' });
      hub.linked.delete(pid);
      hub.unlinks++;
      return json(200, {});
    }
    return json(404, { error: 'not_found' });
  };
  server = createServer((req, res) => {
    handle(req, res).catch(() => {
      res.writeHead(500);
      res.end();
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  (hub as { url: string }).url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return hub;
}

let hub: FakeHub;
test.beforeEach(async () => {
  hub = await startHub();
});
test.afterEach(async () => {
  await hub.close();
});

/** The dev server, pointed at the fake hub. */
const withHub = () => `${DEV_URL}?sw_hub=${encodeURIComponent(hub.url)}`;
const types = () => hub.events.map((e) => e.type);
const settingsPanel = (page: Page): Locator => panel(page, 'hw-settings-panel');
const section = (page: Page): Locator => settingsPanel(page).locator('[data-stormwatch]');
const ready = (page: Page) => expect(page.locator('#app[data-ready="true"]')).toBeVisible();
const stored = (page: Page): Promise<string[]> => page.evaluate(() => Object.keys(localStorage));
const STORMWATCH_KEY = /player|seq|events|stormwatch|sw-/;

type DevSave = {
  __hw: { save: { update(fn: (d: { progress: Record<string, never> }) => void): void } };
};

/** Dev server only: write a freed first region into the save, as the flow does on the way home. */
const freeFirstRegion = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as DevSave).__hw.save.update((d) => {
      const p = d.progress as unknown as {
        stages: Record<string, number>;
        freed: string[];
        befriended: string[];
      };
      p.stages.highDraught = 3;
      p.freed.push('highDraught');
      p.befriended.push('twigjack');
    });
  });

test.describe('stormwatch switched on (the build players get, D-068)', () => {
  test('a short session: the only address off the game origin is the hub, never an override', async ({
    page,
  }) => {
    const own = new URL(PREVIEW_URL).origin;
    const real = new URL(STORMWATCH_HUB_URL ?? 'https://unset.invalid').origin;
    const off: string[] = [];
    const told: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/^(?:data|blob|about):/.test(url)) return;
      const origin = new URL(url).origin;
      if (origin !== own && origin !== real) off.push(`${req.method()} ${url}`);
    });
    // The real hub is never spoken to from a test: its routes are answered here, as a hub would.
    await page.route(`${real}/**`, async (route) => {
      const req = route.request();
      const cors = { 'access-control-allow-origin': own, 'access-control-allow-headers': '*' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (req.method() === 'POST' && new URL(req.url()).pathname === '/v1/events') {
        const batch = (req.postDataJSON() as { events: HubEvent[] }).events;
        for (const e of batch) told.push(e.type);
        const results = batch.map((e) => ({ event_id: e.event_id, status: 'accepted' }));
        return route.fulfill({ status: 200, headers: cors, json: { results, grants: [] } });
      }
      return route.fulfill({ status: 404, headers: cors, json: { error: 'not_found' } });
    });
    // Asked for the dev override, the production build still reports only to its own hub.
    await boot(page, `${PREVIEW_URL}?sw_hub=${encodeURIComponent(hub.url)}`);
    // D-069: Link Discord is on the title, not only in Settings.
    await expect(action(page, 'stormwatch-title-link')).toBeVisible();
    await shot(page, 'stormwatch-r8/on-title');
    await action(page, 'settings').click();
    await expect(settingsPanel(page)).toBeVisible();
    await expect(page.locator('[data-stormwatch]').first()).toBeVisible();
    await shot(page, 'stormwatch-r8/on-settings');
    await settingsPanel(page).getByRole('button', { name: 'Close' }).click();

    await startStory(page);
    await expect.poll(() => told).toContain('hearthwild.story_begun');

    expect(off).toEqual([]);
    expect(hub.heard).toEqual([]);
    expect(page.url()).not.toContain('#');
  });
});

test.describe('stormwatch against a fake hub on this machine (dev server)', () => {
  test('milestones reach the hub once, under a random id, with nothing personal', async ({
    page,
  }) => {
    await boot(page, withHub());
    expect(hub.events).toEqual([]);
    await startStory(page);
    await expect.poll(types).toEqual(['hearthwild.story_begun']);

    await freeFirstRegion(page);
    await expect
      .poll(types)
      .toEqual(['hearthwild.story_begun', 'hearthwild.warden_freed', 'hearthwild.keeper_home']);

    const playerId = await page.evaluate(
      () => (JSON.parse(localStorage.getItem('thunderclap:player') ?? '{}') as { id?: string }).id,
    );
    expect(playerId).toMatch(/^[0-9a-f-]{16,}$/i);
    for (const e of hub.events) {
      expect(e.game_id).toBe('hearthwild');
      expect(e.player_id).toBe(playerId);
    }
    expect(hub.events[1]?.payload).toMatchObject({ region: 'highDraught', wardens: 1 });
    expect(hub.events[2]?.payload).toEqual({ keeper: 'twigjack', keepers: 1 });
    expect([...hub.playerKeys].every((k) => k.length >= 16)).toBe(true);

    // A reload tells nothing twice.
    await page.reload();
    await ready(page);
    await action(page, 'continue').click();
    await expect(screen(page, 'hearth')).toBeVisible();
    await page.evaluate(() => new Promise((r) => setTimeout(r, 400)));
    expect(types()).toHaveLength(3);
  });

  test('the outbox keeps events through a hub that is down, a reload, and a retry', async ({
    page,
  }) => {
    allowErrors(page, '503');
    hub.down = true;
    await boot(page, withHub());
    await startStory(page);
    await expect.poll(() => hub.refused).toBeGreaterThan(0);
    expect(hub.events).toEqual([]);

    // Close the page with the event unsent; open it again with the hub still down.
    await page.reload();
    await ready(page);
    const before = hub.refused;
    await expect.poll(() => hub.refused).toBeGreaterThan(before);
    await freeFirstRegion(page);
    expect(hub.events).toEqual([]);

    // The hub comes back: the outbox retries by itself, and each event arrives once, in order.
    hub.down = false;
    await expect
      .poll(types, { timeout: 20_000 })
      .toEqual(['hearthwild.story_begun', 'hearthwild.warden_freed', 'hearthwild.keeper_home']);
    expect(new Set(hub.events.map((e) => e.event_id)).size).toBe(3);
  });

  /** What has the focus, by its `data-action`. */
  const focused = (page: Page): Promise<string> =>
    page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.action ?? '');

  test('link Discord by keys: ask, leave, come back linked, stay linked, unlink', async ({
    page,
  }) => {
    // Two walks down the settings page, key by key, and two page loads: long, not slow.
    test.setTimeout(60_000);
    await boot(page, withHub());
    await action(page, 'settings').click();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'unlinked');
    // Plain words about what is sent, before any button.
    await expect(section(page)).toContainText('milestones');
    await expect(section(page)).toContainText('never a name');
    await shot(page, 'stormwatch-r8/settings-unlinked');

    for (let i = 0; i < 40 && (await focused(page)) !== 'stormwatch-link'; i++) {
      await tap(page, 'ArrowDown');
    }
    expect(await focused(page)).toBe('stormwatch-link');
    await tap(page, 'Enter');
    const ask = page.locator('.tc-panel[data-confirm="stormwatch-link"]');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('come straight back');
    await shot(page, 'stormwatch-r8/link-ask');
    // The safe answer has the focus; Esc is "not now" too, and nothing has been sent.
    await expect(ask.getByRole('button', { name: 'Not now' })).toBeFocused();
    await tap(page, 'Escape');
    await expect(ask).toHaveCount(0);
    expect(hub.start).toBeNull();

    await expect(action(page, 'stormwatch-link')).toBeFocused();
    await tap(page, 'Enter');
    await expect(ask).toBeVisible();
    await tap(page, 'ArrowLeft');
    await expect(ask.getByRole('button', { name: 'Go to Discord' })).toBeFocused();
    // This press leaves the page: the key comes up once the game is back.
    await page.keyboard.down('Enter');

    // To the hub and straight back: linked, the token gone from the address bar.
    await page.waitForURL((url) => !url.hash);
    await ready(page);
    await page.keyboard.up('Enter');
    await expect(page.getByText('Discord linked as Wren.')).toBeVisible();
    expect(page.url()).not.toContain('sw_session');
    expect(hub.start?.origin).toBe(new URL(DEV_URL).origin);
    expect(hub.start?.url).toBe('/v1/link/discord/start');
    expect(hub.start?.fields.game_id).toBe('hearthwild');
    expect(hub.start?.fields.return_to).toBe(withHub());
    await shot(page, 'stormwatch-r8/linked-toast');

    await action(page, 'settings').click();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'linked');
    await expect(section(page).locator('[data-stormwatch-name]')).toHaveText('Linked as Wren');
    await expect(action(page, 'stormwatch-link')).toHaveCount(0);
    await shot(page, 'stormwatch-r8/settings-linked');

    // Still linked after a reload, with no second announcement.
    await page.reload();
    await ready(page);
    await action(page, 'settings').click();
    await expect(section(page).locator('[data-stormwatch-name]')).toHaveText('Linked as Wren');
    await expect(page.getByText('Discord linked as Wren.')).toHaveCount(0);

    for (let i = 0; i < 40 && (await focused(page)) !== 'stormwatch-unlink'; i++) {
      await tap(page, 'ArrowDown');
    }
    expect(await focused(page)).toBe('stormwatch-unlink');
    await tap(page, 'Enter');
    const leave = page.locator('.tc-panel[data-confirm="stormwatch-unlink"]');
    await expect(leave.getByRole('button', { name: 'Stay linked' })).toBeFocused();
    await tap(page, 'ArrowLeft');
    await tap(page, 'Enter');
    await expect(page.getByText('Discord unlinked.')).toBeVisible();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'unlinked');
    // The focus stays on the section's control, now Link Discord again.
    await expect(action(page, 'stormwatch-link')).toBeFocused();
    expect(hub.unlinks).toBe(1);
  });

  test('link Discord on a gamepad: the d-pad and A', async ({ page }) => {
    await page.addInitScript(() => {
      const button = (on: boolean) => ({ pressed: on, touched: on, value: on ? 1 : 0 });
      const pad = {
        id: 'Stand-in pad (STANDARD GAMEPAD)',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: 0,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => button(false)),
      };
      let seen = false;
      (window as unknown as { __pad: (i: number, on: boolean) => void }).__pad = (i, on) => {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
        seen = true;
      };
      navigator.getGamepads = () =>
        seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
    });
    const frames = () =>
      page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
    const press = async (i: number) => {
      for (const on of [true, false]) {
        await page.evaluate(
          ([b, down]) =>
            (window as unknown as { __pad: (i: number, on: boolean) => void }).__pad(
              b as number,
              down as boolean,
            ),
          [i, on] as const,
        );
        await frames();
      }
    };
    const [A, DOWN, LEFT] = [0, 13, 14];
    const walkTo = async (id: string) => {
      for (let i = 0; i < 40 && (await focused(page)) !== id; i++) await press(DOWN);
      expect(await focused(page)).toBe(id);
    };

    await boot(page, withHub());
    await walkTo('settings');
    await press(A);
    await expect(settingsPanel(page)).toBeVisible();
    await walkTo('stormwatch-link');
    await press(A);
    const ask = page.locator('.tc-panel[data-confirm="stormwatch-link"]');
    await expect(ask.getByRole('button', { name: 'Not now' })).toBeFocused();
    await press(LEFT);
    await expect(ask.getByRole('button', { name: 'Go to Discord' })).toBeFocused();
    // This press leaves the page: hold A until the page has gone to the hub and come back.
    await page.evaluate(() =>
      (window as unknown as { __pad: (i: number, on: boolean) => void }).__pad(0, true),
    );

    await ready(page);
    await expect(page.getByText('Discord linked as Wren.')).toBeVisible();
    expect(hub.linked.size).toBe(1);
  });

  test('a cancelled sign-in says so and changes nothing; a link the hub ended says so once', async ({
    page,
  }) => {
    allowErrors(page, '401');
    hub.signIn = 'access_denied';
    await boot(page, withHub());
    await action(page, 'settings').click();
    await action(page, 'stormwatch-link').click();
    await page
      .locator('.tc-panel[data-confirm="stormwatch-link"]')
      .getByRole('button', { name: 'Go to Discord' })
      .click();
    await ready(page);
    await expect(page.getByText('Discord sign-in was cancelled. Nothing changed.')).toBeVisible();
    expect(page.url()).not.toContain('sw_error');
    await action(page, 'settings').click();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'unlinked');

    // Link for real, then the hub forgets the link (unlinked from somewhere else).
    hub.signIn = 'ok';
    await action(page, 'stormwatch-link').click();
    await page
      .locator('.tc-panel[data-confirm="stormwatch-link"]')
      .getByRole('button', { name: 'Go to Discord' })
      .click();
    await ready(page);
    await expect(page.getByText('Discord linked as Wren.')).toBeVisible();
    hub.linked.clear();
    await page.reload();
    await ready(page);
    await expect(page.getByText(/Discord is no longer linked here/)).toBeVisible();
    await action(page, 'settings').click();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'unlinked');
  });
});

test.describe('stormwatch by touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  /** At least 44 px tall once the panel has finished opening (it grows in as it opens). */
  const thumbSized = (control: Locator) =>
    expect.poll(async () => (await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  test('link and unlink with a thumb: every control is big enough to hit', async ({ page }) => {
    await boot(page, withHub());
    await action(page, 'settings').tap();
    const link = action(page, 'stormwatch-link');
    await link.scrollIntoViewIfNeeded();
    await thumbSized(link);
    await shot(page, 'stormwatch-r8/touch-settings-unlinked');
    await link.tap();
    const ask = page.locator('.tc-panel[data-confirm="stormwatch-link"]');
    const go = ask.getByRole('button', { name: 'Go to Discord' });
    await thumbSized(go);
    await thumbSized(ask.getByRole('button', { name: 'Not now' }));
    await shot(page, 'stormwatch-r8/touch-link-ask');
    await go.tap();

    await ready(page);
    await expect(page.getByText('Discord linked as Wren.')).toBeVisible();
    await action(page, 'settings').tap();
    const unlink = action(page, 'stormwatch-unlink');
    await unlink.scrollIntoViewIfNeeded();
    await thumbSized(unlink);
    await shot(page, 'stormwatch-r8/touch-settings-linked');
    await unlink.tap();
    await page
      .locator('.tc-panel[data-confirm="stormwatch-unlink"]')
      .getByRole('button', { name: 'Unlink' })
      .tap();
    await expect(page.getByText('Discord unlinked.')).toBeVisible();
    await expect(section(page)).toHaveAttribute('data-stormwatch', 'unlinked');
    expect(hub.unlinks).toBe(1);
  });
});
