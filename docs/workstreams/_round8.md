# Round 8: the fourth playtest

The player's words, whole:

> carry to store is confusing. Tonics are shown from beginning, but don't seem to work till pelican or something? Also I would prefer players carry no goods around seems like a task pets are good for and makes interactions more confusing. I also think we need a bit more interesting level traversals they are all the same

## What the PM takes from it

1. **The traveller carries no goods at the hearth.** Hauling is the creatures' work. No "carry to store" verb, prompt, chip step or hands-full state for goods. What the traveller gathers counts at once; what a building makes, a creature moves (or it counts where it stands). The opening, before any keeper, must still flow.
2. **Nothing is shown before it works.** Tonics (and anything like them) do not appear in any HUD, panel, button or key list until the player can make and use one; when they arrive, that is a moment that says what they do.
3. **The road is not one shape.** Each region's stages need their own way of being crossed: ground, obstacles, what the player does between and during fights. Not only different Hollows on the same walk.

## Lanes

- `design-r8a` (docs only): no-carry and nothing-before-it-works: measure, design, exact plan. → `docs/design/no-carry.md`
- `design-r8b` (docs only): road traversal variety. → `docs/design/traversal.md`
- Build lanes follow once craft-r7 and wardens-r7 are merged (they own the same files).

## The fifth playtest (same day)

> The hauling of materials is messy with each pet being busy working needs some consideration. players shouldn't have to move materials. The situational items for see pet/check building/help with thing are tricky. seeing what player has gear wise vs what can be crafted is confusing. Have a clean, clear, intuitive menu system.

### What the PM takes from it

4. **Hauling is not a job anyone has to manage.** What a building makes is in the store as it is made. Creatures are still seen carrying (a picture of the hearth at work), but no keeper's work stops for it, no goods wait anywhere, and the player never moves or thinks about moving materials. The hauler role goes; rates are retuned so the story's pacing holds. (Amends D-053.)
5. **One thing to do at each place.** Walking up to a building or its keeper and pressing the gold button always opens the same single card for that place: who works here, what it makes, what it needs, and the few things the player can do, as buttons on the card. No verb that changes with the situation.
6. **What I have and what I can make are two different sights.** Gear worn is one clear picture; what can be made next, what it costs and what is missing is another, never mixed.
7. **One menu.** A single menu, opened one way from anywhere at home, with a small fixed set of pages that look and work alike (the same place for the title, the tabs, the close button, the same keys, pad buttons and touch targets). Every panel in the game follows it.

### Lanes
- `design-r8c` (docs only): the menu system, place cards, and has/can-make, with wireframes. → `docs/design/menus.md`
- `hearth-r8` (build, after craft-r7 merges): D-053 as amended, D-054, place cards.
- `menus-r8` (build, after design-r8c and craft-r7).

## Also (same day)

> when a new piece of gear gets made should pop up with some kind of animation for you and ideally upgrade visual look for impact.

Sent to craft-r7: the reveal is an animation that pops up by itself, and each level of staff, cloak and pack is drawn differently on the traveller everywhere.

> pack contents menu on left side covers working pets details

Sent to design-r8c: the hearth HUD gets a fixed place for each thing and a tested rule that no two boxes ever overlap, at every size with 0 to 6 keepers. Built by hearth-r8.

## The sixth playtest (same day)

> overall upgrade clarity is still low menu ise. End of game narrative kind of cool, but bosses need more telegraphing and interest. The hollows the boss have go down quck maybe think about how to use them more tactically. The end needs to feel more satisfying and it can thank people for playing and also route them to thunderclap gaming discord. We have a stormwatch integration with the last-rune we should consider for this as well

