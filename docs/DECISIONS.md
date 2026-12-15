# Decisions

ADR-lite. Newest at the bottom. A decision that contradicts the pitch must say why.

Every entry has the same shape: a heading with the ID and a short title, then **Date**, **Status**
(Stands, Amended by, or Superseded by), the **Decision**, **Why**, and where it applies the **Source**
workstream log that holds the detail. IDs are never reused. A decision is not edited after the
fact: a later entry amends or supersedes it, and the older entry's Status says so.

**In flight (not recorded here yet).** Two decisions are being built in round 2 and will be
recorded by the PM when they land: gathering becomes hold-to-gather everywhere (it will amend
D-017 and D-023), and befriending becomes a read-the-creature timing game (it will amend D-021
and the meadow rules in `design/game-design.md` §4). Until then the entries below describe the
code as it is.

## D-001 The pitch is canonical
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** The pitch artifact is canonical. It is stored verbatim (`design/pitch-demo.html`) and transcribed (`design/pitch.md`).
- **Why:** User: it "communicates the core primitives and design… the framing, style, lore, design and core tactics".

## D-002 Stack and repo shape
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Stack and repo shape mirror last-rune: one package, `games/hearthwild/{rules,content,game,art,scenes,ui,audio}`, ThunderClap engine from npm (`^2.2.1`), pnpm, TS strict, Vite, Vitest, Playwright, Biome, boundary check.
- **Why:** User direction: take architecture guidance from last-rune and use the ThunderClap engine. npm (not a local link) so CI and Pages build anywhere.

## D-003 Baked atlases and a light-map pass
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Rendering: the artifact's Canvas2D painters are ported and **baked at boot into sprite atlases** (3 "boil" variants each), drawn as engine sprites y-sorted on a painted backdrop, then a **light-map pass** (ambient gradient + warm/cold radial lights, multiplied over the scene) with emissive glows through the engine's bloom, grain and vignette.
- **Why:** Keeps the exact picture-book look and the warm/cold light rule while running on the engine's batched WebGPU path at 60 fps.

## D-004 Procedural art and audio, no third-party fetches
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** All art and audio procedural; no asset files. Fonts: bundled OFL files or fallback stacks, never fetched from a third party at runtime.
- **Why:** The artifact is already procedural; public static site with no external calls.

## D-005 Desktop first, touch parked
- **Date:** 2026-12-12
- **Status:** Superseded by D-018 (touch is a first-class input). The keyboard, mouse and gamepad target stands.
- **Decision:** v1 targets desktop: keyboard + mouse and gamepad. Touch/phone layout is parked.
- **Why:** Action combat needs real controls; scope for a polished first build.

## D-006 No live base defence
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** No live base-defence combat in v1. Night Hollows "test the light" as a visible/reportable sim outcome with small stakes.
- **Why:** Pitch: keepers never fight; "a Hollow tested the lamps and turned back". Keeps home calm (pillar 3).

## D-007 Nobody dies
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Nobody dies. Wardens' rings break and they kneel; Hollows are "broken" and release light; the traveller's lantern gutters and they wake at the hearth.
- **Why:** Picture-book tone; the pitch's theme is mending.

## D-008 Two endings, and a way back
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Two endings chosen in play: mend the Ringwright's companion (warm) or keep the ember as a seventh ring (cold), with the option to turn back the page.
- **Why:** Pitch: "What you do with it is the ending."

## D-009 Blessing slots by Hearth rank
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Blessing slots: 1 with the first keeper, then Hearth rank 2 / 4 / 6.
- **Why:** Pitch ch. 8 shows slots unopened at Rank 4 and Rank 6; ch. 10 ties the third slot to Shalefall.

## D-010 Delivery on GitHub Pages
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Delivery: GitHub Pages from `main` via Actions (`pages.yml`), public repo `hearth-wild`. Commits use the GitHub noreply identity.
- **Why:** User: "Github pages will be for delivery". No personal email in a public history.

## D-011 Fonts bundled from npm
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Fonts are bundled from `@fontsource/im-fell-english` and `@fontsource/alegreya-sans` (SIL OFL 1.1, latin subset, imported in `ui/fonts.ts`); Vite emits the files into `dist/`.
- **Why:** The book must look the same on every machine (D-004); the shell agent could not fetch font files, and npm packages keep the build reproducible with no runtime third-party call.

## D-012 Three staff steps, one yield table, a kit derived from the hearth
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** The lantern staff has three steps (Bound, Forge-lit I, Forge-lit II), not four. Combat yields live in one table (`content/regions.ts` `REGION_NODES`); the kit for the road is derived from the hearth (`rules/kit.ts` `kitFromHearth`); `rules/campaign.test.ts` plays the whole book (bot loot → hearth → next kit) and holds lantern loss per expedition to 35–70% with no falls for a cared-for hearth.
- **Why:** The forge only comes home after the Cinder Steps, so a fourth step could never be finished. One source of truth stops combat and hearth numbers drifting apart.

## D-013 The mending bench and Stone Skin's cooldown
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** The mending bench: while one stands, a blessing dimmed by hunger or a rough night is whole again at dawn (pace and learning stay halved). Stone Skin's cooldown starts when the shell cracks or fades.
- **Why:** The bench had no effect; this gives the last building a plain use that fits "mending". Permanent Stone Skin made late stages trivial.

## D-014 Large text keeps the action on the page
- **Date:** 2026-12-12
- **Status:** Amended by D-027 (the homecoming report shows five lines, not six).
- **Decision:** At 130% text and up, How to play drops its three place notes so the rule, the controls and Close stay on one page; the homecoming report shows at most six lines (three at large text) then "And n more", so "what to do next" never scrolls away.

## D-015 Hearth polish rules (wave 3)
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** At the hearth, pad Y opens plans (eating has no use there, so its pad button is freed). Scene news shows one line at a time and never over a panel; news raised inside a panel is a status line in that panel. When a night Hollow stands at the edge of the light it takes over the objective chip until it is broken or leaves.

## D-016 Strike finds its target (feedback 1)
- **Date:** 2026-12-12
- **Status:** Stands. Supersedes the aim-by-facing strike of `design/game-design.md` §3 as first written. Numbers in D-022.
- **Decision:** Supersedes the aim-by-facing strike. Pressing strike picks the best live Hollow or Warden within 250 px in any direction, turns to it, steps in up to 130 px and swings (reach 140, half-arc 75°); a tap is remembered for 0.32 s and holding keeps swinging. Mouse or stick only leans the choice. A Warden's companion that is broken stays down and staggers the Warden; summons are capped. Warden guards were cut so the first Warden falls in about a minute.
- **Why:** The owner's first playtest found the staff hard to land, the first Warden long, and its respawning companion unclear.
- **Source:** `docs/workstreams/combat-feel.md`.

