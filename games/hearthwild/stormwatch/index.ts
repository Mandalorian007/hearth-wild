/**
 * Stormwatch (D-058): game events and Link Discord, through the engine's Stormwatch entry.
 * Nothing else in the game imports a Stormwatch implementation or the engine's `stormwatch` and
 * `events` entries (scripts/check-boundaries.mjs holds that line).
 *
 *   - `STORMWATCH_HUB_URL` null (the committed default): `installStormwatch` returns null. No
 *     client is built, no storage is opened, nothing is sent, no control is shown.
 *   - a hub URL: the real client (./real.ts), the milestone tracker (./tracker.ts) and the
 *     settings section (./ui.ts).
 *   - dev builds only: `?sw_hub=http://127.0.0.1:<port>` points the game at a fake hub on this
 *     machine (tests/e2e/stormwatch.spec.ts). Loopback addresses only; dropped from production
 *     builds with the rest of the dev routes (scripts/check-dist.mjs).
 */
import type { GameCtx } from '../game/ctx';
import type { StormwatchClient } from './client';
import { STORMWATCH_HUB_URL } from './config';
import { noopClient } from './noop';
import { createRealClient, type RealClientOptions } from './real';
import { createTracker } from './tracker';
import { createStormwatchUi, type StormwatchUi } from './ui';

export type { StormwatchClient } from './client';
export { STORMWATCH_GAME_ID, STORMWATCH_HUB_URL } from './config';
export type { StormwatchUi } from './ui';

const LOOPBACK = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/;

/** The hub a dev build was asked to use (`?sw_hub=`), when it is on this machine. Else null. */
export function devHub(search: string): string | null {
  const url = new URLSearchParams(search).get('sw_hub');
  return url && LOOPBACK.test(url) ? url : null;
}

/** The client for `hubUrl`: the no-op one for null, or when the real one cannot be built. */
export function pickClient(
  hubUrl: string | null,
  host: RealClientOptions['host'],
  extra: Partial<RealClientOptions> = {},
): StormwatchClient {
  if (hubUrl === null) return noopClient;
  try {
    return createRealClient({ hubUrl, host, ...extra });
  } catch (e) {
    // Storage or crypto refused, or the URL is not https: the game plays on without Stormwatch.
    console.warn('[stormwatch] off for this page:', e);
    return noopClient;
  }
}

/**
 * Build Stormwatch for this page, or return null when it is off. Null is what every caller
 * checks: `ctx.stormwatch?.section()`.
 */
export function installStormwatch(ctx: GameCtx): StormwatchUi | null {
  let hubUrl: string | null = STORMWATCH_HUB_URL;
  let extra: Partial<RealClientOptions> = {};
  if (import.meta.env.DEV && typeof location !== 'undefined') {
    const local = devHub(location.search);
    if (local) {
      hubUrl = local;
      // A fake hub answers at once: send soon and retry soon, so tests wait on state, not time.
      extra = { allowLoopbackHttp: true, liveDelayMs: 50, backoffBaseMs: 250 };
    }
  }
  if (hubUrl === null) return null;
  const client = pickClient(hubUrl, ctx.host, extra);
  if (!client.enabled) return null;
  const storage = (client as Partial<{ storage: Storage | null }>).storage ?? null;
  createTracker({ sink: client, save: ctx.save, storage });
  return createStormwatchUi(ctx, client);
}
