# ws/hearth-loop

Feedback round 1: gathering as one gesture, berries as healing, and something to do at the
hearth while work is under way. Brief: `_round1.md`, section "ws/hearth-loop", plus two PM
additions (the cold first-time review, 11 findings; the full-run playtest, a to e).

## Log

- Branch `ws/hearth-loop` was cut from `main` at `58ec981` (the worktree's own branch was
  behind `af08fb7`, so the branch was made from `main` rather than by merging it).
- Gathering: one press picks once (`pickSeconds`); holding keeps picking until the node is
  empty or the pack has just filled. A gold ring fills round the node while a pick is in
  progress, each pick pops its goods to the pack chip or the store, and one toast sums the
  run up. Reach is `pickReach` from the node's middle, and nodes are solid, so "next to it"
  works and the traveller no longer stands on a bush.
- Berries: picked berries fill the pack first and the rest goes to the store (one rule, in
  `gatherByHand`). The pack chip says "Pack 2 of 4" with a "+ heals you" mark; the store row
  is labelled "In the store". With room in the pack and food in the store, one press at the
  store (or setting out at the sign) tops the pack up. A light pack at the sign gets one
  line and a two-button page ("Set out anyway" / "Pick more") when bushes still hold
  berries; leaving is never blocked.
- Next thing to do (`guide.ts`, `nextGoal`), in order: place or raise an untended plan; a
  homeless keeper's nest; choose a blessing; a keeper's trouble in the ledger; build the
  work building a keeper lacks (when the store can pay); have gear made (when affordable);
  lend a hand to a build under way; carry waiting goods; fill the pack (store, else bushes);
  gather what the lacking work building needs; "Set out: work carries on while you are
  away"; rest until morning.
- Helping: holding E at a site or at a bench where gear is being made adds the traveller's
  effort (fill ring, knocks, sparks, "Your hands make the work go faster").
- Notices: a note ticks down under a panel too, the blessing-slot note shows only when a
  second slot really opened, first-time one-liners for keeper, blessing, dusk and light.
- The first Hollow stands outside the warm circle; the gold marker is where to stand to
  strike it, on the hearth side.
- Key presses after a panel closes: the 0.25 s dead time is one frame now, and the closing
  panel lets go of the focus at once.
- e2e: three new tests (gathering, the road sign, the next-thing chip) and the two old ones
  adapted.

## Decisions

- Nest first, blessing second, after a keeper comes home (the hearth chip's order).
- Holding E at a bush with a full pack keeps picking for the store, and the prompt says so
  ("Pack full. Press E to pick for the store"); the hold stops once, at the moment the pack
  fills, so the player sees it.
- The light-pack page appears only when bushes at home still hold berries: with none to
  pick there is nothing to send the player back for, so a hint line says it and the map
  opens.
- "Rest until morning" is the last goal, and only with keepers home; the sign's hint says
  that work carries on while away whenever a plan or a craft is under way.
- Jobs whose building is missing stay listed in the ledger, with a line that says which
  building the job needs (hiding them would hide why the keeper is idle).
- Advice to an idle keeper is drawn in neutral ink; the warning colour is for hungry, tired,
  out of goods and a full site.
- The keeper reconcile on resume stays: `flow.toHearth()` in this worktree does not seat
  befriended keepers. Remove `reconcile()` in `scenes/hearth/index.ts` after merging if
  main's flow does.

## Numbers changed (`content/hearth.ts`, all new)

| Name | Value | Meaning |
| --- | --- | --- |
| `travellerCraftRate` | 1 | effort per second the traveller adds at a bench making gear |
| `pickSeconds` | 0.45 | seconds one pick by hand takes |
| `pickReach` | 150 | world px from a node's middle within which it can be picked |
| `fewBerries` | 3 | below this the sign says the pack is light |

No existing number was changed. `gatherByHand` now returns `{ res, n, packed, stored }` and
packs berries first; new rules: `helpCraft`, `craftAt`, `packRoom`, `topUpPack`.

## Facts checked

- Hearth work advances while away: true. `game/run.ts` `applyHomecoming` calls
  `simulateAway` (two days for an expedition, one after falling) and the homecoming page
  lists what was done. The sign and the objective chip now say so.
- Meadow berries: in this worktree `flow.finishBefriend` ignores `berriesSpent`, so berries
  offered are not taken from the pack. The PM reports main's flow charges them now.

## Requests (files this workstream does not own)

1. `content/lines/journey.ts` `journey.next.slot`: 'Set {blessing} in the empty slot at the
   hearthstone.' disagrees with the hearth chip when the new keeper has no nest. Wording to
   use when the keeper is homeless: 'Give {keeper} a nest, then set {blessing} at the
   hearthstone.' (keep the present line when it already has one).
2. `content/lines/hearth.ts`: `home.rank` and `no.rank` still say "Hearth Lv" (the plans page
   shows "Needs Hearth Lv 3."); use "hearth level {rank}". `home.idle.noBuilding` ("…had
   little to do. Set down the sawmill plan…") should not promise a plan the store cannot pay
   for; the morning page now adds a line saying what to gather, but the sentence itself is
   in that file.
3. `content/lines/ui.ts`: `ui.hud.hearthRank` 'Hearth Lv {rank}' (pinned by a test; the hearth
   HUD uses its own line now), `ui.hearthstone.bench` 'On the bench' (the hearth panel uses
   'Waiting here, not carried'), `ui.keeper.twigjack.joins` 'Twigjack will haul for the
   hearth' (it hauls only goods that buildings have made, not logs lying about: 'Twigjack
   will work for the hearth…' would be true).
4. `game/flow.ts`: charge pack berries offered in the meadow, and seat befriended keepers in
   `toHearth()` (both reported done on main; not in this worktree).
5. Engine (note only): a key pressed while a closing panel's button still has the focus is
   the button's and never reaches the game. The hearth blurs it on close; other scenes with
   panels may want the same.
