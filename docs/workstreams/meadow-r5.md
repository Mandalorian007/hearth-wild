# meadow-r5: the befriend meadow, round 5

Brief: `docs/workstreams/_round5.md` ("meadow-r5"). Owns `scenes/befriend/**`, `rules/befriend*`,
`content/befriend.ts` and its line file, `tests/e2e/befriend.spec.ts`, and this log.

Branch `ws/meadow-r5b`. It continues `ws/meadow-r5`, whose last commit was an unchecked WIP
save. That WIP was reviewed: its rules additions (one view, `takes`, grace, `early` events, the
tally) were kept and tested. Its tuning was redone (see item 1) and its scene render was
rewritten to read the one view.

## Log

### 2026-12-13: round 5

**What landed, by brief item**

1. **Berries matter.** A well-timed first berry is now three open hands (`openHand: 0.34`).
   Berries grow with the streak (+streak per look, cap 3). An open hand never grows. Patience
   (standing still through a wary look) is now a trickle, so no-berry play leans on the
   20 s to 100 s floor and still can never fail. Per keeper, first berry / open hand in trust
   points: twigjack 16 / 5, tumblemoss 17 / 6, pailican 14 / 5, grubble 17 / 6,
   kilnback 17 / 6, glimmoth 13 / 4. A berry gets the big response: a pop on the trust bar
   (`data-beat="big"`), a large warm "why" chip (`data-big`), hearts rising from the bubble, a
   bigger warm light with motes, the eat sound plus a bright chime, and the prompt "It loved
   the berry. Let it eat." An open hand gets a small squash, a quiet sound, and "An open hand.
   Trust +n. A berry is worth three."

   Measured times, in seconds, over 60 seeds from the deterministic rules sim (min/mean/max;
   attentive = reacts 0.25 s into each curious look; n = berries carried):

   | Keeper | Attentive, 99 | Attentive, 4 | Attentive, 2 | Attentive, 0 | Clumsy, 3 | Patient | Hammer, 0 |
   |---|---|---|---|---|---|---|---|
   | twigjack | 28/30/31 | 35/36/37 | 62/63/65 | 84/85/86 | 96/98/100 | 100 | 100 |
   | tumblemoss | 31/33/34 | 31/33/34 | 66/68/68 | 87/90/93 | 95/97/100 | 100 | 100 |
   | pailican | ~27 | ~33 | ~68 | ~88 | ~99 | 100 | 100 |
   | grubble | 29/31/33 | 30/31/33 | 62/64/68 | 87/88/89 | 99/100/100 | 100 | 100 |
   | kilnback | 28/30/31 | 28/30/31 | 62/64/67 | 84/86/86 | 99/100/100 | 100 | 100 |
   | glimmoth | 22/24/29 | 37/39/43 | 66/69/71 | 83/84/89 | 98/99/100 | 100 | 96/100/100 |

   Attentive play never startles. Attentive with berries takes about 30 s. With no berries it
   takes 84 to 93 s, and nothing takes longer than the 100 s floor. In e2e, the twigjack run
   with 4 berries plus one open hand read "Friends in 35 seconds".
   Before this round: a berry gave +14 and an open hand +9 to +12, and attentive play with no
   berries took about 50 s.
2. **The chip keeps up.** `viewBefriend(s, out)` is the one look. It is filled in once per
   fixed step, after the rules step. Pose, facing, thought bubble, ring, mood chip and prompt
   all read it, and the offer window `takes(s)` uses the same `grace: 0.15` s at both edges.
   The wary tell no longer flips the sprite (it only blinks). The wary bubble no longer shows a
   faint berry. Root facts: `data-open` (the window is open now) and `data-takes` (an offer
   right now would be taken).
3. **No berry during "Get ready".** A press before its first look (`early`, `arriving`), or
   during the turning-back tell (`early`, `turning`), spends nothing. It shows a soft "not yet"
   with no startle. Input held when the meadow opens is ignored until every key and the stick
   are let go (`data-hold`).