## D-017 Gathering, berries and always a next thing at the hearth (feedback 1)
- **Date:** 2026-12-12
- **Status:** Stands. Hold-to-gather everywhere is in flight (see the note at the top).
- **Decision:** One press picks; holding keeps picking (a gold ring fills). Picked berries fill the pack first, then the store; one press at the store or setting out at the sign tops the pack up. A light pack (fewer than 3) is said once at the sign with "Set out anyway" / "Pick more" and never blocks leaving. The objective chip always names a next thing, ending in "Set out: work carries on while you are away" and "Rest until morning". Holding the use key at a build or a bench speeds it. Pack level 2 costs 6 wood, 8 fibre, 20 berries (wood eased from 8 after the combat merge left one simulated seed short).
- **Source:** `docs/workstreams/hearth-loop.md`, `docs/design/balance.md`.

## D-018 Touch is a first-class input (feedback 1)
- **Date:** 2026-12-12
- **Status:** Stands. Supersedes the touch part of D-005.
- **Decision:** Supersedes D-005's "touch is parked". A left stick and right-hand buttons feed the same input actions as keys and pad (`ui/touch.ts`); there is no aim stick because strike finds its target (D-016). Prompts show the glyph of the device last used. Phone panels scale to the screen; portrait shows "Turn your device". Unverified on a real phone.
- **Source:** `docs/workstreams/touch.md`.
## D-019 The flow seats a keeper at the hearth
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** `GameFlow` is the one place a befriended keeper is added to the hearth. `applyHomecoming` (`game/run.ts`) adds it after the days away are simulated, so the report describes the hearth the keeper walked into; `flow.toHearth()` repairs any save whose hearth lacks a befriended keeper (`seatKeepers`). Scenes never add keepers.
- **Why:** Two scenes each seated the keeper in their own way and an older save could reach the hearth with a keeper befriended but absent.
- **Source:** `docs/workstreams/playtest.md` (Contracts, Decisions).

## D-020 A keeper waits in the meadow after a walk home
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Walking home from the meadow before the creature trusts you is not a loss and not a win: the keeper waits. The region stays unfreed, the Warden stays broken, and the next trip to that region opens on the meadow with no fight. The walk home asks first.
- **Why:** A player who leaves must not lose a Warden fight already won, and must not be handed a keeper they did not befriend.
- **Source:** `docs/workstreams/playtest.md`; `docs/workstreams/expedition-polish.md` (the walk-home question).

## D-021 Meadow berries are charged, pack first, then the bush for free
- **Date:** 2026-12-12
- **Status:** Stands. The befriending rework is in flight (see the note at the top).
- **Decision:** Each offer costs one berry. The flow charges them (`flow.finishBefriend({ berriesSpent })`, `flow.berries()`, `flow.chargesMeadowBerries`): berries come out of the pack carried on the road as far as it goes; past that the meadow's bush gives them for free, so an empty pack can never lock the meadow. The meadow shows only a cost it really charges.
- **Why:** The page showed a berry cost that nothing charged. Every visual tells the truth about the rules (non-negotiable 2).
- **Source:** `docs/workstreams/playtest.md`.

## D-022 Strike targeting scores, Warden guards and summon caps (the numbers of D-016)
- **Date:** 2026-12-12
- **Status:** Stands. Amends the companion and guard numbers in `docs/workstreams/rules-combat.md`.
- **Decision:** Target score is distance, minus 45 where the stick or mouse leans, minus 170 for a Warden, plus 90 for a Warden's companion, plus 220 for anything that cannot be hurt right now (`TRAVELLER.autoAim`). A Warden can always be hurt except through Cairn's stone shell or while lit by a Wick. A broken companion stays down for the rest of the fight and staggers its Warden for 3 s. Summons are finite: Wicks 2 per fight; Flits 3 calls of 2 (at most 4 standing). Warden guards: Gale 900, Briar 1050, Sluice 1400, Cairn 1450, Ashmother 1700, Glass 2200, the Ringwright 3000. Gale's companion has 44 hp.
- **Why:** See D-016. The first Warden should fall in about a minute, and nothing on the field should refill without the player seeing why.
- **Source:** `docs/workstreams/combat-feel.md`; `content/wardens.ts`, `content/blessings.ts`.

## D-023 The road is gentle first and tells wind from frost
- **Date:** 2026-12-12
- **Status:** Stands. Hold-to-gather everywhere is in flight (see the note at the top).
- **Decision:** High Draught stage 1 opens with one Hollow, a longer first pause, and a slowed first telegraph so the sidestep hint can be read. After the traveller is hurt, Hollows hold their next attack for a moment (`HOLLOW_SCALE.*.respite`). High Draught's gusts shove and never hurt, so they are drawn as pale streaks, not frost; the traveller's own wind is drawn in a pale warm tint. Gathering in a stage is one press within 125 px, and holding keeps picking as you walk. The HUD says "Stage N of M" and "The Warden's ground".
- **Why:** Frost means harm and nothing else (non-negotiable 1): a pale-blue lane that did not hurt broke the rule. The first minute must teach, not punish.
- **Source:** `docs/workstreams/combat-feel.md`.

## D-024 Days away: two for a road, one after a fall
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** The hearth runs two days while the traveller is on a road, whether the trip ends with a keeper, a cleared stage or a walk home. A fall costs one day. `AWAY_DAYS` in `content/hearth.ts`, read by `awayDays(kind)` in `game/run.ts`. The day line on the map and the homecoming page is computed from the same value.
- **Why:** One number, shown before leaving and after returning, so "the hearth does not wait" is something the player can plan around.
- **Source:** `docs/workstreams/playtest.md`, `docs/workstreams/journey-truth.md`.

## D-025 Nest first, blessing second, and the hearth never hides why
- **Date:** 2026-12-12
- **Status:** Stands. One part is not yet true of the homecoming page: see "Mismatches for the PM" in `design/game-design.md`.
- **Decision:** After a keeper comes home the hearth's objective chip asks for its nest before it asks for the blessing. Holding the use key at a bush with a full pack keeps picking for the store, and the hold stops once at the moment the pack fills. The light-pack page appears only when bushes at home still hold berries. "Rest until morning" is the last goal, and only with keepers home. A job whose building is missing stays listed in the ledger with a line naming the building. New numbers: the traveller's help at a bench counts 1 (at a build 2), a pick takes 0.45 s from within 150 px, a pack is light under 3 berries.
- **Why:** A keeper with no nest lends a dimmed blessing, so choosing the blessing first teaches the wrong order. Hiding a job hides why its keeper is idle.
- **Source:** `docs/workstreams/hearth-loop.md`; `content/hearth.ts`.

