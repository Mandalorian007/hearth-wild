# Round 5 briefs

Source: the two cold reviews `cold-keys-2.md` (keyboard and mouse) and `cold-touch.md` (touch only, phone size). Every item below has steps and screenshot numbers there. Five lanes run at once; each owns only the files listed for it. A change needed outside your lane goes under "Requests" in your log.

## Common to every lane

- Read `CLAUDE.md`, `docs/workstreams/_common.md` and both cold reviews first.
- Colours: gold means yours, safe or usable; frost `#bfeee6` means harm and nothing else.
- `rules/` is pure TypeScript, deterministic with the seeded RNG. No per-frame allocations in update/render. Copy lives in line files: plain, short, sentence case.
- Every fix gets a test (unit for rules, e2e for behaviour). No skipped or flaky tests: fix the cause.
- `NODE_ENV=production` is exported on this machine. Dev server: `NODE_ENV=development pnpm exec vite --port <free port> --strictPort`. Stop any server you start, by pid.
- Before and after screenshots go to `docs/design/screens/local/<lane>-r5/` (git-ignored). Read them cold as a first-time player.
- Done means `pnpm check` and `pnpm build` pass, plus your lane's e2e spec (`E2E_SKIP_BUILD=1 pnpm exec playwright test <spec> --repeat-each=2`).
- Commit with `git -c user.name=Mandalorian007 -c user.email=3373692+Mandalorian007@users.noreply.github.com commit`. Messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never merge, rebase, push or touch `main`. No personal names, emails or home paths in any file.
- Report back: what changed per item, what you did not do and why, exact test counts, what you verified yourself versus assumed (emulation is not a phone), proposed decisions, and requests for other lanes.

## hearth-r5

Owns `scenes/hearth/**`; the hearth rules (`rules/hearth/**`); `content/hearth.ts` and the hearth line files; `tests/e2e/hearth.spec.ts`; and the log `docs/workstreams/hearth-r5.md`.

1. **The store, pack and supper trap.** The task "Fill your pack at the store" took all 4 store berries. The keeper went hungry at dusk and its blessing dimmed, with no warning. Restocking did not clear it until the next dusk. Filling the pack must never silently take the keepers' supper: reserve it, or say what it costs before taking it. The store shows what supper needs. A hungry keeper fed later that night recovers at once, if the rules allow that sensibly. Pick the simplest design that tells the truth, and propose it as a decision.
2. **The hearth Hollow fights like the road's.** These are wrong now:
   - "Too far. Step closer" shows when the hero is already adjacent.
   - An out-of-reach swing goes in the walk direction.
   - Holding Strike for 3.5 s beside a night Hollow did not break it, while four taps did.

   Held Strike keeps swinging and turns to the nearest Hollow, and reach matches what is drawn. Read `scenes/expedition` and `rules/combat` to match their feel; do not edit them.
3. **Waiting.** Raising the sawmill (~28 s) and making the staff (~45–50 s) are stand-and-hold, with no time left shown. Show progress and time left on anything that takes time, and tell the player what else they can do meanwhile (through `suggest()` and the objective chip). If helping by holding is required, shorten it or make it clearly optional, and propose numbers.
4. **Interact reach is tighter than the picture.** No verb appears until the hero stands on the thing. Widen reach to match what is drawn, for every fixed spot.
5. **Smaller:**
   - The greet hold was hijacked into opening the hearthstone when the keeper walked off.
   - The task text flickers between "Help raise the sawmill" and "Strike the Hollow".
   - The Warmth bar draws empty at "60 of 150". If the bar lives in ui/, log a request.
   - The mouse is ignored in placement: make a click place or confirm, or say so.
   - The sawmill barely fits in the warm ring and can be placed on the path.
   - The road sign hides behind the Plans and Ledger buttons at 844×390.
   - E at the sawmill does two jobs.
   - "Pick berries in the meadow" names the hearth wrongly.
   - A tap on a hold prompt shows nothing: give a brief "hold" nudge.

## road-r5

Owns `scenes/expedition/**`; `rules/combat/**` and the other road rules; road content and the road line files; `tests/e2e/expedition.spec.ts`; and the log `docs/workstreams/road-r5.md`.

1. **Warden's ground.**
   - **Targeting:** held Strike swung at whatever was nearest, including the figure labelled "Out of the fight". Auto-target never picks an out-of-fight figure, and prefers the Warden when it can be hurt and is in reach.
   - **Readability on a phone (844×390):** "Round 1 of 2" is tiny, up to four text strips show at once, and the Warden is the smallest figure and walks under the top HUD. Make one readable Warden strip (name, guard bar, round, whether hits count now), cut the strip count, keep the Warden out from under the HUD, and make it the main figure.
   - **Round 2:** "Round 2 of 2" must not start on a part-used bar without saying why.
   - **Hits taken:** one grey-circle hit took 32 flame and was never explained. Make that tell readable in frost, and check that the number is intended.
   - **Balance:** do not rebalance blindly. Run the existing headless bot or sim, report what a careful player and a careless player lose, and propose number changes rather than applying them, unless something is clearly broken.
