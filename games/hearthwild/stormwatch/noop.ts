/** Stormwatch switched off: every call does nothing, touches no storage, sends nothing. */
import type { StormwatchClient } from './client';

const NONE = { status: 'none' } as const;

export const noopClient: StormwatchClient = {
  enabled: false,
  playerId: null,
  emit() {},
  signInMethod: () => 'redirect',
  signIn() {},
  beginBrowserSignIn: () => Promise.reject(new Error('stormwatch: off')),
  resumeBrowserSignIn: () => null,
  completeSignIn: () => Promise.resolve(NONE),
  session: () => null,
  onGrants: () => () => {},
  unlink: () => Promise.resolve(),
};