## D-026 The flow API is a contract (C9), and the save carries the run
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Scenes change scene and write the save only through `GameFlow` (`game/flow.ts`): `openMap`, `embark`, `expeditionRun`, `stageCleared`, `fall`, `retreat`, `finishBefriend`, `homecoming`, `closeHomecoming`, `chooseEnding`, `turnBackPage` and the rest listed in `architecture.md`. What the traveller carries and has banked on a road lives in the save as `run`, so a reload mid-road loses nothing that was earned. The save version stays 1; `repairSave` fills what an older save lacks.
- **Why:** Scenes written by different workstreams must not disagree about what a cleared stage, a fall or a walk home does to the save.
- **Source:** `docs/workstreams/journey.md`, `docs/workstreams/_wave2.md`.

## D-027 The map, the last page and the homecoming page
- **Date:** 2026-12-12
- **Status:** Stands. Amends D-014.
- **Decision:** Picking a stop on the map never sets out; only "Set out" does, and a closed stop can be picked to read why it is closed. The map lists only what is truly carried. Escape is the pause key everywhere, so the map (and a plan in hand at the hearth) goes back on Backspace or pad B. The last page has a third way out, "Not yet. Back to the hearth", and no answer starts focused. The homecoming report has room for five lines at normal text and three at large text (it was six); a longer report shows one line fewer and then "And n more". A keyboard or pad confirm is told from a mouse click by `event.detail === 0`. No edition mark is shown when the release label has no version.
- **Why:** A choice that cannot be undone must never be one stray key press away, and the way back to the hearth must never scroll off the page.
- **Source:** `docs/workstreams/journey.md`, `docs/workstreams/journey-truth.md`, `docs/workstreams/hearth-scene.md`.

## D-028 Where the combat rules depart from the design's starting targets
- **Date:** 2026-12-12
- **Status:** Stands. Companion revival and the first guard numbers were later replaced by D-016 and D-022.
- **Decision:** A telegraph is the truth: the shape on the ground is exactly the area hit. The sim sub-steps at 1/30 s. An encounter that has not been met after 22 s comes hunting. Cairn's shell has two layers. Eating picks a tonic when 60 or more flame is missing. `CombatInput` has `interact` (returning a ring, taking up the ember). A Hollow returns 3 flame and 0 to 2 light (not 4 and 1 to 3). Encounters come in waves. The Ringworks has two stages, not three. Each stage has four gatherable nodes.
- **Why:** Tuning against the headless bot and the whole-book campaign test (D-012): light and flame per break set how fast rank rises and how forgiving a road is.
- **Source:** `docs/workstreams/rules-combat.md`.

## D-029 The hearth sim's numbers
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Warmth = light returned + 20 per keeper + 10 per building level + 15 per mastery step + 5 per gear step. Hearth level thresholds are 0, 60, 150, 280, 400, 500, 640, 800 warmth (levels 1 to 8). A keeper reaches tier II after 4 good work days and tier III after 10; a trough makes each count 1.25. The first nest is free. The store holds 80 of each good per shelf level. A Hollow tests the light on 65% of nights. Reports cannot lie: every report line is built from what the sim did.
- **Why:** The design gave targets; these are the values the tests hold.
- **Source:** `docs/workstreams/rules-hearth.md`; `content/hearth.ts`, `content/buildings.ts`.

## D-030 One save slot, and test servers that never collide
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** One save, game id `hearthwild`, slot `main`, through the engine save store. Reset story erases the story and keeps settings. Pause has a 0.25 s cooldown so one press cannot open and close it. The e2e servers use two ports inside 5300 to 5399 chosen per worktree (`tests/e2e/ports.ts`) with `--strictPort`, and never reuse a server that is already running.
- **Why:** Several worktrees run tests on one machine; a reused server would test another branch's build.
- **Source:** `docs/workstreams/shell.md`.

## D-031 Touch: what the buttons mean
- **Date:** 2026-12-12
- **Status:** Stands
- **Decision:** Use is also confirm. The blessing buttons mirror the carried slots, so only carried blessings have a button. Pause sits in the letterbox, clear of the page. Phone panels scale with `clamp(0.55px, 100vh / 700, 1px)`. The page root carries `data-input="touch|pad|keys"` for the device last used, and the touch controls show only at the hearth, on the road and in the meadow while no panel is open.
- **Why:** The fewest buttons that still play the whole game with two thumbs (D-018).
- **Source:** `docs/workstreams/touch.md`.

## D-032 Shorter Wardens, fair thorns
- **Date:** 2026-12-13
- **Status:** Stands. Amends the guards in D-022 and D-016.
- **Decision:** Guards: Gale 720, Briar 980, Sluice 1080, Cairn 1250, Ashmother 1500, Glass 2000, the Ringwright 2400. Rests after a Warden's move are 0.3 to 0.6 s longer; each Warden's own moves hit by a `power` factor so a shorter fight is not a softer one. A strike's step-in never carries the traveller onto thorns or burning ground, and a sidestep tears a rooted traveller free. A Warden is immune only behind a stone shell (Cairn, one Ringwright phase) or while a cold wick stands (Sluice); a standing companion never protects it. The rules expose `hollowsLeft`, `wardenGuard`, `wardenPhase`, `wardenPhases` for the HUD.
- **Why:** Second look at "Boss battle felt long and tiring": a careful headless bot took 45 s on the first Warden and a thorn touch made a hit certain. Now about 30 s on Gale and 46 s on the Ringwright (bot times; a person is slower).
- **Source:** `docs/workstreams/warden-length.md`, `docs/workstreams/cold-keys.md`, `docs/design/balance.md`.

## D-033 Gathering is one hold, everywhere
- **Date:** 2026-12-13
- **Status:** Stands. Supersedes "one press picks; holding keeps picking" in D-017.
- **Decision:** At the hearth and in a glade: stand in reach (150 px), hold Use, a gold ring fills on the thing, the goods pop at 0.5 s and the next pick starts at once. Letting go early drains the ring over 0.3 s and gives nothing; a tap gathers nothing. Both scenes read `content/gather.ts` through `rules/gather-hold.ts` and draw the same ring. The traveller may walk during a hold at home.
- **Why:** Playtest 2: "collecting in the home area doesn't feel the same way as collecting out and about with the hold".
- **Source:** `docs/workstreams/gather-hold.md`.

