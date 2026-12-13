# Round 3 (cold review, performance audit, open requests)

The shared rules of `docs/workstreams/_round2.md` bind every round-3 agent (read it and
`CLAUDE.md` first), with these changes:

- Cut `ws/<name>` from local `main` at the commit named in your prompt or later.
- Start a dev server with `NODE_ENV=development pnpm exec vite --port <free port> --strictPort`
  (`pnpm dev -- --port N` ignores the port). Stop it by its process id.
- Sources for your work list: `docs/workstreams/cold-keys.md` (confusion moments and bugs, with
  repro steps), `docs/workstreams/perf-audit.md` (ranked fixes with file and line),
  `docs/workstreams/warden-length.md`, `docs/workstreams/touch-arpg.md`,
  `docs/workstreams/art-audio.md`, `docs/workstreams/keeper-life.md`,
  `docs/workstreams/gather-hold.md`, `docs/workstreams/shell-truth.md` (their "Requests").
- Decisions D-032 to D-035 are new; read them.

Lanes: expedition-truth (`scenes/expedition/**`), hearth-truth (`scenes/hearth/**`,
`rules/hearth/**`), shell-polish (`ui/**`, `game/**`, title, journey screens, lines in
`content/lines/ui.ts`). The befriending meadow (`scenes/befriend/**`, `rules/befriend*`,
`content/befriend.ts`, `content/lines/befriend.ts`) belongs to ws/befriend-depth: do not edit it.
