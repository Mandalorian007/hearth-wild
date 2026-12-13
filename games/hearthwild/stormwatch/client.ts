/**
 * The seam between the game and Stormwatch (D-058). The game talks to this interface only;
 * ./index.ts picks what stands behind it: the no-op client while `STORMWATCH_HUB_URL` is null,
 * the real one (./real.ts, on the engine's Stormwatch entry) when a hub is set.
 *
 * Stormwatch is never the game's problem: nothing here throws into the game, and a hub that is
 * down or slow costs the player nothing but a late milestone.
 */
import type { Milestones, MilestoneType } from './milestones';

export type SignInMethod = 'redirect' | 'browser';

export interface StormwatchSession {
  /** The Discord name, when the hub has told us; null shows as "Discord". */
  readonly name: string | null;
}

export type SignInResult =
  /** Nothing happened this boot. */
  | { readonly status: 'none' }
  | { readonly status: 'linked'; readonly session: StormwatchSession }
  /** A link from an earlier visit that the hub no longer honours. */
  | { readonly status: 'ended' }
  | { readonly status: 'error'; readonly code: string };

/** A sign-in that finishes in the system browser (an installed app: no page to come back to). */
export interface BrowserSignIn {
  open(): 'opened' | 'blocked';
  wait(): Promise<SignInResult>;
  cancel(): void;
}

/** Where the milestone tracker sends its facts. */
export interface EventSink {
  emit<K extends MilestoneType>(type: K, payload: Milestones[K]): void;
}

export interface StormwatchClient extends EventSink {
  /** False when no hub is set: the game shows no Stormwatch control at all. */
  readonly enabled: boolean;
  /** The random id this device plays under, or null when off. Never a name. */
  readonly playerId: string | null;
  /** Which sign-in this page can use. */
  signInMethod(): SignInMethod;
  /** Start the redirect sign-in. Leaves the page: save first. */
  signIn(): void;
  beginBrowserSignIn(): Promise<BrowserSignIn>;
  /** A browser sign-in begun before the page was closed, or null. */
  resumeBrowserSignIn(): BrowserSignIn | null;
  /** What the way back from Discord brought (once per boot; later calls return the same). */
  completeSignIn(): Promise<SignInResult>;
  session(): StormwatchSession | null;
  /** Titles of what the hub granted for events just sent. */
  onGrants(cb: (titles: readonly string[]) => void): () => void;
  /** Rejects when the hub could not be told; the link is still in place then. */
  unlink(): Promise<void>;
}