2. **Hollows show damage and never hide the hero.** Add a cheap hurt state (a flash plus pips, a bar or cracks). Fix draw order by depth so the hero is always visible, or outlined when behind something.
3. **The Greenwake reads.** The "In brambles" chip showed, but the brambles could not be seen. A large pale-blue disc could not be identified. Make both read at a glance and tell the truth about their rule. Pale blue means harm only: if the disc is not harm, recolour it.
4. **No silent no-ops.** Pressing a dimmed blessing says why it is dimmed. The map's bare "dimmed" and the Greenwake hint "Gale Step clears them (1)" over a dimmed slot must tell the truth.
5. **Smaller:**
   - The gather prompt has no keycap box and overlaps the "Blessings" label.
   - Stage exits fire on touch, and the HUD drops the loot line, so loot looks lost.
   - The exit sign and arrow sit under the Step and Strike buttons on touch. Move them or add an edge pointer.
   - The first Hollow sits behind the prompt stack.
   - Glowing rocks are not gatherable: make them gatherable, or stop them glowing gold.
   - "Something is in the way" shows with nothing drawn.

## panels-r5

Owns `ui/**` except `ui/touch.ts`; the UI line files; the settings, pause, screens and panels e2e specs; and the log `docs/workstreams/panels-r5.md`.

1. **Every panel fits a phone.** Give every panel one shape: a pinned header, a scrolling body, and a pinned footer that always shows Close and the main action, with a cue (a fade and an arrow) when there is more to scroll. Nothing a player must press is ever off-screen at 667×375, 844×390, 1180×820 or 1280×720, at text sizes 100% and 150%. An e2e test opens every panel at each size and checks this.
2. **Fall and homecoming pages:** "What to do next" sits above the fold.
3. **Tablet:** a 44 px floor for anything pressable on a coarse pointer. Checkboxes get 44 px targets. Map stops and the keeper chip too, or log a request.
4. **Settings:** on a touch device, the Touch section comes first.
5. **Keys:** Arrow Left and Right move focus in the walk-home dialog and in any two-button dialog. Escape inside Gear inside the hearthstone closes one layer, with a test.
6. **Words match the device.** On touch there are no key names: no "1" badge, no stray "Use" chip, and no "Hold Use" when the button says "Gather". "Close the chapter" becomes "Begin". Remove the duplicate `ui.settings.*` lines if `shell.settings.*` are the live ones.
7. **Leftovers:** check that toasts are clear of the chips at 844×390. Fix the Warmth bar drawing empty at "60 of 150" if it lives in ui/.

## touch-r5

Owns `ui/touch.ts` and its tests; `tests/e2e/touch.spec.ts`; and the log `docs/workstreams/touch-r5.md`.

1. **Tap-to-walk hold leak.** A finger held on Pick becomes a walk order when the bush empties. A touch that began on a control or on an interactable never turns into a walk order.
2. **One gather rule (D-033).** Tap to walk walks to the thing and then needs the same hold with the same ring. Or, if that feels worse when you try it, auto-gather while showing the same ring filling. Choose, and say why.
3. **Fixed stick:** keep it inside the play area, clear of the dark side bar, and scale it by the buttons' rule on a tablet.
4. **Clear of the controls:** export the rectangle the controls occupy (a function or CSS variables) so scenes can keep signs, exits and arrows clear of it. Left-handed play put the stage arrow at the stick. Log requests for the scenes.
5. **No carried input:** on any scene change, drop held movement until the finger lifts.
6. **Button spacing:** at least 8 px between road buttons. No key names on touch buttons.
7. **Panels:** a touch that starts on an open panel is never taken by the touch layer.

## meadow-r5

Owns `scenes/befriend/**`; `rules/befriend*`; `content/befriend.ts` and its line file; `tests/e2e/befriend.spec.ts`; and the log `docs/workstreams/meadow-r5.md`.

1. **Berries matter.** Now a well-timed berry gives +14 trust and an open hand +9 to +12. Make a well-timed berry worth about three open hands, with a bigger, warmer response on screen.
   - Attentive play with berries takes about 30 s. With no berries it takes about 100 s, and it can never fail.
   - State the measured numbers.
2. **The chip keeps up.** One source of truth for the look drives pose, bubble, chip and offer window in the same frame. Give about 150 ms of grace at each edge.
3. **No berry spent during "Get ready".** Also ignore any input held on arrival until it is released.
4. **One gold ring, with one meaning.** Or make the second ring plainly different and labelled.
5. **True end-card lines:** startles, wasted berries, time.
6. **A picture tell and a sound for the curious look.** The wary look never uses frost.
