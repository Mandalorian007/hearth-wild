# ws/combat-feel log

Round 1 brief: `docs/workstreams/_round1.md` (section "ws/combat-feel") plus the PM's 13-point
first-time-player review and the note on `docs/design/balance.md`.

## Decisions

Strike
- **Auto-target, all around.** Pressing strike picks the best live Hollow or Warden within 250 px
  of the traveller, in any direction, turns to it and swings. Score = distance, minus 45 if it is
  roughly where the stick/mouse leans, minus 170 for a Warden, plus 90 for a Warden's companion,
  plus 220 for anything that cannot be hurt right now (wick-lit, stone shell). So the Warden wins
  whenever both it and its companion are in range. With nothing in range the swing goes where the
  traveller faces/walks (a mouse click still aims it then). Explicit aim only leans the choice; it
  never overrides it. Numbers: `TRAVELLER.autoAim` in `content/blessings.ts`.
- **Step-in.** A swing at a target a little out of reach carries the traveller up to 130 px toward
  it (stops 28 px short of touching), so a strike that looks like it should land does.
- **Wider swing.** Reach 140, half-arc 75°. The hearth scene reads the same numbers.
- **Tap and hold both work.** A tap is remembered for 0.32 s, so tapping during the end of a swing
  still chains the next one; holding keeps swinging.
- **Third swing knocks back** (40 px) and every hit rocks the struck Hollow in the picture.
- **A miss says so.** A swing that touches nothing emits `whiff`: a thin pale ring and a soft
  swish, neither gold nor frost. A swing on something that cannot be hurt emits `shielded`: a cold
  spark, the `deny` clink and a first-time hint naming the reason.
- **Target mark.** The current target wears a gold ground ring and a gold chevron over its head.

Hollows and Wardens
- **A Warden can always be hurt**, except Cairn's stone shell and anything lit by a Wick. There are
  no other closed windows, so the rule shown is: every hit chips the frost bar (the bar jumps on
  each hit). The exceptions are drawn as frost rings and answer with the clink.
- **Companion stays down.** A broken companion stays `still` for the rest of the fight (grey,
  smaller, faded, never targeted) and breaking it staggers the Warden for 3 s. `companionRises` is
  gone from the rules.
- **Summons are finite.** Wicks: 2 per fight. Flits: 3 calls of 2. Tested in
  `rules/combat/mechanics.test.ts`.
- **Warden guards** (bot seconds, seeds 1–8): Gale 900 (42 s), Briar 1050, Sluice 1400 (45 s),
  Cairn 1450 (43 s), Ashmother 1700, Glass 2200 (47 s), Ringwright 3000 (60 s). Gale's companion is
  smaller (hp 44, scale 1.1).
- **Respite after a blow.** After the traveller is hurt, Hollows hold their next attack for a
  moment, longest in High Draught (`HOLLOW_SCALE.*.respite`).
- **First glade is gentle.** High Draught stage 1: one Hollow first, a longer first pause, and the
  first frost on the ground plays at 0.35 speed for up to 7 s (until the player sidesteps) so the
  hint can be read. A player who stands still for 10 s there loses about 16 flame.
- **Region scales** in `content/enemies.ts` were retuned for Greenwake, Cinder Steps and Ringworks
  so that `rules/campaign.test.ts` (not mine) still holds with the stronger strike.
- **Bodies keep apart.** The traveller and live Hollows are pushed apart softly, and the traveller
  is drawn in front of a Hollow standing just below them, with a gold ring at their feet.

Stage picture and HUD
- **Gusts are wind, not frost.** High Draught's gusts only blow during an encounter and are drawn
  as pale streaks (they shove, they never hurt). This was the unexplained pale-blue lane.
- **Your wind is warm.** Friendly hazards and wind blessings are drawn in a pale warm tint
  (`WARM_WIND` in `scenes/expedition/draw.ts`), not `EL.wind`, which sits too near frost.
- **Frost stays frost under the lantern.** Hollow hearts, the Warden's ring and telegraph edges
  are drawn on the unlit fx layer, placed from a per-sprite table (`SHAPES` in `draw.ts`).
- **The Warden is the goal.** Gold name tag over the Warden while its ring holds; the HUD bar is a
  compact row; both go when it kneels. The companion gets only a faint glow, no ring.
- **Hollow health.** A hurt Hollow shows a small frost bar over its head.
- **The way on** is a gold beacon (ring, beam, chevron) plus the edge arrow, which also stands by
  the traveller when the marker is on screen but far, from the first frame.
- **Gathering in a stage is one press** (reach 125 px, hold keeps picking as you walk), prompt
  "Press {key} to gather {what}", gold ring on the node in reach.
- **Berries.** While the flame is low and there is food, the prompt "Your flame is low. Eat a
  berry ({key})." stays up; eating flashes a warm ring, motes and a glow on the flame bar. With an
  empty pack it says berries grow at the hearth.
- **Taking the ring.** After the Warden kneels, the cracked ring flies to the traveller with the
  line "You take the cracked ring. It goes home with you."
- **Words.** "Stage N of M"; the Warden stage reads "The Warden's ground". The carry chip is
  labelled "Light". The tonic slot hides until a tonic is owned. The fall banner says "Stages you
  finished stay cleared. This one starts again."
- Camera keeps 300 px of room at the top so the fight does not sit under the HUD.

## Requests (files I do not own)

- `content/lines/ui.ts` `ui.fall.body` (and `game/flow.ts` `fall()` comment): the homecoming says
  cleared ground stays cleared, but the stage you fell in restarts. Suggested wording: "You wake
  at your hearthstone at dawn. Stages you finished stay cleared. This one starts again."
- `art/painters/hollows.ts`: every Hollow, companions included, paints a ring eye, and a
  companion's is as large as the Warden's ring. The scene now leaves the companion's unringed and
  dim, but the sprite still has it. Suggest a slit or ember for companions. Hollow slit eyes also
  take the lantern's warm light (they are lit sprites); an unlit eye layer would fix it at source.
- Engine: `Calling [RenderPassEncoder "warm"].Draw with a vertex count of 0` comes from the
  engine's pipeline warm-up pass, not from the expedition scene. Not fixable in my files.
- `content/regions.ts`: untouched. The first-glade gentleness is done in rules
  (`FIRST_GLADE` in `content/enemies.ts`); if the first wave should literally be one Hollow in the
  data, that edit is there.
- `content/lines/combat.ts` `prompt.gather` ("Hold {key} to gather") is no longer used by the
  expedition scene; check the hearth before deleting.
- `docs/design/game-design.md` §3 and `docs/DECISIONS.md`: copy the decisions above (auto-target,
  companion stays down, finite summons, press to gather in stages).
- `docs/design/balance.md` "Left as measured": Gale's dash is unchanged at 14; the respite after a
  blow and the shorter fight are what changed its cost. Shalefall glade 2 and the bare-lantern
  finale are unchanged.
