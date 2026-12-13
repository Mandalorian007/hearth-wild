# Hearthwild docs hub

Play the game: <https://mandalorian007.github.io/hearth-wild/>. New here? Read [how-to-play.md](how-to-play.md) to play, [../README.md](../README.md) to run it, and [design/pitch.md](design/pitch.md) then [design/game-design.md](design/game-design.md) for the design.

| Doc | What it is |
|---|---|
| [../README.md](../README.md) | What the game is, how to play, run, test and deploy it. |
| [how-to-play.md](how-to-play.md) | The player's guide: the one rule, the controls, each place. |
| [design/pitch.md](design/pitch.md) | **Canonical pitch** (the user's concept, transcribed). [pitch-demo.html](design/pitch-demo.html) is the original artifact, verbatim: also the art reference. |
| [design/game-design.md](design/game-design.md) | The game derived from the pitch: loop, controls, combat, befriending, hearth, chapter beats, UI, sound. Numbers checked against the code; ends with the open mismatches for the PM. |
| [design/balance.md](design/balance.md) | How the numbers were tuned and what the whole-book simulation shows. |
| [design/art-direction.md](design/art-direction.md) | The picture-book look, the light rule, palette, UI style. |
| [PLAN.md](PLAN.md) | Milestones, waves, feedback backlog. |
| [STATUS.md](STATUS.md) | Live board: what is running, merged, blocked. |
| [DECISIONS.md](DECISIONS.md) | Decision log (D-xxx), one format, with what each entry supersedes. |
| [architecture.md](architecture.md) | Folders, layering, contracts between workstreams, the flow API, input sources, save, dev routes. |
| [engine-conventions.md](engine-conventions.md) | How the game uses the ThunderClap engine: each convention with its engine or last-rune source, and where the game differs on purpose. |
| [engineering.md](engineering.md) | Tooling, branch/worktree workflow, definition of done. |
| [testing.md](testing.md) | How to run each gate, what each browser spec covers, timing traps, screenshots, and what no person or real device has checked. |
| [workstreams/](workstreams/) | One brief + log per agent workstream. |

Roles: the **user** sets direction and playtests. The **PM** (the coordinating Claude session) owns the plan, contracts, briefs, merges to `main`, and the quality bar. **Workstream agents** build one brief each on their own branch.
