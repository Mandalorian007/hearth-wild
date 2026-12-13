# Workstream: story-audio (wave 1)

**Branch:** `ws/story-audio` · **Owns:** `games/hearthwild/content/lines/{story,tutorial,ui}.ts` (+ tests), `games/hearthwild/audio/**`, `games/hearthwild/scenes/_dev/audio*`.
**Contracts:** C7 (copy modules), C8 (audio).

## Goal
The book's voice and its sound. All player-facing story and teaching copy in the pitch's warm, plain, short-sentence voice; and a fully synthesised soundscape where warm sounds are home and cold sounds are harm.

## Deliver — copy
Write as typed data: `export const STORY = { 'id': 'text with {params}' } as const` style maps (the shell owns `content/lines/index.ts` with `line(id, params)`; until it lands, export plain maps and a local `fmt(text, params)` helper).
1. `story.ts`: the prologue (3 short pages built from pitch ch. 1–2 and the lore notes), a chapter intertitle page before each region (name, element, Warden, one or two sentences) and after each homecoming where the story turns (pitch ch. 10's three parts and their beats), the Ringworks approach, both endings (D-008) and credits text (engine: ThunderClap; "a picture book by the hearth"; no personal names), page plates referenced by id (list the plate ids you assume so art/journey can map them).
2. `tutorial.ts`: every objective chip and prompt in game-design §6's beat sheet, written to be understood by someone who has read nothing: one idea each, verb first, with `{key}` placeholders for glyphs. Include the how-to-play page copy and the one-rule line.
3. `ui.ts`: labels for menus, settings, panels (ledger column heads, plans, hearthstone/blessings, store/pack, forge, map, homecoming header "When you come home"), keeper character blurbs and blessing one-liners straight from pitch ch. 5, region names/blurbs from ch. 10.
4. Tests: no empty strings, all `{params}` documented, length limits for chips (≤ 60 chars) and prompts, no jargon list (e.g. "HP", "cooldown", "buff", "aggro" must not appear), sentence case.
Voice rules: second person, present tense, concrete nouns from the pitch (hearth, keeper, lantern, flame, ember, ring, Hollow, Warden, blessing, light). Kind, never cute. The Wardens and the Ringwright are sad, not evil.

## Deliver — audio (C8)
Study the engine's audio module (`~/repos/thunderclap-engine/src/audio/README.md`, `docs/guide/` if there is an audio guide, how last-rune builds its sounds and music under `games/last-rune/audio/`). Everything synthesised; no files.
1. `createGameAudio(ctx)` → typed `sfx(name, opts?)` and `music(mood)` (cross-fades), per the C8 list; buses (music, sfx, ui) wired to the engine mixer so the shell's settings can set volumes; unlock on first input handled per the engine's pattern.
2. Sound design: warm = soft plucks, wooden knocks, hearth crackle, low bells; cold = glassy, breathy, detuned. Each blessing has an element voice (wind whoosh, leaf creak-snap, water swell, stone knock, fire roar, spark crackle-zip). Telegraphs have a rising cold tone that resolves when the hit lands. The trust ring hum rises with trust and drops on a startle.
3. Music: short generative loops per mood (title, hearthDay, hearthNight, blight, warden, meadow, finale, endingWarm, endingCold): a simple lullaby-like home theme (pentatonic, slow) that the other moods vary (blight = same motif, minor/detuned, sparse). Must loop without clicks and stay pleasant for 10+ minutes.
4. A dev scene (`?scene=audio`, DEV only; export `createAudioScene(ctx)` for the shell to route) with a button per sfx and mood.
5. Tests: the name lists are exhaustive and every name has a recipe; pure parts (note/scale helpers, scheduling maths) unit-tested.

## Done when
`pnpm check` + `pnpm build` pass; the log lists every line-id namespace and every audio name, the plate ids assumed, and how to open the audio scene. Listen to your own mix for harshness and loudness balance (sfx should sit under −6 dBFS peaks; music quieter than sfx).
