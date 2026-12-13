# Road polish, round 8 (`ws/road-polish-r8`)

The pass that makes each road read to a first-time player with no manual. Answers the playtest
note "we need a bit more interesting level traversals they are all the same" from the reading
side: the road lanes built the new things, this lane makes each one say what it is.

## The cold look

All 14 road glades were opened by the dev route at 1280×720 and 667×375 and walked; screens are
in `docs/design/screens/local/road-polish-r8/` (`before/` is the first pass). For each: would a
stranger know what to do, what the thing is, and why they were hurt?

| Glade | What a stranger sees | Verdict | Done |
|---|---|---|---|
| High Draught 1 | Wind streaks across a lane, chevrons on the ground, a gold marker | Reads | Wind streaks no longer draw inside scree and terrace walls |
| High Draught 2 | Gusts, a sliver of wall by the charger | Reads; the sliver looks odd | Left: the charger lesson is measured against that sliver (see Requests) |
| Greenwake 1 | "Light the way", seed stones, a marked first lamp | Reads | none |
| Greenwake 2 | Same, a long quiet stretch | Reads, thin | A second pack fills the quiet stretch (clear time down 5.5 s) |
| Low Fens 1 | Marsh lamps, a lit ring showing reach | Reads | none |
| Low Fens 2 | Waves across the causeway | Reads | Wave cue has its own voice |
| Shalefall 1 | Stones fall in frost rings | Reads; frost rings kept falling after the glade was freed | Freed glade stops them at once |
| Shalefall 2 (reach) | A slide down a gully; chip said "Follow the gold marker" | Untrue to the goal | Chip says "Reach the bottom" |
| Cinder Steps 1 | Vents hiss on a beat | Reads; the hiss was the low-flame warning sound | Own warn and land cue |
| Cinder Steps 2 | A kiln breath turning; at its foot a dark lamp post, "light the lamp" | Did not read: nothing said the post belongs to the kiln | Iron floor plate with a lever, "Hold … to bank the kiln"; a banked kiln is drawn shut with an ember line |
| Stormfield 1 | Rods, moths on a line | Reads | none |
| Stormfield 2 | Chests round the first rod's lamp; "gather" came before "light" | Wrong first offer | Loot moved clear of the rod; glade widened to keep its length |
| Ringworks 1 | Ring stones in order; hall doors drawn as hedge | Doors lied about what they are | Iron banded sliding doors |
| Ringworks 2 | An empty dark hall with a marker | Thin | Left (see Left undone) |

Across all of them:

- A gate's last lamp lit, then a tap beyond it: "No way there" for about a quarter second. The
  scene now waits out the opening before it answers.
- The hold prompt names what the hold will do (light, bank, gather), not a general "use".
- After a glade is freed, stones, vents and kilns went on drawing frost and sounding warnings
  while doing no harm. That read as a bug. They now stop on the frame the glade is freed
  (rules), and each settles with a short gold ring and a breath of smoke (0.9 s; not drawn
  under reduced motion).

## The known items

1. The reach glade (Shalefall 2, the only one): true objective line
   (`expedition.objective.reach`, "Reach the bottom"), `data-reach` on the scene root. Done.
2. Kiln plate: own skin, own prompt, banked kiln drawn banked. Done.
3. Ringworks doors: own skin (`DOOR` colours, neither frost nor gold). Done.
4. Wind streaks inside scree and terrace walls: gone (streaks only over drops and water). Done.
5. Stormfield 2 loot at the first rod: moved. Done.
6. "No way there" as a gate opens: fixed in the scene (the rule's timing is unchanged; changing
   it moved the campaign numbers).
7. Warden guard packs 600 px from the start: **not done.** Measured over eight seeds with the
   packs moved back: Cinder Steps hurt 74.1 % (bound 70) and Stormfield fell under its time
   floor. It does not fit without retuning the Warden fights, which is not this lane's. Only the
   constant `WARDEN_GROUND` in `content/regions/kit.ts` is kept, unused by any stage.
