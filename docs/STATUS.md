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
| hearth-scene | 2 | ws/hearth-scene | 🏃 |
| expedition-scene | 2 | ws/expedition-scene | ✅ merged: combat scene, HUD, Wardens, Ringworks, befriending meadow, dev `?bot=1`; 745 unit / 47 e2e. Feel, gamepad and frame rate unverified |
| journey | 2 | ws/journey | ✅ merged: run banking (C9), map, homecoming, ending, chapters in the flow; 721 unit / 36 e2e |
| plates | 2 | ws/plates | ✅ merged: 23 story plates, live title cover, atlas 186 → 75 MB (+3–16 MB on demand), parallax; 745 unit / 36 e2e |

## Notes
- Expedition follow-ups (wave 3): the traveller draws as a flat gold silhouette in the Warden/Ringworks intro shots (check the flash tint); Warden stage is labelled "Glade 3 of 3"; empty guard bar stays after the ring breaks; the walk-home confirm is a monkeypatch of `flow.retreat` in `run-seam.ts` (move into the pause panel/flow); meadow does not charge berries; first trip shows no blessing slots. journey/story e2e pass fights through `__hw.flow` on the dev server; a real full-run bot spec is still owed.
- Art after plates: big figures (`hollow.<keeper>`, `warden.<element>`, `ringwright`) are lazy: scenes call `ctx.art.stage.prepare([...])` while loading or the figure misses its first frame. Worst case ~108 MB with several big figures on stage. Softer ink above 1080p. The six region plates share one composition (wave 3: vary them).
- After plates lands: switch the map to the numeral-free plate, put `storyPlate` behind story/ending pages, recheck the title cover behind the menu. Hearth scene should offer `flow.turnBackPage()` after an ending. `Backspace` as cancel on the map is DOM-handled (engine buttonKeys lacks it).
- Balance to revisit in wave 3 with a person at the keys: Warden Gale's dash is ~27 of High Draught's 59% lantern loss; Shalefall glade 2 is soft; late berry glut (~160); pack level 2 is never worth making; a careless hearth makes the finale tight.
- This machine exports `NODE_ENV=production`: run `NODE_ENV=development pnpm dev` for dev routes.
- Open from shell: gamepad paths untested on a real pad; Linux e2e flags unverified; volume sliders lack a readout (wave 3 polish).
- Ringworks has 2 stages in combat content; `rules/progress.ts` assumes 3 everywhere (`STAGES_PER_DESTINATION`). Journey (wave 2) makes it per destination.
- The flow only plays `prologue`, `mend`, `keep`; chapter/turn/ringworks/credits sequences exist in `content/lines/story.ts` and are wired by journey (wave 2).
