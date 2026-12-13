# Stormwatch

Stormwatch is the makers' Discord hub: it takes game events and lets a player link their Discord
name to them. Hearthwild has the client for it, **built switched off** (D-058). This page says what
the client does, what a hub operator must do before it can be switched on, how to switch it on,
how to check it as a player, and how to switch it off again.

> **A hub deploy touches live data.** Everything under "What the hub needs" is work in the
> Stormwatch repo and a deploy to its live deployment. That is the user's to do or to approve,
> never an agent's on its own. Nothing in this repo talks to a real hub, in any test.

No hub address is written in this repo. Wherever one is needed, this page says `<hub url>`.

## The switch

`games/hearthwild/stormwatch/config.ts`:

```ts
export const STORMWATCH_HUB_URL: string | null = null;
export const STORMWATCH_GAME_ID = 'hearthwild';
```

While the constant is `null` (as committed):

- no Stormwatch control is built, in settings or anywhere else (`ctx.stormwatch` is `null`);
- the engine's Stormwatch client and outbox are never created, so no request is made;
- nothing is stored beyond the game's own save and settings (no player id, no outbox);
- the dev override below does nothing in a production build.

Proved by `games/hearthwild/stormwatch/stormwatch.test.ts` (unit, including a tripwire that the
committed value is `null`), `tests/e2e/stormwatch.spec.ts` (a short session on the production
build: zero requests off the game's origin, no control, no keys), and `pnpm build`'s `check-dist`,
which fails on any absolute address in the bundle other than the hub's and prints which way the
switch is set.

The engine's Stormwatch code is still in the bundle while off (it is imported, not run). That is
expected: code shipped, never called.

Guards: `pnpm check:boundaries` allows the engine's network entries (`/stormwatch`, `/events`,
`/net`, `/analytics`) only inside `games/hearthwild/stormwatch/`, and forbids `fetch`,
`XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` and `RTCPeerConnection` in every game
file. `rules/` may not import `stormwatch/`.

## What is sent when it is on

Every player, linked or not, gets a random player id and a secret key, made by the engine on first
run and kept in `localStorage` (`thunderclap:player`). Events go to `<hub url>/v1/events` under
that id. No name, no email, nothing the player typed, no device details. Settings says so in plain
words before any button.

| Event type | When | Payload |
| --- | --- | --- |
| `hearthwild.story_begun` | a new story's first save | `{}` |
| `hearthwild.warden_freed` | a region's last stage is cleared | `region` (region id), `wardens` (freed so far), `day`, `falls` |
| `hearthwild.keeper_home` | a keeper is brought home | `keeper` (keeper id), `keepers` (home so far) |
| `hearthwild.hearth_level` | the hearth reaches level 2 or more | `level`, `day` |
| `hearthwild.gear_made` | the staff, cloak or pack is made or bettered | `gear` (`staff`, `cloak` or `pack`), `level` |
| `hearthwild.ending_reached` | an ending is reached (each ending once) | `ending` (`mend` or `keep`), `days`, `falls`, `play_seconds`, `keepers`, `hearth_level` |

How they are raised: `stormwatch/tracker.ts` watches the save and `stormwatch/milestones.ts` (pure)
compares it with a small "already told" record (`thunderclap:hearthwild:sw-told`). No scene and no
rule knows Stormwatch exists. Each milestone is told once per story; a reset story starts the
record again. Events wait in the engine's outbox (`thunderclap:events:*`), which survives reloads
and retries with backoff when the hub is down or busy. If the page dies between sending an event
and writing the record, that one event can be sent twice with different ids: the hub's rules
should grant each milestone once per player (see below), which absorbs it.

Link Discord (settings, a section named Stormwatch): the player is asked first, the story is
saved, the page goes to `<hub url>/v1/link/discord/start` and comes straight back with a session
(or an error) in the address's fragment, which the client reads and removes. Linked shows "Linked
as <Discord name>" and an Unlink button. The Discord name is kept at `thunderclap:hearthwild:sw-name`
so it shows before the hub answers. Unlink asks the hub to forget the link; if the hub cannot be
reached, the link stays and the player is told. Works by keys, gamepad and touch.

## What the hub needs (operator checklist)

All of this is in the Stormwatch repo; follow that repo's own onboarding guide where it differs,
it is the authority. Do not run or deploy any of it without the user's say-so.

