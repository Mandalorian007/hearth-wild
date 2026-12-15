/**
 * Stormwatch's copy (D-058). Registered into the line registry by ./ui.ts, which is only built
 * while Stormwatch is on. Plain words: what is sent, under what name, and how to stop it.
 */
export const STORMWATCH_LINES = {
  'stormwatch.title': 'Stormwatch',
  // What is sent whether or not Discord is linked. True for every player while the hub is on.
  'stormwatch.about':
    'Stormwatch is the makers’ Discord. This game tells it your story’s milestones: Wardens freed, keepers home, hearth levels, gear made, the ending. They go under a random number, never a name. Nothing else about you is sent.',
  'stormwatch.pitch': 'Link Discord to put those milestones under your Discord name.',
  'stormwatch.link': 'Link Discord',
  'stormwatch.linkedAs': 'Linked as {name}',
  'stormwatch.linkedPlain': 'Linked to Discord',
  'stormwatch.linkedNote':
    'Your milestones show under that name on Stormwatch. Unlink and they go under the random number again. Your story stays here either way.',
  'stormwatch.unlink': 'Unlink',

  'stormwatch.go.title': 'Link Discord?',
  'stormwatch.go.body':
    'You will leave for Discord to sign in, then come straight back. Your story is saved first. Stormwatch sees your Discord name and picture, not your email or messages.',
  'stormwatch.go.yes': 'Go to Discord',
  'stormwatch.go.no': 'Not now',

  'stormwatch.wait.title': 'Sign in with Discord',
  'stormwatch.wait.body':
    'Discord sign-in opens in your browser. Finish there, then come back: this links by itself.',
  'stormwatch.wait.blocked': 'Your browser did not open. Use the button to open Discord sign-in.',
  'stormwatch.wait.open': 'Open sign-in',
  'stormwatch.wait.cancel': 'Cancel',

  'stormwatch.unlink.title': 'Unlink Discord?',
  'stormwatch.unlink.body':
    'Milestones stop showing under your Discord name. Your story stays here, and you can link again.',
  'stormwatch.unlink.yes': 'Unlink',
  'stormwatch.unlink.no': 'Stay linked',

  'stormwatch.toast.linked': 'Discord linked as {name}.',
  'stormwatch.toast.linkedPlain': 'Discord linked.',
  'stormwatch.toast.unlinked': 'Discord unlinked.',
  'stormwatch.toast.ended':
    'Discord is no longer linked here. You can link again from the title or Settings.',
  'stormwatch.toast.unreachable': 'Could not reach Stormwatch just now. Nothing changed.',
  'stormwatch.toast.grant': 'Earned on Stormwatch: {title}',
  'stormwatch.toast.grants': 'Earned on Stormwatch: {title} and {n} more',

  'stormwatch.error.cancelled': 'Discord sign-in was cancelled. Nothing changed.',
  'stormwatch.error.expired': 'Discord sign-in took too long and stopped. Nothing changed.',
  'stormwatch.error.wrongPlayer':
    'That sign-in was not started on this device, so it was not used. Nothing changed.',
  'stormwatch.error.alreadyLinked':
    'This game is already linked to a different Discord account. Nothing changed.',
  'stormwatch.error.badState':
    'Sign-in finished in a different browser. Try again from Settings in one browser.',
  'stormwatch.error.other': 'Could not link Discord just now. You can try again in Settings.',
} as const;

/** The line id for a sign-in error code (`#sw_error`, or a browser sign-in's outcome). */
export function errorLine(code: string): keyof typeof STORMWATCH_LINES {
  switch (code) {
    case 'access_denied':
    case 'cancelled':
      return 'stormwatch.error.cancelled';
    case 'expired':
    case 'state_expired':
      return 'stormwatch.error.expired';
    case 'wrong_player':
      return 'stormwatch.error.wrongPlayer';
    case 'already_linked':
      return 'stormwatch.error.alreadyLinked';
    case 'bad_state':
      return 'stormwatch.error.badState';
    default:
      return 'stormwatch.error.other';
  }
}
