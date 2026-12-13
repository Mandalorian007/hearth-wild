# Status

_Updated by the PM._

**Now:** M2 — wave 1 merged; wave 2 (scenes) and economy running.

| Workstream | Wave | Branch | State |
|---|---|---|---|
| scaffold + docs | 0 | main | ✅ |
| art | 1 | ws/art | ✅ merged: 876 frames, Stage + light pass; fps unverified on a real display, atlas ~200 MB |
| rules-hearth | 1 | ws/rules-hearth | ✅ merged: 172 tests; balance against assumed loot only |
| economy | 1.5 | ws/economy | ✅ merged: one yield table, `kitFromHearth`, campaign test (lantern loss 42–66% per expedition, no falls, 24 seeds; bot-measured) |
| rules-combat | 1 | ws/rules-combat | ✅ merged: bot wins all 20 stages on seeds 1–8; balance is bot-only (flame left high, light 7–29 per stage), loot/kit tables to align with hearth costs |
| shell | 1 | ws/shell | ✅ merged (`a5d99f7`): 42 unit, 29 e2e; fonts bundled after (D-011) |
| story-audio | 1 | ws/story-audio | ✅ merged and wired (lines registry, story reader pages, typed `ctx.sfx`/`ctx.music`, `?scene=audio`); audio is measured, not yet listened to |
| hearth-scene | 2 | ws/hearth-scene | ✅ merged: hearth scene with the playable first visit, building, jobs, hearthstone, rest; 761 unit / 49 e2e. Gamepad and frame rate unverified |
| shell-docs | 3 | ws/shell-docs | ✅ merged: screens read cold at 720p/1080p and 150% text, how to play matches bindings, six distinct region plates, audio mix measured, stubs removed, README + how-to-play; 762 unit / 61 e2e. Pad-only menus, audio by ear unverified |
| hearth-polish | 3 | ws/hearth-polish | ✅ merged: news queue, keepers step aside, night Hollow objective, pad plans (simulated pad), gear panel fits, juice. Real pad unverified |
| expedition-polish | 3 | ws/expedition-polish | ✅ merged: first-fight lessons, frost telegraphs, four slots always shown, freed glades warm, low-flame state, meadow berries shown, allocations cut (0.4 ms update+render at the busiest stage, headless). Real pad and integrated GPU unverified |
| playtest | 3 | ws/playtest | ✅ merged: full-story e2e through the real scenes, economy pass (`docs/design/balance.md`), meadow berries charged to the pack. |
| journey-truth | feedback 1 | ws/journey-truth | ✅ merged: homecoming/map/story/befriend/title wording and day counts agree, one Enter sets out, warm blessing icons, befriend plate waits for the player. Open from it (PM, after playtest hands back game/ and rules/): `suggest()` nest before slot; drop `home.nobody` when a keeper arrives; `finishBefriend({berriesSpent})` charges the pack and sets `chargesMeadowBerries`; title art anvil crosses the frame (art/cover.ts); release label with a version; prologue page 3 plate is still a night scene |
| combat-feel / hearth-loop / touch | feedback 1 | ws/<name> | ✅ merged 2026-12-12 (D-016 to D-018). Agent-verified only: nothing played on a real phone, by gamepad, or by a person. Open requests are in each log under "Requests". |
| expedition-scene | 2 | ws/expedition-scene | ✅ merged: combat scene, HUD, Wardens, Ringworks, befriending meadow, dev `?bot=1`; 745 unit / 47 e2e. Feel, gamepad and frame rate unverified |
| journey | 2 | ws/journey | ✅ merged: run banking (C9), map, homecoming, ending, chapters in the flow; 721 unit / 36 e2e |
| plates | 2 | ws/plates | ✅ merged: 23 story plates, live title cover, atlas 186 → 75 MB (+3–16 MB on demand), parallax; 745 unit / 36 e2e |

