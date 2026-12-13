# moment-r7

Lane of `_round7.md`. The player said: "There is no animation or hell yeah effect when you get
something." This lane builds the one shared "you got something" moment as a standalone piece.
Nothing calls it yet outside its dev room: the craft, space and Warden lanes wire it in, one line
each (section 3). Branch `ws/moment-r7`, from `main` at b1788b6.

New files: `ui/moment.ts`, `ui/moment.test.ts`, `ui/moment-styles.ts`, `art/moment.ts`,
`content/lines/moment.ts`, `scenes/_dev/moment-scene.ts`, `tests/e2e/moment.spec.ts`, this log.
Existing files touched (appends only): `audio/bank.ts`, `audio/levels.ts`, `main.ts` (section 6).

## 1. The call

```ts
import { showMoment } from '@game/ui/moment';

await showMoment(ctx, {
  kind,      // 'gear' | 'blessing' | 'keeper' | 'building' | 'hearth' | 'warden'
  title,     // the thing's name, as the player knows it
  picture,   // an art icon id ('keeper:twigjack'), a painted canvas, or (g, size) => void
  changes,   // up to 3: 'Opens the fens road' or { text: 'Strike hits for {n}', from: 10, to: 14 }
  size,      // 'small' | 'medium' | 'large'; default by kind
  pause,     // medium and large: the world stands still behind it (default true)
  sound,     // default by size; an SfxName to replace it; null for none
});
```

The promise resolves when that moment is gone from the screen (let go, timed out if small, or
cleared). Also exported: `momentShowing(ctx)` (the size on screen, or null), `momentCount(ctx)`,
`clearMoments(ctx)` (drop the one showing and all waiting; call it when a scene exits),
`SIZE_OF`, `GUARD_MS`, `SMALL_MS`, `MAX_CHANGES`.

- **Sizes by kind** (`SIZE_OF`): building small; gear medium; blessing, keeper, hearth and warden
  large. Pass `size: 'medium'` for the first building of its kind.
- **Small** is a paper chip at the top centre (under the objective, placed with
  `ui/toast-place.ts`): `role="status"`, `pointer-events: none`, no button, no key listener, no
  focus change, never blocks input, never pauses. It stays 2.6 s. It shows the first change only.
- **Medium and large** own the screen. With `pause` on (default) the moment is a modal on the
  panel stack, so scenes freeze and the touch controls hide exactly as under a panel. With
  `pause: false` the scene runs on and only `ctx.input.blocked` is held (restored when the moment
  has gone, so the press that lets go is not also a Strike); the touch layer is hidden by CSS.
- **The guard.** For the first 700 ms nothing lets it go: the button is disabled and hidden, keys
  are swallowed, a tap is ignored. A key held from before (auto-repeat), a finger that went down
  before the guard fell, and a pad button held through it do not count afterwards either: it takes
  a new press. Then: the button, Enter, Space, E, Escape, Backspace, pad A or B, or a tap
  anywhere.
- **The queue.** One at a time, in the order asked. A second moment waits; it makes no sound
  until its turn.
