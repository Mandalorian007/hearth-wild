# Decisions

ADR-lite. Newest at the bottom. A decision that contradicts the pitch must say why.

| ID | Date | Decision | Why |
|---|---|---|---|
| D-001 | 2026-12-12 | The pitch artifact is canonical. It is stored verbatim (`design/pitch-demo.html`) and transcribed (`design/pitch.md`). | User: it "communicates the core primitives and design… the framing, style, lore, design and core tactics". |
| D-002 | 2026-12-12 | Stack and repo shape mirror last-rune: one package, `games/hearthwild/{rules,content,game,art,scenes,ui,audio}`, ThunderClap engine from npm (`^2.2.1`), pnpm, TS strict, Vite, Vitest, Playwright, Biome, boundary check. | User direction: take architecture guidance from last-rune and use the ThunderClap engine. npm (not a local link) so CI and Pages build anywhere. |
| D-003 | 2026-12-12 | Rendering: the artifact's Canvas2D painters are ported and **baked at boot into sprite atlases** (3 "boil" variants each), drawn as engine sprites y-sorted on a painted backdrop, then a **light-map pass** (ambient gradient + warm/cold radial lights, multiplied over the scene) with emissive glows through the engine's bloom, grain and vignette. | Keeps the exact picture-book look and the warm/cold light rule while running on the engine's batched WebGPU path at 60 fps. |
| D-004 | 2026-12-12 | All art and audio procedural; no asset files. Fonts: bundled OFL files or fallback stacks, never fetched from a third party at runtime. | The artifact is already procedural; public static site with no external calls. |
| D-005 | 2026-12-12 | v1 targets desktop: keyboard + mouse and gamepad. Touch/phone layout is parked. | Action combat needs real controls; scope for a polished first build. |
| D-006 | 2026-12-12 | No live base-defence combat in v1. Night Hollows "test the light" as a visible/reportable sim outcome with small stakes. | Pitch: keepers never fight; "a Hollow tested the lamps and turned back". Keeps home calm (pillar 3). |
| D-007 | 2026-12-12 | Nobody dies. Wardens' rings break and they kneel; Hollows are "broken" and release light; the traveller's lantern gutters and they wake at the hearth. | Picture-book tone; the pitch's theme is mending. |
| D-008 | 2026-12-12 | Two endings chosen in play: mend the Ringwright's companion (warm) or keep the ember as a seventh ring (cold), with the option to turn back the page. | Pitch: "What you do with it is the ending." |
| D-009 | 2026-12-12 | Blessing slots: 1 with the first keeper, then Hearth rank 2 / 4 / 6. | Pitch ch. 8 shows slots unopened at Rank 4 and Rank 6; ch. 10 ties the third slot to Shalefall. |
| D-010 | 2026-12-12 | Delivery: GitHub Pages from `main` via Actions (`pages.yml`), public repo `hearth-wild`. Commits use the GitHub noreply identity. | User: "Github pages will be for delivery". No personal email in a public history. |
| D-011 | 2026-12-12 | Fonts are bundled from `@fontsource/im-fell-english` and `@fontsource/alegreya-sans` (SIL OFL 1.1, latin subset, imported in `ui/fonts.ts`); Vite emits the files into `dist/`. | The book must look the same on every machine (D-004); the shell agent could not fetch font files, and npm packages keep the build reproducible with no runtime third-party call. |
| D-012 | 2026-12-12 | The lantern staff has three steps (Bound, Forge-lit I, Forge-lit II), not four. Combat yields live in one table (`content/regions.ts` `REGION_NODES`); the kit for the road is derived from the hearth (`rules/kit.ts` `kitFromHearth`); `rules/campaign.test.ts` plays the whole book (bot loot → hearth → next kit) and holds lantern loss per expedition to 35–70% with no falls for a cared-for hearth. | The forge only comes home after the Cinder Steps, so a fourth step could never be finished. One source of truth stops combat and hearth numbers drifting apart. |
| D-013 | 2026-12-12 | The mending bench: while one stands, a blessing dimmed by hunger or a rough night is whole again at dawn (pace and learning stay halved). Stone Skin's cooldown starts when the shell cracks or fades. | The bench had no effect; this gives the last building a plain use that fits "mending". Permanent Stone Skin made late stages trivial. |

## D-014 Large text keeps the action on the page
At 130% text and up, How to play drops its three place notes so the rule, the controls and Close stay on one page; the homecoming report shows at most six lines (three at large text) then "And n more", so "what to do next" never scrolls away.

## D-015 Hearth polish rules (wave 3)
At the hearth, pad Y opens plans (eating has no use there, so its pad button is freed). Scene news shows one line at a time and never over a panel; news raised inside a panel is a status line in that panel. When a night Hollow stands at the edge of the light it takes over the objective chip until it is broken or leaves.