## Notes
- Cold first-time-player review of the live build (2026-12-12, headless, keys and mouse only; reached day 7, Twigjack home, ~27 min, 3 falls, no crash). Fight and hearth findings were sent to combat-feel and hearth-loop. Left for the next round (shell/befriend/art, PM to assign): homecoming says a keeper came home and also "No keeper lives here yet"; homecoming next step disagrees with the hearth goal; day counts disagree (map "two days", homecoming "One day away", counter +2); "When you come home" as the title after a fall; map needs a second Enter after an arrow key; story page 3 says dusk but the hearth opens in daylight; Gale Step icon is frost-coloured (a blessing must be warm); befriend success plate is replaced in under a second; build hash and a cut-off shape on the title screen; hero much larger in glades than at home.
- After playtest merges (PM): `finishBefriend({berriesSpent})` must charge the pack; add pad button 3 to `build` in `game/actions.ts`; pause panel should own the walk-home question (then delete `guardRetreat`); `hint.spitter` belongs in Greenwake 1; rules `buildingOf`/`waitingTotal` allocate per frame; expedition/befriend import art statically (lazy chunk lost); a dedicated low-flame sound; first Hollow can show a berry prompt beside the strike hint.
- From shell-docs (open): `EXPECTED_KIT` import in `scenes/expedition/run-seam.ts` is undefined (expedition-polish's file); `stub()` helper unused; expedition hint chips clip at 150% text; Warden-and-Hollow turn plates still share one composition; biome schema 2.6.4 vs CLI 2.6.11; no pad binding for plans.
- Live: https://mandalorian007.github.io/hearth-wild/ (Pages deploys on every push to main). Before each push: scan the diff for secrets and personal data. Live site checked in a WebGPU browser: boots, no console errors, no outside requests, dev hook absent.
- Hearth follow-ups (wave 3): no pad binding for `build`; toasts can cover a panel title at 720p; idle keepers stand over the traveller; `tutorial.objective.openPlans` names Twigjack; gear panel scrolls at 720p; night Hollow not yet seen in a screenshot; static art import removed the lazy chunk. After an ending the road sign offers `flow.turnBackPage()`. Shell specs skip the first visit through `__hw.flow` on the dev server; hearth.spec.ts plays it by hand.
- Expedition follow-ups (wave 3): the walk-home confirm is a monkeypatch of `flow.retreat` in `run-seam.ts` (move into the pause panel/flow); meadow does not charge berries; first trip shows no blessing slots. journey/story e2e pass fights through `__hw.flow` on the dev server; a real full-run bot spec is still owed.
- Art after plates: big figures (`hollow.<keeper>`, `warden.<element>`, `ringwright`) are lazy: scenes call `ctx.art.stage.prepare([...])` while loading or the figure misses its first frame. Worst case ~108 MB with several big figures on stage. Softer ink above 1080p. The six region plates share one composition (wave 3: vary them).
- After plates lands: switch the map to the numeral-free plate, put `storyPlate` behind story/ending pages, recheck the title cover behind the menu. Hearth scene should offer `flow.turnBackPage()` after an ending. `Backspace` as cancel on the map is DOM-handled (engine buttonKeys lacks it).
- Balance to revisit in wave 3 with a person at the keys: Warden Gale's dash is ~27 of High Draught's 59% lantern loss; Shalefall glade 2 is soft; late berry glut (~160); pack level 2 is never worth making; a careless hearth makes the finale tight.
- This machine exports `NODE_ENV=production`: run `NODE_ENV=development pnpm dev` for dev routes.
- Open from shell: gamepad paths untested on a real pad; Linux e2e flags unverified; volume sliders lack a readout (wave 3 polish).
- Ringworks has 2 stages in combat content; `rules/progress.ts` assumes 3 everywhere (`STAGES_PER_DESTINATION`). Journey (wave 2) makes it per destination.
- The flow only plays `prologue`, `mend`, `keep`; chapter/turn/ringworks/credits sequences exist in `content/lines/story.ts` and are wired by journey (wave 2).