### What the PM takes from it
8. **Upgrades are still unclear in the menus** → design-r8c (what an upgrade is, what it changes, what it costs, said once, in one place).
9. **Wardens: louder telegraphs, more to do, and their Hollows matter.** A Warden's Hollows are part of the duel, not fodder: the player uses them (and the Warden uses them) in ways that change the fight. → `wardens-r8`.
10. **The ending lands.** A real finale: what the player did, shown; a thank-you for playing; a way on to the ThunderClap Discord. → `ending-r8`.
11. **Stormwatch**, as in The Last Rune: game events and Link Discord through the engine's Stormwatch client, built switched off (no hub URL, no UI, no requests) until the hub knows this game and the user turns it on. → `stormwatch-r8`.

## The owner on testing and on organisation (2026-12-13)

> The testing has been consistently failing and not clean have a targeted agent adjust and polish this

> get organized and bring this project home I see so many things waiting on shells instead of having the work well organized and polished you are the PM direct work efficiently and use the correct agents for the correct tasks

PM's take: eight lanes each ran the whole browser suite and the 30 minute whole-story walker on one machine (load average 13). Lanes sat waiting on their own shells, and the contention itself made tests fail. From now on:

### Operating rules for every lane (these replace the round-6 hand-back gates)

1. **A lane proves its own work, the PM proves the whole.** Before hand-back run `pnpm check`, then only the spec files (or `-g` tests) that cover what you changed, once, in the foreground. Do not run the whole browser suite. Do not run `full-run.spec.ts`. Do not run `pnpm build` more than once.
2. **One Playwright run at a time per lane, never in the background while you idle.** If a run takes more than a few minutes, you picked too wide a set.
3. **Commit small and often.** Nothing finished sits uncommitted. A lane that is stopped must leave a branch the PM can merge.
4. **Hand back the moment your own specs pass**, with: branch, hash, what changed, what you ran and its counts, what is red and whose it is. Integration failures come back to you as a named test with its failing line.
5. **Stop what you start.** Dev servers, previews and test runners are stopped by pid before hand-back.
6. **The trains.** Home train: `ws/hearth-r8` carries craft-r7, econ-r8 and menus-r8 and owns the only whole-story run. Road train: road-seams-r8, wardens-r8, road-r8b, road-r8c merge in that order. `ws/tests-r8` owns the suite's make (config, shared helpers, the gate) and runs whole-suite measurements only when the PM says the machine is quiet.

## The seventh note (2026-12-13)

> capturing the pets should probably happen right after the warden. Do a little ring animation or something to spawn the pet and then go through the capture thing there with terrain changing to be prettier to manage things is my gut check. I feel like the separate state doesn't offer something. Also add combat abilities and movement to your home area this is my 4th ask for this get it done. We want consistent controls so people can change equips and try things. I also asked for upgraded gear to have a visual affect and animation when we get it and I am not seeing that. Make sure the plan is actually up to date and speed up prgress. If you are wasting too much time testing then batch testing and have tester resolve small issues.

PM's take:
- **The fighting kit at home and the gear reveal were built and never shipped.** The live build is still round 5. The kit at home has been on the merge branch since round 6 (`hearth.spec.ts`, "the whole fighting kit at home"); the gear reveal and the worn look are on the home train. Holding the push for a perfectly clean suite was the PM's mistake: versions ship as soon as they are better than what is live and the story can be finished.
- **Befriending moves into the Warden's glade** (`ws/befriend-r8`, D-064): the Warden falls, the ground mends and warms, a ring brings the keeper, and the same befriending game is played there. The separate meadow scene goes.
- **Testing is batched.** Lanes run `pnpm check` and at most the one spec file nearest their change. The tester (`ws/tests-r8`) runs the whole suite in batches on the merged branch and fixes small failures itself (tests, and product fixes of a few lines); only larger faults go back to a lane. This replaces rule 4's "integration failures come back to you" for small things.

### Browser runs queue (tests-r8, at the PM's word)

- Every Playwright run waits its turn behind a machine-wide lock (`docs/testing.md`, "One browser run at a time"). Do not turn it off.
- Never wait with `pgrep -f` loops (they match themselves and never end). Never leave a server running.
- `--repeat-each` above 3 only for a test already seen to fail.
