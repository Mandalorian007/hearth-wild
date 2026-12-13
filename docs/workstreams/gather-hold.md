# Workstream: gather-hold

Gathering is one gesture everywhere. Owner feedback: collecting at home did not feel like
collecting out and about with the hold; align it to the hold used while adventuring.

## The gesture

Stand in reach of a gold node and hold Use (key, touch Use button or pad button). A gold ring
fills on the node and the prompt chip fills with it. When it is full the goods pop and, if Use
is still held, the next pick starts on the same node or on the nearest node in reach. Letting go
early picks nothing: the ring drains, it does not snap. A tap starts the ring and drains it,
and the prompt says "Hold", so a tap is never a dead end.

## Numbers (one place: `games/hearthwild/content/gather.ts`)

| Number | Value | Was |
| --- | --- | --- |
| Hold per pick | 0.5 s | glade 0.5 s hold; home one press + 0.45 s timer |
| Drain (full ring to empty after letting go) | 0.3 s | glade snapped to 0; home had none |
| Reach | 150 px | glade 125 px; home 150 px |
| Node ring (`scenes/hold-ring.ts`) | 92 x 40 px | glade circle on fx layer; home sized by node |

0.5 s is the original glade value and under the 0.7 s ceiling in the brief, so it was kept.
Reach is measured to the node centre in a glade and to the node box at home
(`GATHER.reach - NODE_BOX.hw`), which is the same distance for the hero.

## What changed

- `rules/gather-hold.ts` (new, pure): the state machine `stepGatherHold` both scenes step.
  `rules/gather-hold.test.ts` covers it.
- `content/gather.ts` (new): the shared numbers. `content/gather.test.ts` pins them and the
  prompt wording.
- `scenes/hold-ring.ts` (new): the one ring painter (pale gold track, deep gold arc that fills;
  bright gold ring when idle). Used by the glade nodes and by every hearth hold (nodes, lighting
  the hearthstone, helping at a build or bench), so they are one ring family.
- Glade (`rules/combat/traveller.ts` `stepHold`, `scenes/expedition/*`): uses the shared machine
  and numbers. A strike, a sidestep or a blow still empties the ring. The prompt chip now fills
  as the ring does (same bar as home). The HUD root exposes `data-hold`.
- Home (`scenes/hearth/index.ts`, `world.ts`, `hud.ts`): the press-then-timer pick is gone. The
  hero is no longer locked in place during a pick (as in a glade); the kneel pose shows only when
  standing still. A strike empties the ring. Berries still fill the pack first, then the store;
  when the pack fills the hold rests until Use is let go, so "Pack full" is read once.
- Removed: `TRAVELLER.gather`, `TRAVELLER.stageGather`, `HEARTH.pickSeconds`, `HEARTH.pickReach`.
- Copy: "Hold {key} to gather {what}" in both scenes; "Hold {key} to pick berries" in the first
  visit; "Pack full. Hold {key} to pick for the store".
- `docs/how-to-play.md`: one line saying gathering is the same hold at home and on the road.
- Touch: `ui/touch.ts` needed no change. Its Use button already holds, and already shows "hold"
  when the prompt says Hold.

## Verified, and how

- Unit: `pnpm check` passes (36 files, 819 tests). Rules tests prove: a tap picks nothing and
  drains; one hold of `GATHER.hold` picks one; three holds' time picks three; a strike, a
  sidestep or a blow empties the ring; the glade and home lines both say Hold.
- `pnpm build` passes.
- E2E (headless WebGPU): `hearth.spec.ts` "gathering: a tap picks nothing, a hold picks one,
  holding on keeps picking" and `expedition.spec.ts` "a warm glow in a glade is gathered by
  holding: a tap picks nothing". Both read `GATHER.hold` from content and check the first pick
  comes no sooner than 0.8 x that. The home test also covers the pack-full rest and emptying a
  wood node in one hold; the glade test keeps Use held and walks on to pick a second node.
- Touch e2e: the first visit by touch picks berries by pressing and holding the Use button.
- Screenshots read cold (`docs/design/screens/local/hearth-gather-hold.png`,
  `expedition-gather-hold.png`): both show "Hold E to gather wood" with the chip part filled and
  a gold ring with a deep gold arc at the node.
- Full `pnpm test:e2e`, four runs:
  1. 32 passed, 49 failed: both web servers went away about five minutes in (57
     connection-refused errors). No gathering assertion failed. Cause not found; it did not
     happen again.
  2. 80 passed, 1 failed: `full-run.spec.ts`. The `fillPack` step in `play-steps.ts` tapped Use
     at the store, the pack topped up in one press (as designed), and the step still expected
     the store panel. The step now accepts either outcome, as `fillPackAtStore` already did.
  3. 80 passed, 1 failed: `befriend.spec.ts` "a friend is made with a berry and a patient hand"
     (not my file, and the befriend scene is untouched). Run alone three times it passed three
     times. See Requests.
  4. 81 passed (17.7 min). This is the final state of the branch.

## Not verified

- Feel on a real phone, tablet or gamepad. Touch and pad go through the same `interact` held
  state, and touch is covered by the headless touch spec only.
- Frame rate on an integrated GPU was not measured. The change adds no per-frame allocations
  (the hold object is reused; the ring painter takes numbers only).
- The home ring arc is partly hidden behind a wide node sprite (a log) in the first quarter of
  the fill. The chip bar carries the same progress, so it reads, but the arc could start at the
  front of the ring if the art owner prefers.

## Requests

- **`docs/DECISIONS.md` (PM):** add an entry superseding the hearth-loop line "One press picks;
  holding keeps picking" with: gathering is hold-only everywhere, 0.5 s per pick, 0.3 s drain,
  150 px reach, numbers in `content/gather.ts`.
- **Files outside my list that I had to touch**, kept minimal:
  - `rules/combat/traveller.ts`: glade gathering lives here (`stepHold`).
  - `rules/combat/bot.ts`: reads `GATHER.reach` in place of the removed `TRAVELLER.gather`
    (same stop distance, 65 px).
  - `rules/combat/types.ts`: one comment on `interact`.
  - `rules/combat/mechanics.test.ts`: the gather test rewritten for the hold, and one added for
    interruptions.
  - `tests/e2e/touch.spec.ts`: the berry loop presses and holds Use where it used to tap.
  - New shared files: `rules/gather-hold.ts`, `content/gather.ts`, `scenes/hold-ring.ts`.
- **`tests/e2e/befriend.spec.ts` (befriend owner):** the first test failed once in four full
  runs, at line 53: it expects `data-prompt="befriend.startled"` after letting go, but under
  load the prompt had already moved on to `befriend.sprung` / `befriend.settled`. It looks like
  a timing race in the test; it passes alone (3 of 3). I did not change it.
- **Ring return and blessing-choice holds in a glade** (expedition owner): they still draw their
  own circle and snap on release. They could move to `holdRing` and the drain for the same feel.
- **`content/lines/combat.ts` `prompt.gather`** ('Hold {key} to gather') is unused; safe to
  delete by its owner.
