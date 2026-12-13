# Round 2 (second playtest + open requests)

Shared rules for every round-2 agent. Your own brief (in your prompt) names your lane.

1. Read `CLAUDE.md` first; its non-negotiables bind you.
2. Work on branch `ws/<name>` cut from local `main` (`ab8f9f2` or later), in your own worktree.
   Commit with `git -c user.name=Mandalorian007 -c user.email=3373692+Mandalorian007@users.noreply.github.com commit`,
   messages ending `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
   Never merge, rebase onto, or push `main`; never push at all; never run `git merge main`.
3. Never edit `node_modules`, `~/repos/last-rune`, `~/repos/thunderclap-engine`. No personal
   names, emails or home paths in any file. No secrets.
4. Edit only the files your brief owns. Anything else goes under "Requests" in
   `docs/workstreams/<name>.md`, and you work around it.
5. Up to ten agents share this machine. `pnpm check` and `pnpm build` must pass. Run only the
   e2e spec files your brief names (`pnpm exec playwright test <files>`), not the whole suite:
   the PM runs the full suite at merge. This machine exports `NODE_ENV=production`: start a dev
   server with `NODE_ENV=development pnpm dev -- --port <a free port>` and stop it by its
   process id when done. No skipped or flaky tests.
6. Screenshots go to `docs/design/screens/local/` (git-ignored). Read them cold, as a
   first-time player, and fix what is unclear.
7. Colour law: gold/warm = yours/safe/interactable; frost `#bfeee6` = harm only.
8. No per-frame allocations in update/render. All art and audio procedural.
9. Player-facing copy lives in `content/lines/` and `ui/lines.ts`: plain words, sentence case,
   short, true on keys, pad and touch (use `keyGlyph` from `ui/kit.ts` rather than naming keys).
10. Finish by writing `docs/workstreams/<name>.md`: what changed, decisions (with numbers),
    what you verified and how, what you did NOT verify, Requests. Report back the commit hash,
    exact test counts, and plainly what is unverified.

Lanes: gather-hold, befriend-depth, shell-truth, art-audio, keeper-life, build-hygiene, docs-sync
(code); cold-keys, cold-touch, perf-audit (read-only reviews that write a findings file only).
