# Eyes, round 8: first look at things never seen in a browser

Branch `ws/eyes-r8` (from `pm/merge-hearth`). Screenshots at 1280x720 and 667x375 through the dev
routes, in `docs/design/screens/local/eyes-r8/` (git-ignored), each read cold.

## 1. Befriending in the Warden's glade (D-064)

| Region | Seen | Result |
| --- | --- | --- |
| High Draught | fall, mend, ring, befriend, friends, replay "go home" | fine |
| Greenwake | all phases, both sizes | fixed: on the phone the dim Offer button sat on the tally once friends; the tally had no plate and was hard to read on the bright mended ground |
| Low Fens | all phases, both sizes | fixed: mended lock gates were near-black dabs that read as holes, and the water's ripple rings read as wind-ups |
| Shalefall | all phases, both sizes | fine |
| Cinder Steps | all phases, both sizes, phone replay "go home" | fixed: "The ring breaks" banner ran through the Warden's last line |
| Stormfield | all phases, both sizes | fixed: same banner overlap; a blessing's glow frozen in mid-air hung over the glade through the whole befriending |

Frost scan of every post-fall shot: nothing frost-coloured except, in Low Fens, a few pixels of
the knelt Warden's teal robe and the creature's wing (art, not a harm mark).

Fixes: `scenes/expedition/styles.ts` (plate behind the banner's second line, larger on phones;
banner drops below a caption in the top slot), `ui/touch.ts` (Use button hidden at friends when it
has nothing to do), `scenes/expedition/draw.ts` (Low Fens mended gates and no ripples; blessing
effects not drawn once the glade is safe).

## 2. Road polish

- Ringworks iron doors: fine (dark riveted iron, neither frost nor gold).
- Kiln plate and lever, "Hold E to bank the kiln": fine at both sizes.
- Banked kiln: fixed. On the Cinder Steps a boulder sprite was drawn over every kiln, so the
  brick dome and the banked iron door with its ember line were never visible; the breath seemed to
  come from a rock. Kiln obstacles no longer get a boulder (`draw.ts`). Ringworks kiln was fine.
- Settling ring ("The blight lifts"): fine.
- "Reach the bottom" objective (Shalefall 2): fine.

## 3. Straw practice Hollow

- Day, night, fallen and back up: fine (straw-coloured, gold mark, no frost).
- Copy: "A bite here is a real one" read as a contradiction of "It never hits back"; now
  "Eating here uses a real berry" (`content/lines/hearth-scene.ts`).
- Tutorial first strike: fine (cold Hollow, "Strike with J", note names the rule).

## Open

- Standing at the hearthstone at night, the "look at the hearthstone" prompt chip covers most of
  the straw Hollow (`d-hollow-8-night-from-hearthstone`). Layout of the hearth prompt; not mine.
- Cinder Steps befriending: the trust bar can sit over a creature at the top of the screen
  (`d-cinderSteps-6-curious`). Camera framing; minor.
- Replaying a freed region's Warden shows "The ring breaks" and "<Region> wakes" again (rules/flow).
- Bot runs pile many hit numbers on the traveller; not judged.

## Not seen

- The tutorial's first strike by the natural walk-up (reached through the dev hook).
- "Go home" replay state beyond High Draught (desktop) and Cinder Steps (phone).
- Reduced-motion variants; the changed practice hint and the Cinder Steps banner fix were not
  re-shot (Stormfield shows the same banner rule working).

## Checks

`pnpm check`: pass (90 files, 1869 tests). `pnpm build`: pass. `befriend.spec.ts`: 12 passed.