## D-034 Touch moves like an action RPG
- **Date:** 2026-12-13
- **Status:** Stands. Extends D-018 and D-031.
- **Decision:** Three ways to move, chosen in Settings and kept with the save's settings: a free stick that appears under the thumb (default), a fixed stick, and tap to walk (a gold ground mark; on arriving it uses what is in reach). Strike is the big corner button with Step, Eat and Use on an arc; Use shows only when something is in reach, names its verb and fills a ring on holds. Left-handed mirror, button opacity and a buzz on press are settings.
- **Why:** Player: "touch controls please need movement options like standard arpg". Not yet tried on a real phone.
- **Source:** `docs/workstreams/touch-arpg.md`.

## D-035 The cover prints its edition; the pause panel owns the walk-home question
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** The title shows "Edition v<version> · <commit7>" from the build's `__APP_VERSION__` and `__APP_COMMIT__`, never a branch name. Walking home is asked once, by the pause panel (`Panels.walkHome`), with "Stay" as the focused answer.
- **Why:** A tester must be able to say which build they played; a way home must never be one stray press away or asked twice.
- **Source:** `docs/workstreams/shell-truth.md`, `docs/workstreams/build-hygiene.md`.

## D-036 Befriending is reading the creature, not holding a button
- **Date:** 2026-12-13
- **Status:** Stands. Replaces the hold-and-release ring of the first build; keeps D-020 and D-021's promise that the meadow can never lock.
- **Decision:** The creature turns between looking away and curious, with a tell before each turn. A tap of Use on the curious look, within reach, is a good offer; a mistimed offer wastes the berry and can startle it; walking at it while it looks away startles it. Berries come from the pack, and an open hand works when the pack is empty. A rising floor under trust means patience alone makes a friend in about 100 s; reading well takes about 30 s. Each keeper has its own temperament. The meadow gives no bonus at the hearth.
- **Why:** Player: "Catpuring pets with berries is too... one dimensional needs signals or timing or something to the game". Times are from scripts over 60 seeds; no person has been timed.
- **Source:** `docs/workstreams/befriend-depth.md`.

## D-037 Walking home costs two days and the stage, and the question says so
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** Walking home from the road keeps what is carried, passes two days at the hearth and restarts the stage on return; finished stages stay cleared. The walk-home question states all of that before the answer.
- **Why:** A cold review found the confirm hid the cost. The cost stays because the way home must be a choice, not a free heal.
- **Source:** `docs/workstreams/cold-keys.md`, `docs/workstreams/expedition-truth.md`.

## D-038 The prompt follows the traveller, never a passing keeper
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** At the hearth, while the traveller stands still, the fixed thing that has the prompt (store, sign, hearthstone, site, node, bench) keeps it while in reach and of use. A keeper is offered only when the traveller walked up to it. A press that began on anything but a keeper never greets one or opens its card. Greeting a keeper (hold Use) has no rules effect. The night Hollow at the hearth never harms the traveller: cold stays out of the warm light; what it threatens is goods left outside it.
- **Why:** A keeper fetching to the store took the store's prompt, so a press meant for the store opened the keeper's card (found as an intermittent test failure, reproduced on demand).
- **Source:** `docs/workstreams/hearth-truth.md`.

## D-039 Small truths from rounds 3 and 4
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** (a) Placing a building outside the warm light warns in frost and needs a second confirm; the first costs nothing. (b) Pause has no cooldown: only the press that closed a panel is swallowed until released; on touch Pause opens on the button's click. (c) Escape closes one panel layer at a time. (d) The first mistimed offer in a player's first meadow is free and says why, once. (e) On touch a tap on a Hollow strikes it (tap to walk walks into reach first). (f) Settings has Effects: Full or Light; Light drops drifting blight air and pollen and keeps two frost lights, for slow GPUs. (g) The hearth autosaves 10 s after a change, otherwise every 60 s. (h) Homecoming advice has one source, `game/run.ts` `suggest()`. (i) The GitHub e2e workflow runs by hand only; the gate is the local suite.
- **Why:** Each came from a cold review, a failing test or a measured cost. None has been tried by a person on a phone or a pad.
- **Source:** `docs/workstreams/{expedition-truth,shell-polish,hearth-truth,round4-polish}.md`.

## D-040 Berries are worth three hands; the look is one truth
- **Date:** 2026-12-13
- **Status:** Stands (amends D-036)
- **Decision:** A first well-timed berry is worth about three open hands, and only berries grow with the streak. One view of the creature's look drives pose, bubble, chip, ring and the offer window in the same step, with 150 ms of grace at each edge. A press before the first look or while it turns back is free and does not use up a first meadow's lesson. Input held into the meadow is ignored until released. No-berry play takes about 85 to 95 s and can never fail. One gold ring, with one meaning: the open look.
- **Why:** Both cold reviews found berries barely beat an open hand (+14 against +9 to +12), the chip lagged the creature so offers at the edges lost berries, and a stick held from the Warden fight startled the creature on arrival. The player had asked for signals and timing, and berries are what the game tells them to stock.
- **Source:** `docs/workstreams/meadow-r5.md`.

## D-041 Touch: one gather rule, a keep-out for the corners, no carried input
- **Date:** 2026-12-13
- **Status:** Stands (adds to D-033 and D-034)
- **Decision:** Tap to walk walks to a thing and then gathering is the same hold as with the stick; things that act on a press (store, sign) still act on arrival, and strikes stay automatic. A finger put down on the thing at hand while Use is live holds Use and is never a walk order. The touch layer owns the bottom corners and publishes them (`touchKeepOut`, `touchCovers`, CSS variables `--hw-touch-left-w/-h`, `--hw-touch-right-w/-h`); scenes keep signs, exits, arrows and prompts out of them. The stick scales with the buttons and the fixed stick rests inside the picture. Any scene change drops held movement and presses until the finger lifts. The touch layer takes no touch that starts on an open panel.
- **Why:** The cold touch review found a finger held on Pick turned into a walk order, tap to walk gathered without the hold every other mode needs, the fixed stick sat on the dark side bar, the stage arrow landed under the stick in left-handed play, and a stick held through the Warden exit startled the meadow creature at once.
- **Source:** `docs/workstreams/touch-r5.md`.


