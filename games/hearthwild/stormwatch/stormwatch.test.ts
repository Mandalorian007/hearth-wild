import { loadPlayerIdentity } from '@thunderclap-engine/engine/events';
import { MemoryStorage, type StorageLike } from '@thunderclap-engine/engine/save';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameCtx } from '../game/ctx';
import { freeRegion, markBeat, newProgress, type ProgressState } from '../rules/progress';
import { STORMWATCH_GAME_ID, STORMWATCH_HUB_URL } from './config';
import { devHub, pickClient } from './index';
import { noopClient } from './noop';
import { createRealClient, NAME_KEY, type RealClientOptions } from './real';
import { createTracker, TOLD_KEY } from './tracker';

const HUB = 'https://hub.test';
const NOW = 1_800_000_000_000;

interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}
type Route = (call: Call) => Response;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** A hub stand-in: records every call; a route that throws is a hub that cannot be reached. */
function fakeHub(route: Route) {
  const calls: Call[] = [];
  const hub = {
    calls,
    route,
    fetch: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input));
      const call: Call = {
        method: init?.method ?? 'GET',
        path: url.pathname,
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      };
      calls.push(call);
      return hub.route(call);
    },
  };
  return hub;
}

type Sent = { event_id: string; type: string; player_id: string; game_id: string; payload: object };
const eventsOf = (call: Call) => (call.body as { events: Sent[] }).events;
const accept: Route = (call) =>
  call.path === '/v1/events'
    ? json(200, {
        results: eventsOf(call).map((e) => ({ event_id: e.event_id, status: 'accepted' })),
        grants: [],
      })
    : json(404, { error: 'not_found' });
const down: Route = () => {
  throw new TypeError('Failed to reach the hub');
};

/** A session token as a hub mints it: base64url(json claims) + "." + signature. */
function token(pid: string): string {
  const claims = JSON.stringify({
    acc: 'acc-1',
    pid,
    gid: STORMWATCH_GAME_ID,
    exp: NOW / 1000 + 3600,
  });
  return `${btoa(claims).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.sig`;
}

function page(href: string) {
  const at = new URL(href);
  const p = {
    location: { href, hash: at.hash, assign: vi.fn() },
    history: {
      state: null,
      replaceState: (_s: unknown, _t: string, url: string) => {
        p.location.href = url;
        p.location.hash = new URL(url).hash;
      },
    },
  };
  return p;
}

const clients: { events: { dispose(): void } }[] = [];
function real(
  storage: StorageLike,
  hub: ReturnType<typeof fakeHub>,
  over: Partial<RealClientOptions> = {},
) {
  const client = createRealClient({
    hubUrl: HUB,
    host: { storage: { open: () => storage } } as RealClientOptions['host'],
    storage,
    fetch: hub.fetch,
    page: page('https://game.test/') as unknown as NonNullable<RealClientOptions['page']>,
    clock: () => NOW,
    win: null,
    liveDelayMs: 0,
    ...over,
  });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const c of clients.splice(0)) c.events.dispose();
  vi.unstubAllGlobals();
});

