# playtest: the whole story, played, and its balance

**Owns:** `tests/e2e/full-run.spec.ts` (new), `tests/e2e/journey-steps.ts`, `games/hearthwild/game/**`,
`games/hearthwild/rules/**`, `games/hearthwild/content/*.ts` (numbers; not `content/lines/`),
`docs/design/balance.md` (new, short).

## Goal
One e2e that plays the story from New story to an ending through the **real** scenes on the dev
server, and a game whose numbers hold up when it is played that way.

1. `full-run.spec.ts`: title → prologue → the hearth's first visit by real keys (reuse the
   walking loop from `hearth.spec.ts`; move shared pieces into a helper file you own) → road sign →
   map → each region's three glades with `?bot=1` → the meadow by real input → homecoming → hearth
   chores a player would do (carry the new blessing, rest) → … → Ringworks → ending → credits →
   hearth. Assert the truth at each beat (region freed, keeper at the hearth, blessing carried,
   Light banked, save survives a reload mid-run). Screenshot each beat. It may be long: give it
   its own generous timeout, and keep it deterministic (`&seed=` or a fixed seed).
2. Every bug this run finds across scenes: fix it if it is in your files; otherwise write an exact
   repro under Requests. Known: `flow.retreat` from the meadow goes home without freeing the
   region (decide the right behaviour and make flow do it); the meadow does not spend berries;
   confirm homecoming adds the befriended keeper to the hearth state (the hearth scene also
   reconciles on resume; say which one should own it).
3. Balance with real play, not only `rules/campaign.ts`: STATUS Notes list the soft spots (Gale
   dash dominates High Draught loss, Shalefall glade 2 soft, berry glut ~160, pack level 2 never
   made, neglectful finale tight). Target: an attentive first-timer rarely falls before the
   Ringworks, a careless one falls sometimes and understands why; each region asks for its new
   idea. Change numbers in content, keep `campaign.test.ts` honest, record before/after in
   `docs/design/balance.md`.