## D-042 The hearth keeps a supper, fights like the road, and says how long
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** (a) The store keeps one supper's worth of berries: Pack one and Fill stop at the reserve and say why; berries picked by hand still go to the pack; a keeper that went hungry can be fed from the pack at the store, and the chip says so. (b) At the hearth, Strike turns to a Hollow up to 520 px away and steps in, a hit lands when the bodies touch, held Strike keeps swinging, and "Too far" shows only past real reach. (c) At a site or bench the hearth says how many seconds are left, and whether a keeper finishes it without the traveller; the traveller crafts at rate 2 (a staff alone takes about 30 s). The chip asks for hands only on a nest or a plan no keeper will raise. (d) Building reach 115 px from the box edge, keeper reach 125 px; the thing in reach is published as `data-reach`. (e) The road south of the hearth is kept clear of buildings, and the level-1 warm circle is 640 px.
- **Why:** The keyboard cold review found "Fill your pack" emptied supper so a keeper went hungry and its blessing dimmed, the hearth Hollow fought unlike the road's, waiting was a silent hold with no end in sight, and reach was tight on touch. A build rate of 3 was proposed and not taken: it breaks the campaign lantern band and the Warden time bound.
- **Source:** `docs/workstreams/hearth-r5.md`.

## D-043 Wardens are targeted and told plainly; brambles are never frost; no press is silent
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** (a) Auto-target never picks a figure out of the fight; it prefers a live, unshielded Warden in reach within 90° of facing. (b) One Warden strip carries name, round pips, round, guard bar and guard note; the objective chip hides while it shows; each round's guard starts full and its label flashes. (c) A dash lane shows frost chevrons that light as the dash nears, and the first Warden blow that lands explains itself once. (d) Frost is decided by one rule, `isHarm`: thorns, burning and gale are harm; brambles and puddles are slow ground, drawn bark brown. (e) A dimmed blessing still casts, one tier lower and never below I; a press on a cooling slot says it is not ready. (f) The carry line counts loot and Light banked in earlier stages. Warden numbers were measured, not changed. Standing still and holding Strike falls to Gale's dashes every time; that stays as designed, since the dash lane and the one-time note teach the step aside, and walking in while striking never falls. Halving the second dash hit was tried and dropped: it did not stop those falls and took High Draught below its lantern floor (0.325 against 0.35).
- **Why:** The cold reviews found the Warden auto-target picked the out-of-fight figure, its state was spread over several chips, a "32-flame hit" was a double dash nobody saw coming, brambles drew as a frost disc, and dimmed or cooling slots did nothing on a press.
- **Source:** `docs/workstreams/road-r5.md`.

## D-044 One panel shape that fits a phone
- **Date:** 2026-12-13
- **Status:** Stands
- **Decision:** Every panel opened through `openPanel` has the same shape: the title on top, one scrolling body, and the last button row (Close and the main action) pinned at the bottom, with a "More below" cue while there is more. Menus (pause) have no pinned row. Under touch or a coarse pointer, nothing pressable in a panel is under 44 px. Any panel with exactly two buttons is a question, and Left and Right move between them. Touch settings come first while the player is using touch. On a fall or homecoming, "What to do next" shows straight after the headline. The story's last page button says "Begin".
- **Why:** The cold touch review found panels overflowing a phone and hiding Close, tablet buttons under 44 px, and homecoming advice below the fold. `tests/e2e/panels.spec.ts` checks 14 panels at four sizes and two text sizes.
- **Source:** `docs/workstreams/panels-r5.md`.

## D-045 Sounds are levelled by measured loudness; each region has its own music
- **Date:** 2026-12-13
- **Status:** Stands (amends contract C8)
- **Decision:** Every sound effect sits in a weight class with a loudness target (`audio/levels.ts`: event, cue, impact, action, soft, tick), measured K-weighted, not by peak; a new sound without a class fails the build. The mood list grows from nine to fifteen: each region has its own key, tempo and voices, all in the blight's cold family (`regionMood`). Music stays 10 to 20 dB under effects. A quiet cue "under the music" means a quiet class, not bright, and a bounded amount over the music as played.
- **Why:** Levelled by peak, sounds of one weight sat up to 3.6 dB apart, a daily supper cue was as loud as a fanfare, and a heal in a fight was as quiet as a button. Nobody has heard the result on speakers: it is a meter's judgement, not an ear's.
- **Source:** `docs/workstreams/audio-r6.md`.

## D-046 One set of controls at home and on the road; the verb for a thing at hand has its own place
- **Date:** 2026-12-13
- **Status:** Stands (amends D-015, D-041; built in rounds 6 and 7)
- **Decision:** The traveller has the whole fighting kit at the hearth: Strike, Sidestep, blessings and Eat, on the same keys, pad buttons and touch buttons as on the road. On touch the innermost ring of the button cluster holds only what is always available (Strike, Sidestep), with blessings and Eat on the outer arc. The verb for a thing at hand (Use, Gather, Talk, Open, placing a plan) is not in that ring: it appears only when there is something at hand, in its own fixed place beside the cluster, and it never moves a fighting button. Pad Y is Eat everywhere; Plans at the hearth moves off Y. A thing the traveller's body touches is in reach, by one rule for keys, stick and tap-to-walk.
- **Why:** The player's second and third playtests: skills should work at home so a change can be tried there, "the controls should remain consistent", and "the interaction items shouldn't be on the inner most button wheel since they are not always available options". Two cold reviews found a thing had to be stood on before its button appeared.
- **Source:** `docs/workstreams/_round6.md` (hearth-r6 item 0), `_round7.md`, `gamepad-r6.md`, `cold-keys-3.md`, `cold-touch-3.md`.

## D-047 A gamepad plays the whole game; prompts name the pad in hand
- **Date:** 2026-12-13
- **Status:** Stands. Checked with a mocked standard pad only, not a real controller.
- **Decision:** Every scene is playable by pad alone. Glyphs follow the last device used and the pad's family (A/B/X/Y, Cross/Circle/Square/Triangle); the left stick picks left and right in menus (`menuLeft`, `menuRight`). A pad button that does nothing in a scene shows no keyboard name in its place.
- **Why:** The pad column read "Q" for Eat at the hearth and "Button 14" for map arrows; a PlayStation pad kept Xbox names.
- **Source:** `docs/workstreams/gamepad-r6.md`.