1. **Game manifest.** Add `src/features/games/hearthwild.ts` with:
   - `game_id: 'hearthwild'` (must equal `STORMWATCH_GAME_ID`), a display name, `visibility`,
     `stage: 'staging'` to begin with, `trust: 'client'`, `platforms` with the web;
   - `url`: the Pages address, `https://mandalorian007.github.io/hearth-wild/`;
   - `origins`: `['https://mandalorian007.github.io']` (scheme and host only, no path). The hub
     checks the `Origin` of Link Discord against this list and refuses with `origin_not_allowed`
     otherwise. Add a loopback origin only if you play-test a local build against staging;
   - `events`: a schema for each of the six types in the table above, with exactly those payload
     fields (numbers are whole and non-negative; `region`, `keeper`, `gear`, `ending` are short
     ids). Suggested kinds: `story_begun` → `run_start`; `ending_reached` → `run_end`; the other
     four → `milestone`;
   - `limits` and `plausible` bounds a real story fits: at most 5 `warden_freed`, about 10
     `keeper_home`, a handful of `hearth_level` and `gear_made`, 2 `ending_reached` per story, and
     no story finishing in under a few minutes.
2. **Rules: what each event should grant.** Suggested, for the user to decide:
   - `story_begun`: nothing, or a small first-play mark, once per player;
   - `warden_freed`: a title or XP per region, once per player per `region`; a title for all five;
   - `keeper_home`: small XP, once per player per `keeper`;
   - `hearth_level`: small XP, once per player per `level`;
   - `gear_made`: small XP, once per player per `gear` and `level`;
   - `ending_reached`: the game's main title, once per player per `ending`; an optional second
     title for few `falls`.
   Every grant should be once-only per player and key, so a repeated or replayed event grants
   nothing twice.
3. **Registry.** Add the game's line to the registry in `rules.ts`.
4. **Look.** The manifest's `look` and any art the hub wants for the game's card.
5. **Tests and checks** in the hub repo: its tests for the new manifest, then `npm run check` and
   `npm run hub:preflight`.
6. **Deploy to staging** (`npx convex deploy`: needs the user's OK, touches live data), then
   `npm run hub:smoke -- <hub url> --game hearthwild`.
7. **Discord bot**, if the game adds commands or titles the bot must know: register commands,
   restart, run the drift check.
8. Nothing changes on the Discord application itself: the sign-in asks only for the `identify`
   scope, and the hub's own callback address stays as it is.

## Turning it on, in order

1. Hub side first: items 1 to 6 above, with the game at `stage: 'staging'`.
2. In this repo, on a branch: set `STORMWATCH_HUB_URL = '<hub url>'` (one `https` string literal;
   `check-dist` refuses anything else). Update the tripwire in `stormwatch.test.ts` ("ships
   switched off") and the "switched off" e2e, which both exist to make this step deliberate.
   Amend non-negotiable 6 in `CLAUDE.md` and add a decision to `docs/DECISIONS.md`.
3. `pnpm check`, `pnpm build`. `check-dist` must say `Stormwatch is ON: the build reports to
   <origin>` and name the right origin.
4. Play-test that build against the hub (below). Only then set the manifest to `stage: 'live'`,
   deploy the hub again, and merge and publish the game.

## Checking it as a player

1. Open the game, open Settings: there is a Stormwatch section that says what is sent.
2. Begin a new story. On the hub, an event `hearthwild.story_begun` arrives for a new player id.
3. Link Discord → Go to Discord → approve. You come back to the game, a note says "Discord linked
   as <your name>", the address has no `#sw_…` left, and Settings shows "Linked as <your name>".
4. Free the first Warden and bring its keeper home: two more events, and whatever the rules grant
   shows in Discord and as a note in the game.
5. Reload: still linked, nothing told twice.
6. Unlink: Settings shows Link Discord again, and the hub no longer lists the link.
7. With the network off, reach a milestone, then turn it back on: the event arrives late, once.

## The kill switch

Set `STORMWATCH_HUB_URL` back to `null`, run `pnpm check` and `pnpm build`, publish. From the next
load no player's game makes a request or shows the section. Keys already written by a switched-on
build (`thunderclap:player`, the outbox, the told record, the name) are left alone and unread;
switching on again picks them up. For trouble on the hub side only, the hub can also set the game
back to `staging` or drop its origin, and the game will then show "could not reach" notes and
keep its events in the outbox.

## Trying it without a hub (developers)

A dev server (never a production build) takes `?sw_hub=http://127.0.0.1:<port>`: loopback
addresses only. `tests/e2e/stormwatch.spec.ts` starts a small fake hub that way and covers events,
the outbox through an outage and a reload, and Link Discord by keys, gamepad and touch.