8. Freed glade reads as safe: done (above).
9. Sound: `roadGrit` (stone warn), `roadHiss` (vent and kiln warn), `roadClank` (plate banked),
   and each pulse kind now warns and lands with a different recipe, not a pitch shift of one.
   All three sit in the `action` class (−18.4, −18.7, −18.1) and the headroom test holds. Warden
   moves already carry a second voice; left as they are.
10. Campaign margins: see the table.

## Numbers (campaign bot, eight seeds)

Road clear time, seconds, and share of flame lost. Bounds: 128 s to 240 s.

| Road | Before | After | Hurt before | Hurt after |
|---|---|---|---|---|
| High Draught | 135.6 | 135.6 | 53.8 % | 53.8 % |
| Greenwake | 186.7 | 181.0 | 67.9 % | 62.3 % |
| Low Fens | 172.1 | 172.1 | n/c | n/c |
| Shalefall | 161.5 | 161.5 | n/c | n/c |
| Cinder Steps | 195.1 | 194.7 | 62.5 % | 62.5 % |
| Stormfield | 182.6 | 185.8 | 67.0 % | 66.8 % |
| Ringworks | 148.1 | 148.1 | 35.8 % | 35.8 % |

Per stage after (s): High Draught 33.5 / 32.2 / 69.9; Greenwake 42.4 / 46.0 / 92.6 (stage 2 was
51.5); Low Fens 40.6 / 32.9 / 98.6; Shalefall 46.6 / 29.3 / 85.6; Cinder Steps 51.2 / 48.5 /
95.0; Stormfield 46.5 / 45.6 / 93.7 (stage 2 was 42.4); Ringworks 70.9 / 77.2.

Margins the campaign test asserts: Stormfield time +2.5 s → +6.1 s; Low Fens +0.4 s → +6.1 s;
Shalefall +4.4 s (unchanged); Stormfield light max 1.20 → 1.09. Ringworks hurt is unchanged at
35.8 %: the Ringwright fight sets it and no glade change moved it.

These were measured after the first merge of `pm/merge-hearth` and before the rule that stops
harmful pulses when a glade is freed. That rule only acts after a stage is cleared, and the
campaign test passes with it, but the table was not measured again.

## Left undone

- Item 7 (above).
- Ringworks hurt margin (above).
- Ringworks 2 is an empty hall with a marker. It wants a thing of its own; that is design, not
  polish.
- Rod lamps still say "light the lamp". The bolt lesson says "light a rod lamp", so the two
  agree; a rod skin for the prompt would be better.
- The touch Use button has no mark for "bank" and shows the plain use mark (`ui/touch.ts` is
  not this lane's).
- The new door, plate, banked kiln and settling ring were looked at only through the e2e
  screenshot of the kiln plate; the Ringworks door has no after-screenshot.

## Requests

- Wardens: the Ringwright fight decides Ringworks' hurt share; the Ashmother fight (about 46 %
  alone) is what blocks moving guard packs back on Cinder Steps.
- Wardens: the Ringwright's arena is drawn round (1800, 800) while it stands at (1250, 750).
- Walls: the High Draught 2 sliver stays because `road-lessons` measures the charger against it.
- Touch: a `VERB_ICON` entry for "bank".
- Tests: several campaign bounds are decided by seed luck at eight seeds (margins under 5 s).

## A contract change for the PM to number

`stepPulses` (`rules/combat/pulses/index.ts`) now marks every harmful pulse other than a bolt as
stopped on the first step after the stage is no longer active. Before, stones, vents and kilns
kept their clock and their warn and land events after a clear, and only the harm was withheld.
Not written into `docs/DECISIONS.md` here, so that two lanes do not take the same number.

## Ran

See the hand-back for counts; `pnpm check`, one `pnpm build`, and the road tests of
`expedition.spec.ts` by `-g`, once.