## D-048 Round 7 direction from the third playtest
- **Date:** 2026-12-13
- **Status:** In progress
- **Decision:** (1) Making gear is started in a moment and the bench works on its own, on the road too; the traveller never stands and waits. (2) Everything won (gear, a blessing, a keeper, a building, a hearth level, a Warden freed) lands with one shared moment: picture, name, what changed in plain numbers, light and a fanfare. (3) Gear is read at a glance: worn on the traveller, one plain line per piece. (4) The hearth has room for real choices at every point, and how the light grows is said and shown. (5) Each Warden has a voice and two or three phases that alternate pressure with an opening the player earns; the Warden is hurt in its openings.
- **Why:** The player: crafting is a wait with nothing to do and no "hell yeah" when something is got; gear is hard to see and understand; Warden fights feel "run them down"; the base is cramped after the second keeper and it is not obvious how to make the lit area bigger.
- **Source:** `docs/workstreams/_round7.md`.

## D-049 Round 7 design calls
- **Date:** 2026-12-13
- **Status:** Stands until played (amends D-032, D-043)
- **Decision:** Answers to the open questions in the three round-7 design documents.
  1. **Warden duel rule.** A Warden's guard is closed until the player earns an opening by answering its move (step it, break it, turn it). A strike on a closed guard says so in the picture and sound at once, every time. A Warden tires after three unanswered moves, so no fight is a wall.
  2. **Length.** The first Warden: 45 to 70 s for the standard bot, 35 to 50 s for the careful one; a player who only holds Strike wins it slowly and hurt, and does not fall. Later Wardens: 60 to 90 s standard, and holding Strike alone falls. This replaces the 28 to 34 s cap of D-032, whose complaint (endless Hollows, unclear immunity) the duel rule answers another way. Starting guards as proposed; the build lane tunes with bots and reports before moving any floor.
  3. **Voice.** The proposed lines replace the longer ones; the Ringwright's added lore stands; Cairn's companion refuses to strike through phase 3.
  4. **Hit numbers.** A small gold number rises when a strike lands, so "Strike hits for 14" is something the player sees.
  5. **Bench.** A one-second hold starts a piece; the bench works alone, day and night, home or away; its keeper makes it faster. The first staff is a step of the opening (wood only, no keeper, at the store's workbench) so it is ready at the first homecoming. Finished gear counts at once; its reveal plays at the next safe moment at home, never in a fight.
  6. **Room.** The warm circle is 700 px plus 80 a level. Buildings can be moved, free and at once. "Lit" stays "the middle is in the light", with the ghost's dark part drawn. The lantern post waits until the larger circle and moving have been played. Levels come no earlier.
- **Why:** Measured: holding Strike is the fastest way through six of seven Wardens; the traveller's bench hold is 18 to 65 s of standing still; free lit room does not grow for three homecomings while buildings triple.
- **Source:** `docs/design/wardens.md`, `gear-and-craft.md`, `hearth-space.md`.

## D-050 One shared moment for everything won
- **Date:** 2026-12-13
- **Status:** Built (`ui/moment.ts`); not yet called by any scene
- **Decision:** `showMoment` is the one way the game says "you got something". Size goes by kind: a building finished is small (a chip that never takes input); gear is medium; a blessing, a keeper come home, a hearth level and a Warden freed are large. Medium and large ignore all input for the first 700 ms, then one press lets go. Moments queue and never stack. Gold only. With less motion it is one short fade. The caller hands its own toast and fanfare over to the moment so two never overlap.
- **Why:** The player: "There is no animation or hell yeah effect when you get something."
- **Source:** `docs/workstreams/moment-r7.md`.

## D-051 A mistimed offer keeps the berry and costs time
- **Date:** 2026-12-13
- **Status:** Stands until played (amends D-036, D-039, D-040)
- **Decision:** In the meadow a berry leaves the pack only when it is taken gladly or set down. An offer while the creature looks away keeps the berry, earns nothing, stops trust growing for that look, and a second one in the same look startles it. Only berries light the "In a row" pips. With no berries the meadow says an open hand works and takes longer, and no berry is drawn. The line, the number and the pose always agree in the same step.
- **Why:** Two cold reviews: a "+1" after a bad press, a stale line against the picture, a traveller holding a berry the pack lacked, and all berries spent at once by a thumb's habit on touch.
- **Source:** `docs/workstreams/meadow-r6.md`.

## D-052 The road has a shape, and seven ways of being crossed
- **Date:** 2026-12-13
- **Status:** Accepted; building (round 8)
- **Decision:** Every stage is authored: its own size, start, exit, walls and route, gather spots along the way and in side pockets, two to four packs, and no pack within 600 px of the start. Seven traversal elements (edges and forks, wind lanes, waystones and gates, murk, pulsing ground in five skins, the front, the stray) use the existing controls only; each stage introduces at most one, shown alone and safe first; each affects Hollows as it affects the traveller. Frost marks only what takes flame. The road cannot end a run by itself (chill stops at a quarter flame, the slide settles after three catches, pulse harm is capped on a first visit). Some stages are reached, not cleared, and side packs are optional. Late glades lose 5 to 12 Hollows to pay for the new beats. Walls block Hollows; one blocked for 2 s walks to the route. A road's ceiling is 240 s (already moved for the Warden duels), and under 15% of a stage comes after its last Hollow. The Ringworks gets "The six rooms" before the Ringwright, which also answers its short length.
- **Why:** The player: "we need a bit more interesting level traversals they are all the same." Measured: all 14 glades are one 3000×1700 flat shape with three packs in a row, the first fight starts 0.6 s after arriving, and 30 to 50% of a glade is the walk back for goods.
- **Source:** `docs/design/traversal.md`, `docs/workstreams/design-r8b.md`.

## D-053 The traveller carries no goods at the hearth
- **Date:** 2026-12-13
- **Status:** Accepted; builds after craft-r7 merges (amends D-042)
- **Decision:** What hands gather is in the store at once, berries included. The traveller holds no goods at home: the road sign packs the pack by the existing rule and leftovers go back to the store at homecoming; the pack chip at home reads "For the road: n of m". What a building makes waits there and only keepers move it: the hauler all day, and at dusk every keeper brings one load of its own goods to the store before anyone eats. The "carry to the store" verb, prompt, chip step and hint are removed. A place has one verb that does not change with what waits there. `docs/design/no-carry.md` numbers these D-052 to D-054; its ten open questions are decided as it recommends.
- **Why:** The player: "carry to store is confusing… I would prefer players carry no goods around seems like a task pets are good for and makes interactions more confusing." Measured: under the dusk-load rule the largest milestone move is 0.03 day, and a hauler set to other work no longer costs suppers.
- **Source:** `docs/design/no-carry.md`.

## D-054 Nothing is shown before it works
- **Date:** 2026-12-13
- **Status:** Accepted; builds with D-053
- **Decision:** A control, slot, counter, row or key hint appears only when it can be used, and arrives as a `showMoment` that says what it does. Words may promise (a cost may name tonics); controls may not. Applies to the tonics row in the store, the Plans and Ledger buttons before the first keeper, shut blessing slots on the bar, the pack chip, gear rows whose makers are not home, and How to play rows.
- **Why:** The player: "Tonics are shown from beginning, but don't seem to work till pelican or something?" A tonic needs the third keeper and a still (day 6.6).
- **Source:** `docs/design/no-carry.md`.

## D-055 Goods are in the store as they are made; hauling is a picture
- **Date:** 2026-12-13
- **Status:** Accepted; builds after craft-r7 merges (amends D-053)
- **Decision:** What a building makes counts in the store at once. No goods wait at buildings, no keeper has a hauling job, no dusk load, and no one's work stops to carry. Creatures are still drawn carrying bundles to the store as a building produces (a picture only, no rule). The first keeper's role becomes its building's work alone. Rates are retuned so the ideal story's milestones stay within 0.1 day of today's and goods do not pile up (the design measured 431 goods against 300 with rates unchanged). The Hollow's snuffing and anything else that read "goods waiting" is redesigned or removed with numbers.
- **Why:** The player, a second time: "The hauling of materials is messy with each pet being busy working needs some consideration. players shouldn't have to move materials."
- **Source:** `docs/workstreams/_round8.md`; table in `docs/design/no-carry.md`.

## D-056 One card per place, one menu
- **Date:** 2026-12-13
- **Status:** Accepted; design in `docs/design/menus.md` (round 8)
- **Decision:** The gold button at a building or its keeper always opens that place's one card (who works here, what it makes, what it needs, and the player's few actions as buttons). No contextual verb that changes between see, check and help. One menu, opened one way, holds every page (gear, keepers, plans, ledger, the hearthstone, how to play, settings) in one frame with the same controls. Gear worn and gear that can be made are separate sights.
- **Why:** The player: "The situational items for see pet/check building/help with thing are tricky. seeing what player has gear wise vs what can be crafted is confusing. Have a clean, clear, intuitive menu system."
- **Source:** `docs/workstreams/_round8.md`.