- **Change lines.** `{n}` is where the new number goes; the old one is said after ("Strike hits
  for 14, was 10"). Whole numbers count up from old to new; the full sentence is in the DOM from
  the first frame for screen readers. Leave `from` out for something new. More than 3 are dropped
  (with a dev-build warning), because 3 is what fits a phone at 150% text.
- **The picture.** An id goes to `ctx.art.icon(id, 384)`. With no picture, no art module, or a
  draw function that throws, a gold four-point spark stands in.
- **Gold only.** Nothing in the moment's own styles or art is frost. The caller's picture is the
  one thing that could bring frost in: see the Warden call below.

## 2. Storyboard

Large (times from the moment appearing; medium is the same, 100 ms earlier from the burst on, with
a smaller picture and 72% of the mote spread):

| ms | What |
| --- | --- |
| 0 | The hush: a warm dark scrim fades in over 200 ms. `gotLarge` starts; its first note is a low bell at 200 ms. |
| 220 | The burst: a gold glow (700 ms), a ring going out (720 ms), rays popping open (640 ms, then turning slowly), 14 motes flying out (900 ms each, staggered, then twinkling). |
| 280 | The picture rises from below and small, overshoots and settles (560 ms, down by 840). |
| 580 | The kind ("New gear") comes up, 300 ms. |
| 660 | The name comes up in the title face, 360 ms. |
| 820 | Change lines come up, 130 ms apart. |
| 980 | Each number counts old to new over 520 ms (130 ms apart). |
| 700 | The guard falls: the button fades in (220 ms) and takes focus. |
| let go | `confirm` sound, 160 ms fade, gone; the next in the queue starts. |

Small: the chip drops in (340 ms) with a small glow behind its picture, holds, and fades (300 ms)
at 2.6 s. `gotSmall`.

Less motion (`ctx.settings.reducedMotion`, which is the player's setting or else the system's
`prefers-reduced-motion`): one 200 ms fade. No burst, ring, rays, motes, rise or counting; those
nodes are not created. The guard and the sound are unchanged.

Motion is CSS only. The one thing that runs per frame is a gamepad poll while a medium or large
moment is up; it allocates nothing of its own. When a moment ends its key listener, frame loop,
timers, nodes and the mark on the overlay root are removed (held by a unit test).

### Sound

No existing sound fitted three sizes of one thing, so there is one new motif at three sizes in
`audio/bank.ts`, the same rising D major pluck: `gotSmall` (two notes), `gotMedium` (three and a
bell), `gotLarge` (a low bell, the three, three more a step higher, two bells, a long room).
Levels (`audio/levels.ts`): `gotMedium` −14.2 and `gotLarge` −14.4 LUFS as `event`; `gotSmall`
as `cue`.

## 3. The exact call for each caller

Names come from `content/lines/hearth.ts` (`GEAR_NAMES`, `KEEPER_NAMES`, `BLESSING_NAMES`,
`BUILDING_NAMES`). The change lines are the caller's copy and belong in `content/lines/`; the
ones below are examples of the shape. Where a moment replaces a toast and a sound the scene plays
today (`buildDone`, `rankUp`, `befriended`, `wardenFreed`), drop the old sound at that point or
pass `sound: null`, so two fanfares do not play at once.

**The bench hands over finished gear** (hearth scene, `gearFinished`, today `buildDone` + toast):

```ts
void showMoment(ctx, { kind: 'gear', title: GEAR_NAMES[e.gear][e.level], picture: paintGear, changes: [{ text: 'Strike hits for {n}', from: before, to: after }] });
```

There is no gear icon in the art module: pass a draw function `(g, size) => void`, or leave
`picture` out for the spark (Requests).

**A blessing won:**

```ts
await showMoment(ctx, { kind: 'blessing', title: BLESSING_NAMES[id], picture: `blessing:${id}`, changes: [line('...what it does...')] });
```

**A keeper comes home** (befriend or expedition scene, today `befriended`):

```ts
await showMoment(ctx, { kind: 'keeper', title: KEEPER_NAMES[id], picture: `keeper:${id}`, changes: [line('...what they do at the hearth...')] });
```

**A building is done** (hearth scene, `built` and `upgraded`, today `buildDone` + toast). Small,
so it never interrupts work; medium for the first of its kind:

```ts
void showMoment(ctx, { kind: 'building', title: BUILDING_NAMES[e.kind], picture: `building:${e.kind}`, size: first ? 'medium' : 'small', changes: [line('...what it is for...')] });
```

**The hearth gains a level** (hearth scene, `rankRose`, today `rankUp` + toast):

```ts
void showMoment(ctx, { kind: 'hearth', title: line('hearthScene.toast.level', { rank: e.rank }), picture: 'sprite:hearth', pause: false, changes: [{ text: 'The warm circle is {n} steps wide', from: oldSteps, to: newSteps }, { text: 'Room for {n} keepers', from: oldSlots, to: newSlots }] });
```

`pause: false` if the circle should be seen growing behind it; leave it out to freeze the scene.

**A Warden freed** (expedition scene, today `wardenFreed`):

```ts
await showMoment(ctx, { kind: 'warden', title: line(`warden.${key}.name`), picture: `sprite:warden.${element}/broken`, sound: 'wardenFreed', changes: [line('...the region is warm again...'), { text: 'Wardens freed: {n} of 6', from: freed - 1, to: freed }] });
```

Use the `broken` pose: its ring is grey and cracked. The other poses paint the ring and the eyes
in frost, which must not appear in a moment. `sound: 'wardenFreed'` keeps the scene's own sound
in place of the fanfare; leave it out for `gotLarge`.

Every caller: `clearMoments(ctx)` in the scene's exit, so a moment does not outlive its scene.

## 4. The dev room

`?scene=moment` (dev builds only; the glob loader in `main.ts` is behind `import.meta.env.DEV`,
and `dist` holds no `createMomentScene`, `moment-room` or `moment-scene`). A table of every kind
at every size, "The world runs behind it" (`pause: false`), "Three in a row" (the queue) and
"Clear". Screenshots of every kind and size at 667×375, 844×390 and 1280×720, at 100% and 150%
text, are written by the e2e spec to `docs/design/screens/local/moment-r7/` (git-ignored).

Read cold: the burst and the large picture read as a reward; the gold caption says what kind of
thing it is, the name says which, the lines say what changed, and the one button says what to do.
Found and fixed from the screenshots: the picture spilled over the words on short screens (the
picture is now the one part that shrinks, sized from its own box); motes drifted over the words
(the words now sit in front); the sample Warden held a frost ring (the room now uses the `broken`
pose, and section 3 tells the Warden lane to).

## 5. Verified and assumed

Verified (unit, `ui/moment.test.ts`, 33 tests): sizes by kind; the queue order, one at a time,
`clearMoments`, a stack cleared from outside; the guard against keys, taps, the button and the
pad, held keys, held fingers and held pad buttons; pause and no-pause modes and that
`input.blocked` is restored; nothing left behind; small never focuses, blocks or listens; less
motion; the fanfare by size, replaced, silenced, and silent while waiting; change-line wording;
the picture fallbacks.

Verified (e2e, `tests/e2e/moment.spec.ts`, 17 tests, in a real browser on the dev room): early
presses do not let go; Space held through the guard; Enter, E and Escape; a click on the button
and on the picture; a mocked pad's A and B, held through the guard and pressed anew, paused and
not; the scene's ticks stand still when paused and run when not, and neither Strike nor the
letting-go press reaches the scene; small takes no focus and goes by itself; three in a row show
one at a time; less motion has no running animations; and every kind at every size fits the three
screens at both text sizes: every part inside the picture, no words cut off, no part over
another, the picture square and at least a fifth of the screen tall, the button at least 44 px on
touch.

Assumed, not seen:
- The moment inside a real play scene. The dev room is not a play scene, so the touch controls
  never show there. That they are hidden under a moment rests on the engine hiding them under any
  modal (pause on) and on one CSS rule on `.hw-touch` (pause off).
- The small chip's place relative to a real scene's HUD. It is placed with the same `toastTop`
  as toasts and marked `data-toast-clear`; it was only seen over the dev room.
- 60 fps on an integrated GPU while the burst runs. The animation is opacity, scale, translate
  and rotate on a handful of nodes; it was not profiled.
- How the fanfares sit against each scene's music. They pass the level test; nobody has heard
  them in a scene.
- The count-up uses CSS `@property`. It ran in the test browser (Chromium). Where it is not
  supported the final number shows without counting.

## 6. Existing files touched

- `games/hearthwild/audio/bank.ts`: `'gotSmall', 'gotMedium', 'gotLarge'` added to `GAME_SFX`
  after `'buildDone'`, and three recipes added before `gather`.
- `games/hearthwild/audio/levels.ts`: three entries in `WEIGHT_OF` (`gotMedium` and `gotLarge`
  `event`, after `buildDone`; `gotSmall` `cue`, after `berryTimed`).
- `games/hearthwild/main.ts`: one `MOMENT_SCENE` glob constant beside the other dev scenes and
  one `if (name === 'moment')` branch in `devRoute`.

## Requests

- **`scripts/check-dist.mjs`** (build-hygiene): add `createMomentScene` to the dev scene
  factories, `moment-room` to the dev markup and `moment-scene` to `FORBIDDEN_FILE`, so the
  build holds what was checked here by hand.
- **Gear pictures** (art): there is no `gear:*` icon. The gear moment needs a staff, a cloak and
  a pack drawn large, or it shows the spark.
- **`docs/DECISIONS.md`** (PM): one entry for the shared moment: sizes by kind, the 700 ms
  guard, gold only, queue never stack, and that callers drop their own toast and sound where a
  moment takes over.
- **Callers** (craft, space, Warden lanes): the lines in section 3, and `clearMoments(ctx)` on
  scene exit.

## Gates

- `pnpm check`: typecheck, lint, boundaries and public checks clean; 53 test files, 1299 tests
  passed (33 of them in `ui/moment.test.ts`).
- `pnpm build`: passed; `check-dist: ok (17 files, 5 scripts)`; no dev room strings in `dist`.
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/moment.spec.ts --repeat-each=2`: 34
  passed (17 tests, twice).

An earlier repeat run had 4 of 34 fail before the room loaded: other lanes' test runs had the
machine at a load of about 20, and the dev server did not have the page ready within the shared
`boot` helper's 10 s. The spec now waits on the same ready mark for up to 60 s. The run above is
after that change. Other specs that load the dev server through `boot` have the same exposure
on a busy machine.
