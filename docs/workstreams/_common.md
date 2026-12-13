# Common brief (every workstream)

You are one engineer on *Hearthwild*. The PM coordinates; you own one workstream.

1. **Read, in order:** `CLAUDE.md`, `docs/design/pitch.md`, `docs/design/game-design.md`, `docs/architecture.md`, `docs/engineering.md`, `docs/design/art-direction.md` (if you draw or style anything), then your brief. The pitch artifact itself is `docs/design/pitch-demo.html`.
2. **Setup:** you are in your own git worktree. Create and switch to your branch (`git checkout -b ws/<name>`) if you are not already on a branch of your own, then `pnpm install`.
3. **Own only your files** (listed in your brief). Anything else: write a Request in your log and work around it.
4. **Engine:** `@thunderclap-engine/engine` (npm). Learn it from the local clone, read-only: `~/repos/thunderclap-engine/docs/guide/*.md`, `src/<module>/README.md`, `demos/dungeon`, `templates/platformer`, `templates/puzzle`. `~/repos/last-rune` is a finished game on it (patterns for ctx, flow, save, panels, e2e). Never edit either repo.
5. **Gate:** `pnpm check` and `pnpm build` pass. Definition of done is in `docs/engineering.md`.
6. **Finish:** append a `## Log` entry to your workstream file (what landed, how to see it, the contracts you expose with exact signatures, decisions, open issues, requests), commit everything on your branch, and reply with a short report: branch name, commit hash, gate results (test counts), what to look at, known gaps. Report honestly: a gap named is better than a gap hidden.

Quality bar: the user expects a nearly finished, polished game. Build the real thing, not a sketch. Prefer fewer things done properly over many half-done.