## D-057 The ending thanks the player and points to the Discord
- **Date:** 2026-12-13
- **Status:** Accepted; building (round 8)
- **Decision:** The ending is a finale with a recap of this player's story, a plain thank-you for playing, and one button to the ThunderClap Discord (`https://discord.gg/thunderclap`, a single constant in content; a blank or non-https value hides the button). The link opens only on the player's press; the game itself still makes no request.
- **Why:** The player: "The end needs to feel more satisfying and it can thank people for playing and also route them to thunderclap gaming discord."

## D-058 Stormwatch, built switched off (amends non-negotiable 6)
- **Date:** 2026-12-13
- **Status:** Accepted to build; turning it on is the user's call
- **Decision:** Hearthwild gets the same Stormwatch integration as The Last Rune: game events and Link Discord through the engine entry `@thunderclap-engine/engine/stormwatch`. The only runtime network calls ever allowed are to the Stormwatch hub, and the hub URL is one config constant that ships as `null`: while it is null the game shows no Stormwatch UI and makes no requests, and a test proves it. Turning it on needs the hub to know this game (work in the Stormwatch repo and a deploy to its live data), which only the user does or approves.
- **Why:** The player: "We have a stormwatch integration with the last-rune we should consider for this as well."

## D-059 The menu, the place card, the upgrade row and the hearth HUD
- **Date:** 2026-12-13
- **Status:** Accepted; builds after craft-r7 merges (details D-056; amends D-044 and D-046)
- **Decision:** As `docs/design/menus.md` lays out, with all eleven of its open questions decided as it recommends. One Menu button (Esc, pad Start, a button at the top right on every device) opens one frame: tabs on top, Close at top right, one scrolling body, a foot only for buttons; pages Gear, Hearth, Keepers, Plans, How to play, Settings; Tab and Shift+Tab, LB and RB, or a tap changes page. Pause is the menu. The HUD's Plans and Ledger buttons, B, Tab, pad Select and R3 as openers go (this replaces D-046's Plans on R3). The gold button's word at every place is "Look" and opens that place's one card; holds remain only for gathering and lighting the hearthstone. Every upgrade in the game is one row pattern with five states, and a "Ready now" line answers what can be improved. Gear is two boxes, "You wear" and "Can be made"; a piece may be started from the menu anywhere at home. The hearth HUD has a fixed place for each thing, mirrors for the left hand, drops the pack chip, and a test holds that no two HUD or touch boxes intersect at five sizes with 0 to 6 keepers. The design's own D-057 to D-062 are this entry.
- **Why:** The player: "The situational items for see pet/check building/help with thing are tricky. seeing what player has gear wise vs what can be crafted is confusing. Have a clean, clear, intuitive menu system." "pack contents menu on left side covers working pets details." "overall upgrade clarity is still low menu ise." Measured: one gold button with eleven words; upgrades in four places with four layouts; the pack chip wholly covers a keeper row on right-handed phones at 3, 5 and 6 keepers.
- **Source:** `docs/design/menus.md`, `docs/workstreams/design-r8c.md`.

## D-060 The no-carry rules as built
- **Date:** 2026-12-13
- **Status:** Accepted (rules on `ws/econ-r8`; scenes follow in hearth-r8). Details D-055
- **Decision:** (1) A maker rests when there is plenty: the saw at 40 wood, the still at 6 tonics; resting counts as the day's work. (2) Lumber is 11 a day (was 16); no other rate moves. (3) The Hollow leaves a building cold: the next quarter-day of what it makes is lost, at least 1, never stacking; the building wears frost while cold. (4) Save version 2: goods waiting at buildings, in a keeper's arms or in the pack at home move to the store on load. (5) Eating at home takes from the store and never a keeper's supper; the practice bite is no longer free. (6) `shown(state, thing)` in rules answers what exists yet (D-054). (7) Two milestones move and are accepted: the first tonic comes 0.19 day sooner (it no longer waits to be carried) and the mending bench 1.95 days sooner (nothing gates on it); the other 35 stay within 0.02 day; road lengths and Warden numbers do not move.
- **Why:** D-055's order to retune so pacing holds; measured over five seeds: peak store 126 against 113 before (431 with rates unchanged), no supper missed, nothing lost.
- **Source:** `docs/workstreams/econ-r8.md`.

