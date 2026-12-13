# design-r8c: menus, place cards, the hearth screen, upgrades

Round 8. Docs only. Output: `docs/design/menus.md`. No game code changed.

## Done

- Read the brief, D-042 to D-056, `no-carry.md`, `gear-and-craft.md`, the UI kit, the hearth
  scene, the touch layer and the craft-r7 branch (`ws/craft-r7`, from an archive copy).
- Played the base (`pm/merge-hearth` at `642146f`) and craft-r7 at 667×375 touch and 1280×720
  keys with scripts: every panel opened and shot, a stand at every kind of place with the prompt
  and the button word recorded.
- Scope added by the PM, 1: "pack contents menu on left side covers working pets details".
  Reproduced and measured: the pack chip sits on the keepers strip on right-handed phones from
  two keepers on, and wholly covers a row from three (667×375, 740×360, 844×390). Not on the
  left hand, 1180×820 or 1280×720. Designed a fixed-place hearth screen and a test rule.
- Scope added by the PM, 2: "overall upgrade clarity is still low menu wise". Listed everything
  that can be improved, designed one upgrade row for all of it, a "Ready now" line under the
  tabs, and a five-second test.
- Wrote the inventory, the menu, the upgrade row, gear, the place card, the hearth screen,
  wireframes at both sizes, the build plan in two lanes, what happens to craft-r7's work, six
  proposed decisions, two amendments and eleven open questions with recommendations.

## Checked and not checked

- Checked by playing or measuring: every panel and prompt in the inventory on both builds at the
  two sizes; the pack chip overlap at five sizes, 0 to 6 keepers, both hands, pack empty and
  full.
- Read from code, not played: the pad; costs, levels, warmth numbers.
- Not checked: real phones (emulation only); text above 100% on the hearth screen; pairs of
  hearth screen boxes while a prompt shows; whether time runs under a panel at home; whether a
  save can hold key bindings; yields per day (the wireframes' numbers are examples); gear piece
  names other than "Bound staff" (examples).
- One thing seen once and not followed up: on the craft-r7 phone run the B key opened nothing
  after input had turned to keys mid-run. Not claimed as a finding.
- `pnpm check` and `pnpm build` were not run: no code changed.

## Screens and scripts (git-ignored)

`docs/design/screens/local/design-r8c/`: `shoot.mjs`, `places.mjs`, `dom.mjs`, `hud.mjs`,
`clean.mjs`; `base/` and `r7/` shots and notes; `r7/hud/hits-*.txt` and `r7/hud/clean-667-k3.png`
(the pack chip on the third keeper's row).

## Requests

- PM: record D-057 to D-062 and the two amendments (D-044 Close position, D-056 hearthstone as a
  page) if accepted; answer open questions 1, 2, 4 and 5 before the build starts.
- hearth-r8: fold no-carry's commit 4 into lane B of this plan; it touches the same HUD code.
- Whoever owns the road HUD: place the pack count on the Eat control by the same no-overlap rule.
