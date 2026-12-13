/**
 * The real Stormwatch client (D-058): the engine's hub client (HTTP, Discord sign-in, session)
 * and its durable events outbox, adapted to the game's seam (./client.ts). ./index.ts builds it
 * only when a hub is set; with no hub nothing in this file runs.
 *
 * The outbox keeps every event in the host's storage until the hub has answered for it, so a
 * milestone reached offline, or while the hub is down, is sent on a later visit.
 *
 * `completeSignIn` on the engine client runs at construction (early in boot), so the session
 * token is out of the address bar before anything else reads it.
 */
import { createEvents, type Events } from '@thunderclap-engine/engine/events';
import type { Host } from '@thunderclap-engine/engine/host';
import type { StorageLike } from '@thunderclap-engine/engine/save';
import {
  createStormwatch,
  type FetchLike,
  type Grant,
  type BrowserSignIn as PackageBrowserSignIn,
  type SignInResult as PackageSignInResult,
  type StormwatchPage,
} from '@thunderclap-engine/engine/stormwatch';
import type { BrowserSignIn, SignInResult, StormwatchClient, StormwatchSession } from './client';
import { STORMWATCH_GAME_ID } from './config';
import type { Milestones } from './milestones';

/** The last Discord name the hub gave, so "Linked as X" shows at once on later visits. */
export const NAME_KEY = 'thunderclap:hearthwild:sw-name';

export interface RealClientOptions {
  readonly hubUrl: string;
  /** Tests and local play only: lets `hubUrl` be `http://` to this machine. */
  readonly allowLoopbackHttp?: boolean;
  readonly host: Pick<Host, 'storage'> &
    Partial<Pick<Host, 'kind' | 'openExternal' | 'closeExternal' | 'lifecycle'>>;
  /** Tests pass these; the game takes the defaults (page fetch, host storage, window). */
  readonly fetch?: FetchLike;
  readonly storage?: StorageLike | null;
  readonly page?: StormwatchPage;
  readonly clock?: () => number;
  readonly win?: Pick<Window, 'addEventListener' | 'removeEventListener'> | null;
  readonly liveDelayMs?: number;
  readonly backoffBaseMs?: number;
}

export interface RealClient extends StormwatchClient {
  /** The outbox (tests read `pending` and call `flush`). */
  readonly events: Events<Milestones>;
  /** The storage the client keeps its keys in (the tracker shares it). */
  readonly storage: StorageLike | null;
}

export function createRealClient(opts: RealClientOptions): RealClient {
  const storage = opts.storage !== undefined ? opts.storage : opts.host.storage.open();
  const loopback = opts.allowLoopbackHttp === true;
  const sw = createStormwatch({
    hubUrl: opts.hubUrl,
    gameId: STORMWATCH_GAME_ID,
    storage,
    host: opts.host,
    ...(loopback ? { allowLoopbackHttp: true } : {}),
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
    ...(opts.page ? { page: opts.page } : {}),
    ...(opts.clock ? { clock: opts.clock } : {}),
  });
  // Early: take `#sw_session` / `#sw_error` out of the address bar.
  const returned = sw.completeSignIn();

  const listeners = new Set<(titles: readonly string[]) => void>();
  const read = (key: string): string | null => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: string | null) => {
    try {
      if (value === null) storage?.removeItem(key);
      else storage?.setItem(key, value);
    } catch {
      // Storage blocked: the name shows as "Discord". Harmless.
    }
  };

  let name: string | null = read(NAME_KEY);
  /** The name, quietly: an unreachable hub is never the player's problem. */
  const refreshName = async (): Promise<void> => {
    try {
      const me = await sw.me();
      if (me) {
        name = me.account.name;
        write(NAME_KEY, name);
      }
    } catch {
      // Keep the name we had.
    }
  };

  const events = createEvents<Milestones, Grant>({
    gameId: STORMWATCH_GAME_ID,
    identity: sw.identity,
    transport: sw.transport,
    storage,
    ...(opts.win !== undefined ? { win: opts.win } : {}),
    ...(opts.clock ? { clock: opts.clock } : {}),
    ...(opts.liveDelayMs !== undefined ? { liveDelayMs: opts.liveDelayMs } : {}),
    ...(opts.backoffBaseMs !== undefined ? { backoffBaseMs: opts.backoffBaseMs } : {}),
    onGrants: (grants) => {
      if (grants.length === 0) return;
      const titles = grants.map((g) => g.title).filter((t) => typeof t === 'string' && t !== '');
      for (const fn of [...listeners]) {
        try {
          fn(titles);
        } catch {
          // A listener's bug must not stop the others or the sender.
        }
      }
    },
    // A failed send is retried by the outbox and never shown to the player.
    onError: () => {},
  });

  const settle = async (r: PackageSignInResult): Promise<SignInResult> => {
    if (r.status === 'error') return { status: 'error', code: r.error };
    if (r.status !== 'signed-in') return { status: 'none' };
    await refreshName();
    return { status: 'linked', session: { name } };
  };

  const wrap = (b: PackageBrowserSignIn): BrowserSignIn => {
    let outcome: Promise<SignInResult> | null = null;
    return {
      open: () => (b.open('pointer') === 'opened' ? 'opened' : 'blocked'),
      wait() {
        outcome ??= b.wait().then(settle);
        return outcome;
      },
      cancel: () => b.cancel(),
    };
  };

  let completing: Promise<SignInResult> | null = null;
  const complete = async (): Promise<SignInResult> => {
    if (returned.status !== 'none') return settle(returned);
    if (!sw.getSession()) return { status: 'none' };
    // Linked on an earlier visit: refresh the name, and notice a link the hub has ended
    // (`me()` forgets the session on a 401: unlinked elsewhere, or expired).
    await refreshName();
    if (sw.getSession()) return { status: 'none' };
    name = null;
    write(NAME_KEY, null);
    return { status: 'ended' };
  };

  return {
    enabled: true,
    events,
    storage,
    playerId: sw.identity.playerId,
    emit(type, payload) {
      try {
        events.emit(type, payload as never);
      } catch {
        // A fact that can't be queued is lost quietly; the game goes on.
      }
    },
    signInMethod: () => sw.signInMethod(),
    signIn: () => sw.startDiscordSignIn(),
    beginBrowserSignIn: async () => wrap(await sw.beginBrowserSignIn()),
    resumeBrowserSignIn() {
      const b = sw.resumeBrowserSignIn();
      return b ? wrap(b) : null;
    },
    completeSignIn() {
      completing ??= complete();
      return completing;
    },
    session(): StormwatchSession | null {
      return sw.getSession() ? { name } : null;
    },
    onGrants(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async unlink() {
      try {
        await sw.unlink();
      } catch (e) {
        // A 401 means the hub already let this device go; the engine forgot the session.
        if (sw.getSession()) throw e;
      }
      name = null;
      write(NAME_KEY, null);
    },
  };
}
