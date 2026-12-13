# Feedback round 1 (2026-12-12)

The owner played the live build. Their words, verbatim:

> Initial gameplay feedback: gathering isn't clear if it's tap or hold. Berries being healing is important and should make sure new players stock up. Fights feel awkward for a player trying to get staff to hit just right. Ideally touch controls should be supported and not just keyboard well designed flexible ux. Boss battle felt long and tiring with infinitely respawning twigjack and I wasn't sure if boss was immune when it was up or not not clear enough UX on that and it felt like a long fight for first boss with challenging staff targeting. seemed to only swing in direction I was walking? not sure would prefer that maybe auto target. Building the base kind of fun, but after gathering what to do while waiting on building or crafting?

Three workstreams answer it. Rules for all three:
- Read `CLAUDE.md` first. Work in your worktree on branch `ws/<name>`; commit with
  `git -c user.name=Mandalorian007 -c user.email=3373692+Mandalorian007@users.noreply.github.com commit`.
  Never merge, rebase onto or push `main`; never run `git merge main`. The PM merges.
- Edit only the files your section owns. Anything else: write it under "Requests" in your log
  (`docs/workstreams/<name>.md`, create it) and work around it.
- Gate before you report: `pnpm check`, `pnpm build`, `pnpm test:e2e` all green, no skipped tests.
  This machine exports `NODE_ENV=production`: use `NODE_ENV=development pnpm dev` for dev routes;
  stop your dev server before `pnpm test:e2e`.
- Judge your work as the player who wrote the words above: play it (Playwright, headed logic via
  dev routes), take screenshots to `docs/design/screens/local/` and read them cold. Numbers and
  tests are not enough; say what it felt like and what you could not verify.
- PM decisions below are settled. Log any further design decision in your log under "Decisions"
  (the PM copies them to `docs/DECISIONS.md`; do not edit that file).
- Report: what changed per item, gate results, what is unverified, requests.

## ws/combat-feel
Owns: `games/hearthwild/rules/combat/**`, `content/blessings.ts`, `content/wardens.ts`,
`content/enemies.ts`, `content/lines/` files for the expedition, `scenes/expedition/**`,
`tests/e2e/expedition.spec.ts`. (The playtest agent may have touched economy numbers elsewhere;
keep out of `rules/hearth`, `rules/campaign.ts`, `game/`.)

1. **Strike auto-targets (PM decision).** Pressing strike turns the traveller to the best Hollow
   or Warden within generous range anywhere around them (not only near the facing) and swings at
   it; with nothing in range it swings where they face/walk. A short step-in closes small gaps so
   a strike that looks like it should land does land. Keep explicit aim (mouse/right stick) only
   if it never fights the auto-target; simplest honest rule wins. The current target wears a
   small warm marker so the player sees what the next strike will hit. Widen arc/reach as needed.
   Success: a player who only holds a direction and mashes strike near enemies hits them; the bot
   and unit tests prove a strike with a Hollow behind the traveller connects.
2. **Hits read.** Every landed strike has an unmistakable response (flash, knock, sound, guard
   bar chip). A swing that does nothing must look and sound different, and if a target cannot be
   hurt right now it must say so in the picture (never a silent no-op).
3. **Warden clarity.** The owner could not tell whether the Warden was immune "when it was up".
   Read `rules/combat/boss.ts` and make the truth obvious: if the Warden can always be hurt, show
   guard damage clearly at all times; if there are closed windows, draw them (frost shield, a
   dull clink) and draw the open window warmly, with a first-time hint line. One rule, shown.
4. **Companion stays down (PM decision).** A Warden's companion Hollow that is broken stays
   stilled for the rest of the fight (it may stir visually but does not rejoin). No fight has
   endlessly returning adds: summons are finite and capped, and the HUD/picture makes clear that
   the goal is the Warden's ring, not the adds. Breaking the companion should reward the player
   (e.g. the Warden stands open longer).
5. **First Warden is short.** Gale should take a new player about 60–90 seconds, later Wardens
   ramp gently (target ≤ ~2.5 min for the last regular Warden). Retune guard, rests and damage;
   prove with the bot (report seconds per Warden, flame left) and say how a clumsy player fares.
6. **Berries heal, and the fight says so.** In the blight the pack chip shows the eat key; at low
   flame a clear prompt says "Eat a berry (key)"; eating has a warm, readable effect. With an
   empty pack at low flame the hint says where berries come from.
7. Keep 60 fps and no per-frame allocations in what you touch; keep the frost/gold rule.

