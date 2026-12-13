# hearth-polish: the hearth, read cold and made good

**Owns:** `games/hearthwild/scenes/hearth/**`, `games/hearthwild/content/lines/hearth-scene.ts`,
`games/hearthwild/content/lines/tutorial.ts`, `tests/e2e/hearth.spec.ts`.

Read `hearth-scene.md` Log (open issues) first. Then play the first visit and three later days.

Fix, in order of what a first-time player hits:
- Toasts cover a panel's title; several fire at once. Nothing may cover a panel heading.
- A keeper stands on top of the traveller at the hearthstone; a keeper "Asleep in its nest" is
  drawn walking. What the ledger says and what is drawn must agree.
- `tutorial.objective.openPlans` names Twigjack whoever needs the nest.
- Gear panel scrolls at 1280×720: make it fit.
- The night Hollow: see it at night in a screenshot; it must read as frost/harm and the prompt
  must say what to do.
- After an ending the road sign says "Turn back the last page" (PM added, `sign-turn-back`):
  check it reads right, and that the objective chip says something true once the story is told.
- Gamepad: a binding and glyph for plans/`build`; play the first visit on the pad mapping
  (as far as headless allows) and say what you could not check.
- The static import of `art/index.ts` removed main's lazy chunk: import types only if you can.
- Feel: picking, building, raising, resting and the morning report should each have a small,
  clear response (sound, a dab of light, a number that moves). Nothing new, just truthful juice.
- Frame cost: measure `update`+`render` time in dev over a busy day (several keepers, buildings)
  and remove allocations you find. Report numbers.
