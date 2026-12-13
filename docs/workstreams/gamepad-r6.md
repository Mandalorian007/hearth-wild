# gamepad-r6

Lane of `_round6.md`. Owns `games/hearthwild/game/actions.ts`, `tests/e2e/gamepad.spec.ts` and the
pad glyphs in `games/hearthwild/ui/kit.ts`. Branch `ws/gamepad-r6`, from `main` at 8826ef4.

## 1. Is a gamepad supported end to end?

Yes, with one hole (Start does not close the pause menu, see Requests). `tests/e2e/gamepad.spec.ts`
mocks the Gamepad API (`navigator.getGamepads`, standard mapping) and plays with the pad alone:

| Test | What the pad does |
| --- | --- |
| the title, the first pages and the hearthstone (production build) | d-pad and stick walk the title menu, A opens How to play, B closes it, A starts a new story and turns its pages, the stick walks the hearth, hold A lights the hearthstone |
| prompts follow the hand | see item 2 |
| a pad family's own names | a DualSense id reads Square, Circle, Triangle (L1 and R1 seen in the screenshot) |
| a hearth task | stick to a bush, a tap picks nothing, hold A gathers; Y opens the plans, d-pad and A pick the nest, stick and A set it down, hold A raises it; Select opens the ledger, d-pad and A give a keeper a job, B closes; How to play read at the hearth |
| a road fight | stick walks, LB casts the blessing, X strikes and hits, B sidesteps, Y eats a berry, Start pauses, B resumes without a stray sidestep |
| a meadow | stick walks up, A offers a berry, friends with no startle, A walks home |
| the map | d-pad and stick pick a stop, B goes home, A sets out, A answers the light-pack question and turns the region's page |
| pause and settings | Start pauses, B and A resume, d-pad reaches Settings, left and right move a slider, B backs out one panel at a time |

## 2. Prompts and how-to-play follow the last device

They did already for most glyphs (`data-device` on the overlay, CSS picks the glyph). The test
holds it: keys at first (J, Space, 1, Q), pad after a stick push (X, B, LB, Y), keys again after a
key press, pad again after the stick; How to play shows the pad column and pad glyphs in its notes.

## 3. Gaps fixed (each held by `gamepad.spec.ts`)

- **`ui/kit.ts`, a key's name on a pad glyph.** `padLabel` returned the engine's fallback (the
  action's first binding, a key) when no pad button does the action in the bindings in force. At
  the hearth, How to play's gamepad column read "Q" for Eat. It now returns null unless the glyph
  is a pad button or axis.
- **`ui/kit.ts`, unnamed buttons.** A pad of unknown family read "Button 14" and "Button 15" for
  the map's stop arrows. Buttons 10 to 15 are named now: L3, R3, ↑, ↓, ←, →.
- **`ui/kit.ts`, a pad's own names.** A glyph is made once, usually before any pad is touched, when
  the engine cannot know the pad's family, so a PlayStation pad read A, B, X, Y for good. Each pad
  glyph made by `keyGlyph` now carries `data-pad-act` and is named again when the pad becomes the
  device in use (one listener on the engine's `device` event, no per-frame work).
- **`game/actions.ts`, the stick left and right in menus.** The stick walked menus up and down but
  did not pick a stop on the map, turn a story page back or forward, or page the ending.

### Bindings added (none renamed, none removed)

- `menuLeft`: `{ padAxis: 0, dir: -1, threshold: STICK }`
- `menuRight`: `{ padAxis: 0, dir: 1, threshold: STICK }`

## Not done, and why

- **Start does not close the pause menu.** Esc both opens and closes it; on the pad only B (or A on
  Resume) closes it. The engine's `PadNav` owns the pad while a panel is open and reads A, B and
  the d-pad only; the fix belongs in `game/ctx.ts` or `ui/panels.ts`. Requested below.
- **How to play's own glyphs keep generic names on a PlayStation or Nintendo pad when it is
  opened before the pad is touched.** Its table builds glyphs itself in `ui/panels.ts` rather than
  with `keyGlyph`. Opened after the pad is touched it should be right (read from the code, not tested). Requested below.
- **No real pad was used.** See "Verified and assumed".

## Proposed decision

**Pad Y at the hearth.** Y is Eat everywhere and Plans at the hearth; today the hearth's input
context takes Eat off Y. With Eat coming to the hearth this round the two clash on the pad. Every
face, shoulder and menu button is taken; L3 (10) and R3 (11) are free. Proposal: keep Y for Eat
everywhere (one meaning per button) and open Plans with R3 at the hearth, or keep Plans on Y and
leave Eat to the on-screen pack at the hearth. `kit.ts` already names buttons 10 and 11, so either
needs only the hearth context's `build` binding to change. I did not add a second `build` binding
in `actions.ts`: the hearth context replaces that list, so it would do nothing.

## Requests

- **`game/ctx.ts` / `ui/panels.ts` (shell):** let Start close the pause menu, as Esc does, without
  the same press opening it again.
- **`ui/panels.ts` (shell):** How to play's gamepad column shows an empty glyph when no pad button
  does a thing in this place (Eat at the hearth, until the hearth lane binds it). Hide the glyph
  or say where it works. Also build the column with `keyGlyph` (or give its `kbd` the
  `data-for="pad"` and `data-pad-act` attributes) so a pad's own names reach it.
- **`scenes/hearth` (hearth lane):** settle pad Y (see the proposed decision) when Eat is added.
- **`tests/e2e/expedition.spec.ts` (road lane):** "a Warden lit by a cold wick says to snuff it"
  failed once in the full run (the note read "Your hits count" after `data-guard` was `wick`) and
  passed 3 of 3 alone. It uses no pad and none of my files; it looks like a race under load.

## Verified and assumed

Verified, in headless Chromium against a mocked `navigator.getGamepads` (standard mapping): every
row of the table above, on the dev server and, for the title flow, the production build.

Assumed: a mocked pad is not a real pad. Not checked: a real controller's `id` strings and the
family guessed from them, non-standard mappings (`mapping: ''`), analog triggers that report a
value below the pressed threshold, stick drift against the dead zone, the browser's rule that a
pad appears only after its first button press, two pads at once, rumble, and Firefox or Safari.

## Gates

- `pnpm check`: pass (typecheck, lint, boundaries, public check; 49 unit files, 1035 tests).
- `pnpm build`: pass (check-dist ok, 17 files).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test gamepad.spec.ts --repeat-each=2`: 16 of 16 passed.
- Whole e2e suite once: 146 tests, 145 passed, 1 failed (the Warden wick test above, not a pad
  test; 3 of 3 when run again alone).
