# design-r8a: no carrying, nothing before it works

Round 8, items 1 and 2. A docs-only lane. Branch `ws/design-r8a`, cut from `pm/merge-hearth` at
`bf6f784`.

## What was done

- `docs/design/no-carry.md`: how goods move today and every mention of carrying; what "tonics
  shown from the beginning" is, and everything else shown before it works; the design; the sim
  tables; a five-commit build plan with final words for every line; three proposed decisions
  (D-052 to D-054); ten open questions, each with a recommendation.
- No game code, test or other doc was changed.

## Findings in brief

- "Carry to the store" is a one-press move of up to 12 goods at a building. Nothing is in hand.
  The chip asks for it when 4 or more goods wait, which is routine: Twigjack saws until more
  than 6 wait.
- The goods the traveller really holds at home are in the pack. That is where the mode flips are
  ("Pack full", the store's button meaning three things).
- Tonics: the store panel shows a tonics row with two dead buttons from the first minute. First
  tonic possible at day 6.6 of the ideal story.
- Also early: Plans and Ledger buttons, the pack chip, four shut slots (hearthstone panel and
  fight bar), gear rows whose makers are not home, How to play rows.
- Two lines exist and are never shown: `tutorial.note.haulage`, `tutorial.note.tonic`.

## Verified, and how

- Sim variants, on untracked copies of the rules and content (test files removed), run with the
  story sim over five seeds:
  - on `ws/craft-r7` (`8ca110d`): today, hand carry removed, supper load, counts at once;
  - on this branch (`bf6f784`): today, supper load, supper load plus berries straight to the
    store.
- How long goods wait at a building, on craft-r7's rules, two days at home.
- Every code, line and test reference in the doc was found by reading or grep on this branch;
  craft-r7's files were read with `git show`.

## Assumed, not verified

- Nothing was looked at on a screen. No screenshots. Whether the supper walk reads is not known.
- `pnpm check`, `pnpm build` and the e2e suite were not run: no tracked code changed. The
  variants were run with the story sim only, not with the rule tests.
- The two bases were measured apart, not merged together.
- The keepers strip with no keepers, and whether the touch layer draws a shut slot, were not
  checked.
- Whether space-r7's once-only record for the level moment fits the tonic moment was not read;
  the plan gives a fallback.
- Line numbers will have moved by the time the build lane starts (wardens-r7 merged after this
  branch was cut; craft-r7 is still to merge).

## Not done, and why

- No build. The brief is docs only, and craft-r7 owns the same files until it merges.
- No sim of the hidden-until-works rule: it changes what is drawn, not the rules.

## Measuring scripts

Untracked, under the git-ignored `docs/design/screens/local/r8a-measure/`: `measure.ts`
(milestones), `wait.ts` (waiting times), `dbg.ts`, one folder of patched rules per variant, and
the outputs. Run with `tsx measure.ts <variant>` from that folder, with `NODE_ENV=development`.
They are throwaway; the build lane should write the supper rule fresh in `keepers.ts`.

## Proposed decisions

D-052 the traveller carries no goods at the hearth; D-053 makers bring a load home at supper;
D-054 nothing is shown before it works. Full words in `docs/design/no-carry.md`, section 5.

## Requests for other lanes

- **Build lane (after craft-r7 merges):** follow section 4 of the doc. Re-run the story tests on
  the merged tree first.
- **craft-r7 / space-r7:** the clean-up craft-r7 asked of space-r7 (`travellerCraftRate`,
  `sawmill` and `storeShelf` in `BENCHES`, the craft-over-haul rule, dead `helpGear` and
  `gearBeingMade`) is the same code as commit 2 here. Do it once, in that commit.
- **PM:** open question 1 (is the pack in scope) decides whether commit 3 is built.
