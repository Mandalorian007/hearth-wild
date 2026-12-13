# Wave 3: truth and polish (read after `_common.md` and `_wave2.md`)

Every scene is real and merged. Gate on main: 761 unit, build, 49 e2e. The player's first
playthrough is next: this wave makes the game **true, clear and good to play**, not bigger.

Read the `## Log` of the briefs for the files you touch, and `docs/STATUS.md` Notes (open items).

## Rules of the wave
- Own only the files your brief lists. Anything else: write it under "Requests" in your Log.
- Work in your worktree on branch `ws/<your-name>` (create it from where you start). Commit with
  `-c user.name=Mandalorian007 -c user.email=3373692+Mandalorian007@users.noreply.github.com`.
  **Never** merge, rebase onto, or push `main`; never run `git merge main`. The PM merges.
- Gate before you report: `pnpm check`, `pnpm build`, your e2e specs, and the whole
  `pnpm test:e2e` once at the end (say exactly what failed, if anything, and why).
  `pnpm test:e2e` will not start while a vite dev server runs in the same checkout.
- Dev server: `NODE_ENV=development pnpm dev` (this machine exports `NODE_ENV=production`).
  Dev exposes `window.__hw` (the ctx). `?bot=1` (dev) lets the rules bot play a stage; the query
  is read whenever an expedition scene starts, so `/?bot=1` holds for a whole story.
- Play it. Take screenshots to `docs/design/screens/local/` and **read them cold** as someone
  who has never seen the game: what am I, what can I touch (gold), what hurts (frost
  `#bfeee6`, and nothing else is frost), what do I do next, why did that happen. Fix what fails.
- No new features or systems. No per-frame allocations. Honour reduced motion, screen shake and
  text scale settings. Copy: plain words, sentence case, short, in `content/lines/`.
- Report plainly: what you changed, what you verified and how, what you could not verify.