## D-061 One link out is allowed in the bundle
- **Date:** 2026-12-13
- **Status:** Accepted (details D-057; amends non-negotiable 6's guard)
- **Decision:** `check-dist` allows exactly the https origin of `DISCORD_INVITE_URL` (`content/ending.ts`) to appear in the bundle. It is an anchor the player presses on the closed book, opened in a new tab; the game never requests it, and the ending's e2e asserts that no request leaves. Every other address off the game's origin still fails the build. The user approved the guard change.
- **Why:** The ending's Discord button needs its address in the bundle; the guard forbade all addresses.

## D-062 Warden blows are drawn and timed; Hollows are things to use
- **Date:** 2026-12-13
- **Status:** Accepted (built on `ws/wardens-r8`; answers the sixth playtest)
- **Decision:** (1) Every Warden blow shows its true footprint in frost, a frost clock draining on it, and a frost ring on the Warden's hand; the first time a move comes, one line names its answer and key, and it goes for the fight once answered. Gold on a Warden means only "open, strike now". (2) A Warden's blow that lands on its own Hollow throws the Hollow down for 9 s, opens the guard for 4 s and makes blows land 25% harder ("caught"). (3) Some rounds call a stilled Hollow back, at most twice a fight: no endless respawn. (4) Hollows in Warden fights are tougher and hit softer so they stay on the field to be used; Warden guards rise to keep lengths (means 50–77 s, ceiling 90 s). (5) Sluice's Hollow carries the cold wick in round 3; the Ringwright's rings crack to the ring's own blessing cast in an opening.
- **Why:** "bosses need more telegraphing and interest. The hollows the boss have go down quck maybe think about how to use them more tactically."
- **Source:** `docs/workstreams/wardens-r8.md`. Open: the ring lesson shown to a player (`ws/walls-r8`); guard packs 600 px back from the start; a voice per move.

## D-063 Lanes prove their own work; the PM proves the whole
- **Date:** 2026-12-13
- **Status:** Accepted
- **Decision:** The operating rules in `docs/workstreams/_round8.md`: a lane runs `pnpm check` and only the specs that cover its change; the whole browser suite and the whole-story walker run once, on the merged branch, on a quiet machine; `ws/tests-r8` owns the suite's make and the gate. A tap walk that ends in a wind lane is carried like any standing traveller.
- **Why:** Eight lanes running every suite at once put the machine at load 13, left lanes waiting on their shells, and made tests fail that pass alone.

## D-064 Befriending happens in the Warden's glade
- **Date:** 2026-12-13
- **Status:** Accepted (building on `ws/befriend-r8`); replaces the separate meadow scene of D-036's staging, keeps its rules (D-036, D-040, D-051)
- **Decision:** When a Warden falls there is no scene change: the glade mends where the player stands (blight and frost drain, warm light spreads, the ground turns prettier and safe), a ring of warm light brings the freed creature, and the befriending game is played there with the road's controls. Then home, as before. The meadow scene leaves the flow.
- **Why:** "capturing the pets should probably happen right after the warden. Do a little ring animation or something to spawn the pet and then go through the capture thing there with terrain changing to be prettier ... I feel like the separate state doesn't offer something."

## D-065 Ship when better than live; the tester fixes small things
- **Date:** 2026-12-13
- **Status:** Accepted (amends D-063)
- **Decision:** A version goes live when it is better than what is live and the story can be finished on it; it does not wait for every lane. Lanes run `pnpm check` and at most one spec file. The tester lane runs the whole suite in batches on the merged branch and fixes small failures itself, in tests and in product code.
- **Why:** The fighting kit at home was built in round 6 and asked for a fourth time because it never shipped. "If you are wasting too much time testing then batch testing and have tester resolve small issues."

## D-066 A share card: two generated pictures in `public/`
- **Date:** 2026-12-13
- **Status:** Accepted (amends CLAUDE.md rule 4)
- **Decision:** The page carries Open Graph and Twitter tags, and ships `public/social.jpg` (1200×630) and `public/apple-touch-icon.png` (180×180). Both are painted by `pnpm social` from the game's own drawing code (`games/hearthwild/cover/`), never drawn by hand or downloaded. They are the only image files in the repo. The site's own address may appear in `index.html`, in `meta` and `link` tags only (`scripts/check-dist.mjs`); link previews read it, the game never fetches it.
- **Why:** A pasted link showed no preview. Preview clients need a real image file at an absolute URL; they cannot run the game's code.

## D-067 One garden bed, three levels
- **Date:** 2026-12-13
- **Status:** Accepted (replaces "Garden bed (up to 3)"); save version 3
- **Decision:** There is one garden bed, like every other workshop. It has three levels: level 2 at Hearth level 2 (6 wood, 4 fibre), level 3 at Hearth level 4 (8 wood, 8 stone, 10 fibre); it bears ×1, ×2, ×3.5. On load, a save with two or three beds keeps the first-built bed at the level that bears as much, with waiting goods moved to the store and anything paid above the new ceiling refunded (`rules/hearth/migrate.ts`). "Another {building}" leaves the game.
- **Why:** "why can we make so many gardens?" The repeat was unexplained, three 2×2 beds ate room in a hearth already called cramped, and "build another" overlapped with "upgrade". Berries made over the story stay within two of the old count at each homecoming but one (+6 at the Ringworks; 103 against 101 by the end); the ceiling drops from ×4.5 to ×3.5, which the story never passed.

## D-068 Stormwatch switched on, hidden on the hub
- **Date:** 2026-12-14
- **Status:** Accepted (completes D-058; amends non-negotiable 6)
- **Decision:** `STORMWATCH_HUB_URL` is `https://opulent-cat-636.convex.site`. The build reports the six milestones and offers Link Discord in Settings. On the hub, Hearthwild is registered at stage `staging`: it takes events and grants (the Hearthstone Lantern for an ending, the Hearthkeeper's Cloak with all six keepers home, five achievements, XP), but no Stormwatch list, page or command shows the game until the user moves it to `live`. The kill switch is unchanged: set the URL back to `null` and publish.
- **Why:** The user: get the game integrations live, enabled but hidden until they choose to show them.

## D-069 Link Discord on the title
- **Date:** 2026-12-14
- **Status:** Accepted (builds on D-068)
- **Decision:** While Stormwatch is on, the title menu ends with a Link Discord button (the same "Link Discord?" ask as Settings). Once linked it reads "Linked as X" and opens Settings, where Unlink is. As in The Last Rune (its D-055).
- **Why:** The user could not find Discord sync: in Settings only, it was out of sight.
