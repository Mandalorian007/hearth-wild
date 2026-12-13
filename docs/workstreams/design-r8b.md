# design-r8b: road traversal variety

Round 8, item 3. Docs only. Output: `docs/design/traversal.md`.

## Done

- Read the brief, the pitch, game design, art direction, `wardens.md`, D-049, and the code for
  regions, enemies, combat rules, the campaign sim, the expedition scene and its e2e.
- Measured every stage (20) from `content/regions.ts`: size, start, exit, rocks, packs, waves,
  ground features, gather spots.
- Played every stage with the standard bot over seeds 1 to 8, with the campaign's kit for each
  region, and split the time into walk in, fighting, between packs, and after the last Hollow.
- Ran a dev server on port 5438 and played ten stages across six regions in headless Chromium
  with WebGPU (High Draught 1 to 3, Greenwake 1, Low Fens 1 to 3, Shalefall 1, Cinder Steps 1,
  Stormfield 1), bot on, seed 3. Took 54 screenshots and read them cold on contact sheets. Server stopped by pid.
- Wrote the design: seven elements, a plan for all twenty stages, exact rules, a build plan in
  three slices, six proposed decisions, eight open questions.

## Checked and not checked

- Checked by measurement: everything in section 1 of the design.
- Not checked: every time in section 2.3 under "target" and the road totals built from them.
  They are estimates from walking distances and Hollow counts. No rule in section 3 has been
  run.
- Not played in the browser: the Ringworks and the second glades of four regions (their static
  facts and bot times are measured).
- Not read: `scenes/map/**` beyond its file list. The plan does not change the map.
- Assumed: the camera copes with tall and long stages (open question 7).

## Requests

- **Warden lane (`wardens-r7`):** the 210 s ceiling in `rules/campaign.test.ts` will be broken
  by the longer Warden stages on Cinder Steps and Stormfield whatever the road does (they are
  182 and 179 s today). Suggest 240 s. The comment there that calls the figure "fighting
  seconds" is wrong: it is whole-stage seconds.
- **Warden lane:** each Warden's first move is now met on the road in a harmless form (wind
  lane and Gale's dash; road wave and Sluice's wave; falling stone and Cairn's slam; the kiln
  and Ashmother's breath; the bolt and Glass's bolt). Please keep those telegraph pictures and
  sizes in step, or tell the traversal build lane what changed.
- **PM:** the build touches `rules/combat/sim.ts` and `scenes/expedition/draw.ts`, so it should
  start after `wardens-r7` and `craft-r7` are merged. DECISIONS numbers D-052 to D-057 are
  proposed; `design-r8a` may want the same numbers.

## Scratch (untracked)

`docs/design/screens/local/design-r8b/`: `measure.ts` (static table and bot timings),
`play.mjs` (browser play with screenshots), `sheet.mjs` (contact sheets), the screenshots.
