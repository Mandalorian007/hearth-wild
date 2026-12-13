/**
 * The e2e kit: the few helpers every spec should be built from. See docs/testing.md,
 * "Writing a test that will not rot".
 *
 *   until(page, what, ok)          wait for a fact, on the game's clock
 *   press(page, key, effect)       one press, and the effect it must have
 *   holdUntil(page, key, what, ok) hold a key until a fact, then let go
 *   walkTo(page, to, done)         walk by keys to a place the game points at
 *   answerPage / answerPages       get past whatever page or moment is up, as a player would
 *   facts(page) / sayFacts(f)      what the screen says, for a decision or a failure message
 *   gameSeconds(page, s)           s seconds of play (not of the wall)
 *   fastForward(page, s)           dev server: run the sim s seconds ahead, now
 *   frames(page, n)                n drawn frames
 *   Fingers.on(page)               real touches, several at once (hasTouch contexts)
 */
export * from './clock';
export * from './facts';
export * from './fingers';
export * from './pages';
export * from './wait';
export * from './walk';