4. **One gold ring, one meaning.** There is one ring round the creature. It turns solid gold and
   drains like a clock while the look is open, and is a faint cream dash otherwise. The second
   ring at the feet is gone.
5. **True end-card lines.** `tallyLines` covers: startles (none, one, n), berries given or
   wasted (none, one wasted, some, all), the mistimed offers, and "Friends in N seconds."
6. **Curious tell.** It hops, five gold streaks flick round its head, and it plays a soft rising
   chime (`berryTimed` at gain 0.7, rate 0.84). The wary look uses the mark or dots in cream and
   ink. There is no frost anywhere in the meadow.

**How to see it:** `pnpm dev`, then `?scene=befriend&region=highDraught&seed=4&berries=4`
(swap `berries=0` to feel the open hand). Screens are in
`docs/design/screens/local/meadow-r5/after-*.png`.

**Contracts (exact)**

- `rules/befriend.ts`
  - `createBefriendView(): BefriendView`
  - `viewBefriend(s: BefriendState, out: BefriendView): BefriendView`. `BefriendView` has
    `look`, `faces`, `thought` (`'berry' | 'dots' | 'mark' | 'heart' | 'none'`), `open`,
    `left` and `tell`.
  - `takes(s: BefriendState): boolean`
  - Event `{ type: 'early'; why: 'arriving' | 'turning' }`
  - State gains `looks`, `late`, `gladHand`, `wasted` and `mistimed`. `BefriendRun` gains
    `wasted`.
  - In `glad()`: a berry gains `good + streak * min(streakCap, streak)`, and an open hand gains
    `good * openHand`.
- `content/befriend.ts`: `BEFRIEND_RULES.openHand = 0.34` and `grace = 0.15`. Temperaments
  are re-tuned (good / streak / patience): twigjack .16/.03/.005, tumblemoss .17/.035/.0045,
  pailican .14/.045/.005, grubble .17/.03/.0045, kilnback .17/.035/.0065,
  glimmoth .13/.035/.005.
- `scenes/befriend/tally.ts`: `tallyLines(f: TallyFacts): string[]`
- Scene root facts added: `data-open`, `data-takes`, `data-hold`, `data-gift`
  (`berry | hand`), and `data-big` on `.hwm-why`. The opening prompt is now
  `befriend.prompt.arriving` (it was `.wait`).

**Tests:** 49 unit tests in `rules/befriend.test.ts`, 6 in `scenes/befriend/tally.test.ts`.
`pnpm check` passes 971 tests in 43 files. `befriend.spec.ts --repeat-each=3` passes 27 of 27,
with new tests for "not yet", held keys on arrival, berry versus hand response, chip agreement
and the end card.

**Proposed decisions** (for `docs/DECISIONS.md`, amending D-036)

- A well-timed first berry is worth three open hands. Only berries grow with the streak.
- The offer window has 150 ms of grace at each edge, the same for the picture and the rules.
- A press before the first look, or during the turning-back tell, is free ("not yet").
- Input held into the meadow is ignored until released.
- No-berry play is meant to take about 85 to 95 s and can never fail. Berries are the 30 s
  path.

**Not done or not verified**

- No "before" screenshots were taken this round. The comparison is against the round 4 cold
  review.
- Touch was checked only in Playwright phone emulation, not on a real phone.
- The full-run and hearth e2e specs drive the meadow through `play-steps.ts`. They were not
  re-run. That driver waits for curious looks, so the new rules should not block it, but this
  has not been checked.
- The curious sound reuses `berryTimed` and is not its own voice.

**Requests**

- audio: a dedicated short "curious" chirp in `audio/bank.ts` for the curious look. The scene
  would swap the `berryTimed` call for it.
- docs: update game-design.md §4 (befriend) with the numbers and table above.
- touch-r5: drop held touch input on scene change too. The meadow already waits for release,
  but other scenes may want the same.
- PM: record the decisions above against D-036.