## ws/hearth-loop
Owns: `games/hearthwild/scenes/hearth/**`, `content/lines/hearth-scene.ts`,
`content/lines/tutorial.ts`, `rules/hearth/**`, `content/hearth.ts`, `tests/e2e/hearth.spec.ts`.
(If playtest changed `rules/hearth` numbers on its branch the PM resolves at merge; keep your
number changes few and listed.)

1. **Gathering is one clear gesture (PM decision).** One press picks; holding the key keeps
   picking until the node is empty or the pack is full. The prompt says exactly that in plain
   words, a small ring fills while a pick is in progress, and each pick pops its goods into the
   pack chip. The same rule for every hand-gather at home. Any "hold" interaction that remains
   (lighting the hearthstone, helping build) must show a fill ring and say "Hold".
2. **Berries are your healing; stock up.** A new player must learn this before the first
   expedition and feel prompted every time: the tutorial pick step says berries heal you in the
   blight; the pack chip shows berries with a heal mark; at the sign, if the pack holds fewer
   than a sensible number, the prompt/confirm says so in one line ("Only 2 berries in your pack.
   They heal you out there.") with "Set out anyway" / "Pick more", and the objective trail can
   point to the nearest bush or to the store. If the store has berries, one press at the store
   or sign tops the pack up. Never block leaving.
3. **Something to do while work is under way.** Today, after gathering, the player waits.
   Make waiting optional and the alternatives obvious:
   a. The objective chip always names a next thing the player can do now, in priority order
      (e.g. help raise the build by hand; carry waiting goods; gather what the next plan lacks;
      "Set out: work carries on while you are away"; rest until morning).
   b. Helping matters: the traveller's hands visibly speed a build or a craft (fill ring, sparks),
      so standing by a site is a choice with a payoff.
   c. Work continues while the player is on an expedition and the homecoming report shows what
      got done; verify this is true in rules/flow and say so on screen near the sign. If it is
      not true, log a Request with the exact flow change needed and implement the hearth side.
   d. Resting at the hearthstone passes time quickly and clearly ("Rest until morning") when the
      player prefers to stay.
   e. Small delights while idle are welcome if cheap (pet a keeper, keepers react), not required.
4. Keep the tutorial flow intact and the hearth e2e green; add e2e for 1–3.

## ws/touch
Owns: new `games/hearthwild/ui/touch.ts` (+ test, + its styles), `games/hearthwild/game/actions.ts`,
`games/hearthwild/main.ts`, `index.html`, `ui/kit.ts`, `ui/styles.ts`, `ui/panels.ts`,
`docs/how-to-play.md`, new `tests/e2e/touch.spec.ts`. Scenes are owned by others: do not edit
`scenes/**`; inject actions through the engine input so scenes need no change, and restyle scene
HUD for touch only through your own stylesheet keyed on a root attribute (e.g. `[data-input="touch"]`).

Goal: the whole game is comfortably playable on a phone or tablet in landscape with touch only,
and input is flexible: keyboard, pad and touch all work, and prompts show the glyph of the
device last used.
1. Read the engine input docs first (`node_modules/@thunderclap-engine/engine/README.md`,
   `~/repos/thunderclap-engine/docs/guide/input.md`, `createTouchZones`, `createIntents`,
   device tracking and prompt glyphs; the `platformer` template has touch zones). Use what the
   engine gives before writing your own.
2. Play layer: a floating move stick on the left half; on the right a large Strike button, with
   Sidestep, Eat, the four blessings (only those carried) and a contextual Interact button that
   shows the current prompt's verb. Strike will auto-target (ws/combat-feel), so no aim stick.
   Pause/ledger/plans reachable by touch. Buttons respect safe-area insets, never cover the
   objective chip or flame meter, are ≥ 48 px, and follow warm = yours (no frost on controls).
   Hold interactions work by holding the Interact button.
3. Menus, panels, map, story pages, befriend and endings: every action reachable by tap; no
   hover-only affordances; no text selection, callouts, double-tap zoom or page scroll during
   play (viewport meta, `touch-action`). Portrait shows a gentle "turn your device" page.
4. Touch controls appear only after a touch (or on a coarse-pointer device) and hide when a key
   or pad is used. Prompts read "Tap …" with the button's glyph on touch.
5. Add pad button 3 (Y) to the `build` action (hearth-polish request) and keep the hearth's
   scene-local binding working.
6. e2e with Playwright touch emulation (`hasTouch`, a landscape phone viewport): start a story,
   walk, strike, interact, open and close pause, by touch only; screenshots at 844×390 and
   1180×820 read cold. Update How to play with a touch column.
7. Say plainly what was not checked on a real phone.
