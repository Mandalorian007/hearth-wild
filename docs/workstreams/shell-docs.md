# shell-docs: everything around the play, and the words about it

**Owns:** `games/hearthwild/ui/**`, `games/hearthwild/audio/**`,
`games/hearthwild/scenes/{title,story,map,homecoming,ending,stubs}/**`,
`games/hearthwild/content/lines/{ui,journey,story}.ts` and the lines tests, `games/hearthwild/main.ts`,
the plate painters under `games/hearthwild/art/painters/` (plates only; not sprites or the stage),
`tests/e2e/{boot,pause,save,screens,settings,story,journey}.spec.ts`, `README.md`,
`docs/README.md`, `docs/how-to-play.md` (new), `index.html`.

- Cold-read every non-play screen at 1280×720 and 1920×1080: title, how to play, settings,
  story pages, map, homecoming, ending, credits, pause. Fix anything unclear, cramped or untrue.
  How to play must match the real controls of the hearth and expedition scenes (read their Logs).
- Remove stub scenes that can no longer be reached, and their lines, if nothing imports them.
- The six region plates share one composition: give each region its own picture (silhouette,
  landmark, palette within the art direction) so the map and chapter pages tell regions apart.
- Audio: listen-by-reading is not enough; render the moods/sfx offline if the engine allows, or
  at least check levels, ducking, mood changes per scene, and that the volume settings and mute
  work everywhere. One mix pass: nothing harsh, fights louder than the hearth.
- Settings and a11y: text scale at max on every screen without overflow; reduced motion;
  focus order and visible focus in every panel; keyboard-only and pad-only through the menus.
- `README.md` (what it is, how to play, how to run, test and deploy; no personal names) and
  `docs/how-to-play.md`. Check `.github/workflows/pages.yml` builds with the right base path
  for a project page at `/hearth-wild/` and that the built game makes no network calls.
