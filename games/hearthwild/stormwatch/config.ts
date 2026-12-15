/**
 * Stormwatch (D-058): the one switch.
 *
 * `STORMWATCH_HUB_URL` is the hub this game reports to, or null. Null is the committed default
 * and means Stormwatch is off: no control on any page, no request of any kind, nothing stored.
 * Turning it on is a deliberate step with its own order (docs/stormwatch.md); turning it off
 * again is setting this back to null and publishing the build. On since D-068: the hub holds the
 * game at stage "staging", so it takes events while players see no Hearthwild on Stormwatch.
 *
 * The value must be an `https://` address. It is public (it ships in the bundle), never a secret.
 */
export const STORMWATCH_HUB_URL: string | null = 'https://opulent-cat-636.convex.site';

/** This game's key on the hub. Permanent once the hub has seen an event under it. */
export const STORMWATCH_GAME_ID = 'hearthwild';
