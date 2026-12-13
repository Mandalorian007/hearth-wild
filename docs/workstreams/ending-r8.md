# ending-r8: an ending that lands

Branch `ws/ending-r8` (off `pm/merge-hearth`, with the Stormwatch merge taken in once).

The player said: "End of game narrative kind of cool… The end needs to feel more satisfying and
it can thank people for playing and also route them to thunderclap gaming discord."

## The old ending, read cold

Played to the last page on the base and looked at every screen (`before-*` in
`docs/design/screens/local/ending-r8/`).

- What it gave: a good choice page (two answers, each saying what it does), then three ordinary
  story pages with stock pictures, then a credits chapter that looked like any other page, then
  the ordinary homecoming report.
- What was missing: any beat that says "the end"; the player's own hearth (the last pictures
  were the same for everyone); a number of anything they did; a music moment; a plain thank-you
  (it was one sentence inside the credits page); a clear "what now" (the only way on was "Back to
  the hearth"); any way to find the people who made it.

## What the ending is now

One scene, five phases (`data-phase` on the screen root). The choice page is unchanged.

1. `choice`: the last page, as before.
2. `words`: the answer's own pages, sharpened (mend: two pages; keep: one, and it can still be
   turned back with "Turn back" before anything is saved).
3. `home` (mend only): the hearth at first light, painted from the save: the keepers this player
   brought home, the buildings they raised (up to 22 fit the picture), the six freed Wardens
   with lit lanterns. The light rolls out from the hearthstone over 7.5 s, embers rise, the
   caption comes up, and a short procedural cue plays before the warm ending music. With reduced
   motion the picture is simply there.
4. `numbers`: "Your story": nine cards, each read straight from the save (days at the hearth,
   keepers home, buildings raised, hearth level, gear made better, light brought home, goods the
   hearth made, times fallen, time in the book).
5. `thanks`: the book closes on its cover. "The end" (or "The end, for now" when kept), "Thank
   you for playing.", one line from the makers, the credits in two lines, and a card "What you
   can do now": Keep tending the hearth · Begin a new story (asks first) · Join the ThunderClap
   Discord. The link says "Opens discord.gg in a new tab" before it is pressed.

Rules held on every page after the choice: no input for the first second (`data-settling`, the
stage is `inert`, presses made early are dropped, not kept); closes only by its own buttons
(Escape pauses as everywhere; Resume returns to the same page); keys, pad and touch; warm colours
only, no frost.

The Discord link: `DISCORD_INVITE_URL` in `content/ending.ts` is the single place. `safeLink`
returns null for a blank, non-https, spaced or credentialed value and then no button is built.
The anchor has `target="_blank"` and `rel="noopener noreferrer"`; the game never requests it.

Stormwatch: the closed book has `[data-slot="stormwatch"]` as the last row of the "What you can
do now" card, filled with `ctx.stormwatch?.section()`. With `ctx.stormwatch` null it is empty
and `display: none` (asserted: zero height). The card scrolls inside itself past 920 design px so
a filled slot cannot push it off the cover.

## How it joins the flow (workaround, see Requests)

`flow.chooseEnding` plays the story chapters `mend`/`keep` and `credits`. The finale replaces
them, so the scene only calls `chooseEnding(choice)` when the player presses "Keep tending the
hearth", then calls `storyDone()` while the flow is in `story` (at most twice). The save ends up
the same as before: `progress.ending` set, the `mend`/`keep` and `credits` beats marked read,
the homecoming report next (mend) or the hearth (keep).

Trade-off: the answer is saved when the book is put down, not when it is chosen. Closing the tab
in the middle of the finale leaves the last page unanswered, and the player chooses again.

## Test hooks

- Unchanged: `ending-mend`, `ending-keep`, `ending-back`, `[data-role="how"]`, the choice texts,
  `data-screen="ending"`.
- New: `data-phase`, `data-choice`, `data-settling` on the root; `ending-next` (every "Turn the
  page"/"Close the book"), `ending-turn-back`, `ending-tend`, `ending-new`, `ending-discord`;
  `[data-row="discord"] [data-role="leads"]`; `[data-slot="stormwatch"]`;
  `.hw-ending-words[data-page]`; `.hw-finale[data-keepers][data-buildings][data-freed]`;
  `.hw-numbers [data-number][data-value]`; `[data-role="the-end"]`, `[data-role="thanks"]`.
- Changed: pressing `ending-mend`/`ending-keep` no longer opens the story chapters `mend`, `keep`
  or `credits`. `tests/e2e/ending-steps.ts` has the steps (`turnToTheEnd`, `readFinale`).

## Files touched outside the lane's list

Smallest hunks, each replacing "read chapter mend/keep/credits" with the finale's steps:
`tests/e2e/journey.spec.ts`, `tests/e2e/journey-shell.spec.ts`, `tests/e2e/story.spec.ts`.
(`tests/e2e/full-run.spec.ts` is in the list: its ending step now turns to the closed book and
presses `ending-tend`. It was not run here, as told.)

New helper file: `tests/e2e/ending-steps.ts`.

## Verified and assumed

Verified by running: `pnpm check` (69 files, 1539 unit tests); `ending.spec.ts` twice over
(8 tests: a played save through mend then keep; the one-second wait; 667x375 touch and 1280x720
at 100% and 130% text; reduced motion; the pad); `journey`, `journey-shell` and `story` specs
once (14 tests). No request left the machine and no tab opened in any ending test. Screenshots
read at both sizes and both text sizes.

Assumed, not run: the full playthrough (`full-run.spec.ts`) with its new ending step; the closed
book with Stormwatch switched on (the slot was only seen empty); the picture with more than
three buildings on screen (the 22-slot layout is unit-tested, not looked at); how the cue sounds
(its shape is unit-tested; nobody listened).

## Requests

1. **`pnpm build` fails at `check:dist`, and I could not fix it in my files.**
   `scripts/check-dist.mjs` forbids any address off the game's origin in the bundle, and the
   Discord link is one (`https://discord.gg`). `typecheck` and `vite build` pass; only that last
   step fails. It needs one allowed origin for the invite, the way the Stormwatch hub has one:
   read `DISCORD_INVITE_URL` from `content/ending.ts`, allow exactly that https origin, and print
   a line saying so. I did not change the script (it is a guard, and not mine) and did not hide
   the address from it. This is the PM's call, and probably a line in `docs/DECISIONS.md`: "one
   link out, pressed by the player, never requested".
2. `flow.finishEnding(choice)`: record the answer, mark the ending beats read, and go home,
   without playing the story chapters. Replaces the workaround above. The story chapters `mend`,
   `keep` and `credits` in `content/story.ts` are then unused by the game (the chapter gallery
   dev route still shows them); their lines were not moved or deleted.
3. A way to see the ending again from the title or the pause menu (those files are not mine).
   Today it can be seen again by turning the last page back from the road map.
4. Numbers the save does not record, so the page does not show them: Hollows unmade, berries
   shared in the meadow, keepers' bond levels reached, bosses' attempts.
5. Proposed decision: the ending's answer is saved when the book is put down (see trade-off).
