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

## Log

### What landed
- Copy: `content/lines/story.ts`, `tutorial.ts`, `ui.ts` and `story-tutorial-ui.test.ts` (17 tests).
- Audio: `audio/synth.ts` (pure synthesis and measuring), `theory.ts` (notes, scales, the home tune), `bank.ts` (every sound's recipe), `moods.ts` (nine moods, `planBar`), `music.ts` (the director), `mixdown.ts` (offline mix for loudness tests), `index.ts` (`createGameAudio`), each with tests (137 tests).
- Dev scene: `scenes/_dev/audio-scene.ts` (`createAudioScene`) and its test (7 tests).
- Gate: `pnpm check` passes (7 test files, 161 tests); `pnpm build` passes.

### Line-id namespaces
- `STORY` (`StoryLineId`): `story.prologue.*`, `story.part.*`, `story.chapter.<region>.*`, `story.turn.<region>.*`, `story.warden.<region>.{before,after}`, `story.ringworks.*`, `story.ringwright.*`, `story.ending.{choice,warm,cold}.*`, `story.credits.*`.
- `TUTORIAL`: `tutorial.objective.*`, `tutorial.prompt.*`, `tutorial.note.*`, `tutorial.progress.count`, `tutorial.howto.*`.
- `UI`: `ui.title.*`, `ui.common.*`, `ui.pause.*`, `ui.settings.*`, `ui.hud.*`, `ui.fall.*`, `ui.stage.*`, `ui.hearth.*`, `ui.hearthstone.*`, `ui.plans.*`, `ui.ledger.*`, `ui.store.*`, `ui.forge.*`, `ui.map.*`, `ui.homecoming.*`, `ui.befriend.*`, `ui.element.*`, `ui.keeper.<id>.*`, `ui.blessing.<id>.*`, `ui.tier.*`, `ui.region.<id|ringworks>.*`, `ui.warden.<id|ringworks>.*`.
- Other exports: `STORY_PARAMS`, `StoryPage`, `STORY_SEQUENCES`, `chapterSequence`, `turnSequence`, `wardenLines`; `TutorialAction`, `TUTORIAL_KEYS`, `HOWTO_CONTROLS`, `CHIP_MAX = 60`, `PROMPT_MAX = 90`; lookups such as `keeperName`, plus `paramsOf` and `fmt` (from `ui.ts`).

### Plate ids assumed (`PLATE_IDS` in `story.ts`)
`ringwright`, `hollow`, `hearthDusk`, `hearthAtWork`, `road`, `region.<id>` for each of the six regions, `wardenAndHollow`, `ringReturned`, `mendingBench`, `ringworks`, `lastPage`, `endingWake`, `endingValley`, `homeAgain`, `endingCold`.

### Audio names
- Game sfx (`GAME_SFX`, sfx bus): `strike1`, `strike2`, `strike3`, `sidestep`, `hurt`, `fall`, `eat`, `tonic`, `hit`, `broken`, `lightReturned`, `telegraph`, `telegraphLand`, `stageClear`, `wardenFreed`, `buildKnock`, `buildDone`, `gather`, `haulDrop`, `supper`, `lampsOn`, `rankUp`, `trustUp`, `trustDown`, `startle`, `befriended`.
- Blessings (the `BlessingId`s, sfx bus): `galeStep`, `rootSnare`, `tideWall`, `stoneSkin`, `kilnBreath`, `chainSpark`.
- Interface (`UI_SFX`, ui bus): `pageTurn`, `chip`, `confirm`, `deny`, `move`.
- `SFX_NAMES` / `SfxName` = the three lists above (37 names).
- Loops (`LOOP_NAMES`, sfx bus): `hearthCrackle`, `blightWind` (ambience), `trustHum`.
- Moods (`MOODS` / `Mood`): `title`, `hearthDay`, `hearthNight`, `blight`, `warden`, `meadow`, `finale`, `endingWarm`, `endingCold`.
- Internal to the music: beds `bedWarm`, `bedCold`, `bedAir`; note samples `note.<pluck|bell|glass|thump|knock>.<midi>`.
- Added beyond the C8 list: `tonic`, `stageClear`, `wardenFreed`, `rankUp`, `buildDone`, `sidestep`, `move`.

### Contracts exposed
```ts
// games/hearthwild/audio/index.ts
interface AudioHost { readonly audio: AudioEngine }   // the engine ctx satisfies this
interface SfxOptions { gain?: number; pan?: number; delay?: number; rate?: number; seconds?: number }
interface TrustHum { set(trust: number): void; startle(): void; stop(fade?: number): void }
interface GameAudio {
  sfx(name: SfxName, opts?: SfxOptions): Voice;
  music(mood: Mood | null, opts?: { fade?: number }): void;   // cross-fade; null = silence
  setMood(mood: Mood | null, opts?: { fade?: number }): void; // same as music
  readonly mood: Mood | null;
  ambience(name: 'hearthCrackle' | 'blightWind' | null, opts?: { fade?: number; gain?: number }): void;
  trustHum(): TrustHum;
  prepare(): Promise<void>;
  readonly ready: boolean;
  dispose(): void;
}
interface GameAudioOptions { seed?: number; autoPrepare?: boolean; musicTimer?: boolean }
function createGameAudio(host: AudioHost, opts?: GameAudioOptions): GameAudio;
const TELEGRAPH_SECONDS = 0.9;

// games/hearthwild/scenes/_dev/audio-scene.ts
function createAudioScene<C extends AudioHost>(ctx: C, opts?: { audio?: GameAudio }): Scene<C, Frame>;
```
- Telegraph: `audio.sfx('telegraph', { seconds: windUp })`, then `audio.sfx('telegraphLand')` when the blow lands (or with `{ delay: windUp }`). Keep the voice and call `voice.stop(0.05)` if the attack is cancelled.
- Trust ring: `const hum = audio.trustHum(); hum.set(trust01); hum.startle(); hum.stop()`.
- Volumes: nothing extra. Sounds play on the engine's `music`, `sfx` and `ui` buses, so `ctx.audio.setVolume(bus, v)` and the engine settings drive them.
- Unlock: the engine's own. One-shots are dropped while locked; music and loops start when it unlocks.

### How to open the audio scene
The shell routes it: `?scene=audio` in DEV should push `createAudioScene(ctx)` (pass `{ audio: ctx.<game audio> }` to reuse the game's instance). It is a plain DOM page over the canvas: a button per sfx and mood, telegraph with a wind-up slider, ambience, trust hum, bus sliders and a master peak meter. In DEV it sets `window.__hwAudio` (`{ audio, engine, peak(), resetPeak() }`) for e2e. Until the shell routes it, a three-line local entry that calls `createAudioScene({ audio: new AudioEngine() }).enter()` and unlocks on a pointer event works (that is how it was checked; not committed).

### How it was verified (nobody listened)
- Every sound is rendered in Node by the tests and measured: finite, peak at its set level, sfx and ui at or under 0.5 (−6 dBFS), no DC, one-shots start and end at zero, loops' seam step and seam slope no larger than inside the loop, deterministic.
- Each mood is mixed offline for 32 bars: peaks under −9 dBFS and under the median sfx level, RMS under −24 dBFS. Measured at 48 bars: peaks −10.9 to −16.8 dBFS, RMS −26 to −31 dBFS.
- Music variety: over 12 minutes at least 90% of eight-bar phrases are distinct in every mood; the tune is never absent two phrases running; all notes stay in scale; samples are never bent more than a fourth.
- Real browser (headless Chromium via Playwright, local uncommitted route on port 5437): all 60 sounds built in about 2 s, no console errors, every button played, master peaks at default volumes: sfx −9 to −25 dBFS, moods −22 to −28 dBFS, loud pile-up (warden music + crackle + five sfx at once) −8 to −13 dBFS. The scene removes its page and handle on exit.

### Decisions
- Sounds are synthesised as plain `Float32Array`s in pure TypeScript and handed to the engine as buffers, so the same code runs in Node and can be measured by tests.
- Music is one bed loop per mood plus notes planned bar by bar by a pure function (`planBar(mood, bar, seed)`), scheduled about 0.6 s ahead. One eight-bar home tune (D pentatonic, 3/4); cold moods play the same degrees in the minor pentatonic on glass, detuned and sparse; `endingCold` stops before the tune comes home.
- Sounds that repeat get a small random pitch change per play; tuned sounds do not.
- The telegraph is stretched by playback rate (0.5x to 2x), so a longer wind-up is also lower in pitch.

### Open issues
- Nobody has listened to it. Levels and cleanliness are measured; taste (harshness, whether the tune is pleasant) is not. Music may be on the quiet side at the engine's default bus volumes.
- In one browser run the meter read exact silence for `endingCold` after a burst of other clicks; two later runs, including an attempt to repeat that sequence, read −26 dBFS as expected. Not explained; worth a listen.
- The page meter polls a 43 ms window, so it can miss sounds shorter than that (`chip`, `move` read low or not at all in the browser run; their buffers are checked by the tests).
- Building all sounds costs about 1 to 2 s of main-thread work at start-up, in slices of one sound (largest about 230 ms, a music bed). `await audio.prepare()` behind the title page if a hitch matters.
- `import.meta.env.DEV` is false under a shell with `NODE_ENV=production`, even for `vite` dev and Vitest; the scene test allows for both.
- `TutorialAction` names (`move`, `interact`, `strike`, `sidestep`, `eat`, `blessing`, `ledger`, `build`, `confirm`, `pause`) are guesses at the shell's input action names.
- The pitch says the Ringwright's oldest companion died, yet its Hollow is met at the ending; the copy keeps the pitch's words.

### Requests
- Shell: C6 puts the game audio at `ctx.audio`, but the engine ctx already has `audio: AudioEngine` there. Suggest the shell keeps the engine's and names the game audio differently (for example `ctx.sound`); `createGameAudio` only needs `{ audio: AudioEngine }`.
- Shell: route `?scene=audio` (DEV only) to `createAudioScene(ctx)`; re-export `STORY`, `TUTORIAL`, `UI` from `content/lines/index.ts`.
- Combat/hearth copy owners: Warden and Ringwright lines live in `story.warden.*` and `story.ringwright.*`; resource, building, job and state names were left to `hearth.ts`.