describe('stormwatch switched off (null hub URL, the kill switch)', () => {
  it('is committed switched on, to the Stormwatch hub (D-068)', () => {
    // Turning Stormwatch on or off is a deliberate step with its own order: docs/stormwatch.md.
    // Whoever changes the URL changes this line in the same commit, on purpose.
    expect(STORMWATCH_HUB_URL).toBe('https://opulent-cat-636.convex.site');
  });

  it('builds nothing: no storage opened, no request, no control', async () => {
    const open = vi.fn(() => new MemoryStorage());
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const client = pickClient(null, { storage: { open } } as never);
    expect(client).toBe(noopClient);
    expect(client.enabled).toBe(false);
    expect(client.playerId).toBeNull();
    client.emit('hearthwild.story_begun', {});
    client.signIn();
    expect(client.session()).toBeNull();
    expect(client.resumeBrowserSignIn()).toBeNull();
    expect(await client.completeSignIn()).toEqual({ status: 'none' });
    await client.unlink();
    expect(open).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('installs nothing into the game: null, with the ctx untouched', async () => {
    // The kill switch: the same module with the URL set back to null.
    vi.resetModules();
    vi.doMock('./config', () => ({ STORMWATCH_HUB_URL: null, STORMWATCH_GAME_ID: 'hearthwild' }));
    const { installStormwatch: installOff } = await import('./index');
    vi.doUnmock('./config');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    // Any read of the ctx (its host, save, ui, flow) would throw: off means it is never asked.
    const ctx = new Proxy(
      {},
      {
        get: (_t, key) => {
          throw new Error(`ctx.${String(key)} was read while Stormwatch is off`);
        },
      },
    ) as GameCtx;
    expect(installOff(ctx)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('takes a dev hub override only for this machine', () => {
    expect(devHub('?sw_hub=http://127.0.0.1:4010')).toBe('http://127.0.0.1:4010');
    expect(devHub('?sw_hub=http://localhost:4010/')).toBe('http://localhost:4010/');
    expect(devHub('?sw_hub=https://hub.test')).toBeNull();
    expect(devHub('?sw_hub=http://127.0.0.1.evil.test')).toBeNull();
    expect(devHub('?sw_hub=http://127.0.0.1:1/x?y')).toBeNull();
    expect(devHub('')).toBeNull();
  });

  it('falls back to off when the hub URL is not https', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = new MemoryStorage();
    expect(pickClient('http://hub.test', { storage: { open: () => storage } } as never)).toBe(
      noopClient,
    );
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('stormwatch with a hub (tests only)', () => {
  it('sends events under the device id and key, and nothing personal', async () => {
    const storage = new MemoryStorage();
    const hub = fakeHub(accept);
    const client = real(storage, hub);
    const id = loadPlayerIdentity({ storage });
    expect(client.playerId).toBe(id.playerId);
    client.emit('hearthwild.keeper_home', { keeper: 'twigjack', keepers: 1 });
    await client.events.flush();
    expect(hub.calls).toHaveLength(1);
    const [call] = hub.calls as [Call];
    expect(call.method).toBe('POST');
    expect(call.path).toBe('/v1/events');
    expect(call.headers['x-player-key']).toBe(id.playerKey);
    const [event] = eventsOf(call) as [Sent];
    expect(event).toMatchObject({
      game_id: 'hearthwild',
      player_id: id.playerId,
      type: 'hearthwild.keeper_home',
      payload: { keeper: 'twigjack', keepers: 1 },
    });
    expect(client.events.pending).toBe(0);
  });

  it('keeps events through a hub that is down and a reload, then sends them', async () => {
    const storage = new MemoryStorage();
    const hub = fakeHub(down);
    const first = real(storage, hub);
    first.emit('hearthwild.story_begun', {});
    first.emit('hearthwild.gear_made', { gear: 'staff', level: 1 });
    await first.events.flush();
    expect(first.events.pending).toBe(2);
    first.events.dispose();

    // A new page on the same storage: the outbox is still there, and the hub is back.
    hub.route = accept;
    const second = real(storage, hub);
    expect(second.events.pending).toBe(2);
    await second.events.flush();
    expect(second.events.pending).toBe(0);
    const delivered = eventsOf(hub.calls.at(-1) as Call).map((e) => e.type);
    expect(delivered).toEqual(['hearthwild.story_begun', 'hearthwild.gear_made']);
  });

  it('links on the way back from Discord, shows the name, and unlinks', async () => {
    const storage = new MemoryStorage();
    const pid = loadPlayerIdentity({ storage }).playerId;
    const hub = fakeHub((call) => {
      if (call.path === '/v1/me') {
        return json(200, {
          account: { id: 'acc-1', name: 'Wren', avatar: null },
          member: true,
          wardrobe: [],
        });
      }
      if (call.path === '/v1/unlink') return json(200, {});
      return accept(call);
    });
    const back = page(`https://game.test/#sw_session=${token(pid)}`);
    const client = real(storage, hub, { page: back as never });
    // The token is out of the address bar before anything else runs.
    expect(back.location.href).toBe('https://game.test/');
    expect(await client.completeSignIn()).toEqual({ status: 'linked', session: { name: 'Wren' } });
    expect(client.session()).toEqual({ name: 'Wren' });
    expect(storage.getItem(NAME_KEY)).toBe('Wren');
    expect(hub.calls.find((c) => c.path === '/v1/me')?.headers.authorization).toMatch(/^Bearer /);

    await client.unlink();
    expect(client.session()).toBeNull();
    expect(storage.getItem(NAME_KEY)).toBeNull();
    expect(hub.calls.some((c) => c.path === '/v1/unlink' && c.method === 'POST')).toBe(true);
  });

  it('refuses a session made for another player, and reports a sign-in error', async () => {
    const hub = fakeHub(accept);
    const other = real(new MemoryStorage(), hub, {
      page: page(`https://game.test/#sw_session=${token('someone-else')}`) as never,
    });
    expect(await other.completeSignIn()).toEqual({ status: 'error', code: 'wrong_player' });
    expect(other.session()).toBeNull();
    const denied = real(new MemoryStorage(), hub, {
      page: page('https://game.test/#sw_error=access_denied') as never,
    });
    expect(await denied.completeSignIn()).toEqual({ status: 'error', code: 'access_denied' });
    expect(hub.calls).toEqual([]);
  });

  it('keeps the link when the hub cannot be told to unlink', async () => {
    const storage = new MemoryStorage();
    const pid = loadPlayerIdentity({ storage }).playerId;
    const hub = fakeHub(down);
    const client = real(storage, hub, {
      page: page(`https://game.test/#sw_session=${token(pid)}`) as never,
    });
    await client.completeSignIn();
    await expect(client.unlink()).rejects.toBeTruthy();
    expect(client.session()).not.toBeNull();
  });
});

describe('stormwatch tracker', () => {
  function fakeSave(progress: ProgressState) {
    const subs = new Set<() => void>();
    const data = { progress, hearth: null };
    return {
      get: () => data,
      subscribe: (fn: () => void) => {
        subs.add(fn);
        return () => subs.delete(fn);
      },
      set(next: ProgressState) {
        data.progress = next;
        for (const fn of subs) fn();
      },
    };
  }

  it('tells new milestones as the save changes, once across reloads', () => {
    const storage = new MemoryStorage();
    const sent: string[] = [];
    const sink = { emit: (type: string) => void sent.push(type) };
    const save = fakeSave(newProgress());
    createTracker({ sink, save, storage });
    expect(sent).toEqual([]);
    // Nothing to tell: nothing written.
    expect(storage.getItem(TOLD_KEY)).toBeNull();

    save.set(markBeat(newProgress(), 'prologue'));
    save.set(freeRegion(save.get().progress, 'highDraught'));
    save.set(save.get().progress);
    expect(sent).toEqual([
      'hearthwild.story_begun',
      'hearthwild.warden_freed',
      'hearthwild.keeper_home',
    ]);

    // A reload: a new tracker on the same storage has nothing new to say.
    const again: string[] = [];
    createTracker({ sink: { emit: (type: string) => void again.push(type) }, save, storage });
    expect(again).toEqual([]);
  });
});
