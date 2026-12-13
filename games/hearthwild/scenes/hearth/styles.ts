/**
 * The hearth's own stylesheet (hearth-scene): the heads-up chips and the home panels, on top
 * of the parchment kit. Design px (1920×1080), scaled like the kit's sheet. Gold is the
 * accent. Frost appears in exactly two places, both harm: the warning for a plan held outside
 * the warm light, and the arrow toward a Hollow that is off the page.
 */
import { scaleFontSizes, toFrameUnits } from '@thunderclap-engine/engine/ui';
import { PALETTE } from '../../ui/theme';

const CSS = /* css */ `
.tc-overlay .hw-hearth { pointer-events: none; }
.tc-overlay .hw-hearth [hidden] { display: none !important; }
.tc-overlay .hw-hearth button, .tc-overlay .hw-hearth [data-click] { pointer-events: auto; }
.tc-overlay .hw-hearth img { display: block; flex: none; image-rendering: auto; }

/* ── The left column (menus.md §6): objective, stock, keepers, news. Each has its row. ── */
.tc-overlay .hw-hearth-goal {
  position: absolute; left: 28px; top: 24px; width: var(--hw-col);
  display: flex; flex-direction: column; gap: 12px; align-items: flex-start;
}
/* The first two rows may reach past the column, as far as the hearth's box. */
.tc-overlay .hw-hearth-goal .hw-objective {
  font-size: 30px; padding: 12px 28px; box-sizing: border-box;
  width: max-content; max-width: var(--hw-top-room); white-space: normal;
}
.tc-overlay .hw-hearth-count {
  font-variant-numeric: tabular-nums; padding: 2px 14px; margin-left: 6px;
  background: var(--hw-dusk); color: var(--hw-text); border-radius: 999px; font-size: 24px;
}
.tc-overlay .hw-hearth-count:empty { display: none; }
/* One row, never two: a picture and a number (the name is on the store's card). */
.tc-overlay .hw-hearth-stock {
  display: flex; flex-wrap: nowrap; gap: 10px; width: max-content; max-width: var(--hw-top-room);
}
.tc-overlay .hw-hearth-stock .hw-chip {
  font-size: 22px; padding: 4px 14px 4px 8px; gap: 6px; box-shadow: 2px 3px 0 var(--hw-ink-soft);
  flex: 0 1 auto; min-width: 0; white-space: nowrap;
}
.tc-overlay .hw-hearth-stock .hw-chip > span { display: none; }
.tc-overlay .hw-hearth-stock .hw-chip b { font-variant-numeric: tabular-nums; font-size: 26px; }
.tc-overlay .hw-hearth-stock .hw-chip[data-bump] { animation: hw-hearth-bump 420ms ease-out; }
@keyframes hw-hearth-bump {
  0% { transform: scale(1); background: var(--hw-glow); }
  40% { transform: scale(1.14); background: var(--hw-glow); }
  100% { transform: scale(1); }
}
/* The news: what is being made, then the newest note. Not there when it has nothing. */
.tc-overlay .hw-hearth-news { display: flex; flex-direction: column; gap: 8px; width: 100%; align-items: stretch; }
.tc-overlay .hw-hearth-news:not(:has(> :not([hidden]))) { display: none; }
.tc-overlay .hw-hearth-news .hw-gearchip { margin: 0; align-self: stretch; box-sizing: border-box; }
.tc-overlay .hw-hearth-news .hw-gearchip .hw-bar { min-width: 0; }
.tc-overlay .hw-hearth-note {
  font-size: 23px; padding: 8px 16px; margin: 0; box-sizing: border-box; line-height: 1.2;
  border-left: 10px solid var(--hw-lantern); animation: hw-hearth-in 260ms ease-out;
}
.tc-overlay .hw-hearth-note p { margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tc-overlay .hw-hearth-note[hidden] { display: none; }
@keyframes hw-hearth-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; } }

/* ── Top right, left of the Menu button: the hearth's box, the clock a line of it ───── */
.tc-overlay .hw-hearth-home { position: absolute; right: 28px; top: 24px; }
.tc-overlay .hw-hearth-rank-top { display: flex; align-items: center; gap: 16px; }
.tc-overlay .hw-hearth-rank .hw-hearth-clock {
  gap: 8px; padding: 0; border: 0; background: none; box-shadow: none; font-size: 22px; font-weight: 600;
  color: var(--hw-ink);
}
.tc-overlay .hw-hearth-sun {
  width: 24px; height: 24px; border-radius: 50%; border: 3px solid var(--hw-ink); flex: none;
  background: var(--hw-lantern);
}
.tc-overlay .hw-hearth-clock[data-phase="dawn"] .hw-hearth-sun { background: linear-gradient(0deg, #d98a2b 50%, #fff3c9 50%); }
.tc-overlay .hw-hearth-clock[data-phase="dusk"] .hw-hearth-sun { background: linear-gradient(180deg, #d98a2b 50%, #6a5a7a 50%); }
.tc-overlay .hw-hearth-clock[data-phase="night"] .hw-hearth-sun {
  background: #f4ecd6; box-shadow: inset -9px -3px 0 #6a5a7a;
}
.tc-overlay .hw-hearth-day {
  width: 80px; height: 12px; border: 2px solid var(--hw-ink); border-radius: 999px; overflow: hidden;
  background: linear-gradient(90deg, #f0e3c4 0%, #f0e3c4 60%, #d9a05a 60%, #d9a05a 70%, #5a5068 70%);
  position: relative; flex: none;
}
.tc-overlay .hw-hearth-day i {
  position: absolute; top: -2px; bottom: -2px; width: 5px; margin-left: -2px;
  left: calc(100% * var(--f, 0)); background: var(--hw-ink);
}
.tc-overlay .hw-hearth-rank {
  display: flex; flex-direction: column; gap: 6px; align-items: flex-end;
  background: var(--hw-paper); border: 3px solid var(--hw-ink); color: var(--hw-ink);
  border-radius: var(--hw-wobble-soft); padding: 8px 18px 10px;
  box-shadow: 2px 3px 0 var(--hw-ink-soft);
}
.tc-overlay .hw-hearth-rank .hw-meter-track { width: 240px; height: 22px; }
.tc-overlay .hw-hearth-rank .hw-flame { width: 26px; height: 36px; }
.tc-overlay .hw-hearth-rank-title { font-size: 28px; font-weight: 700; color: var(--hw-ink); white-space: nowrap; }
.tc-overlay .hw-hearth-rank-sub { font-size: 21px; color: var(--hw-ink); font-weight: 600; }
.tc-overlay .hw-hearth-rank[data-bump] { animation: hw-hearth-glow 1400ms ease-out; }
@keyframes hw-hearth-glow {
  0% { box-shadow: 0 0 0 rgba(255, 217, 131, 0); }
  25% { box-shadow: 0 0 46px rgba(255, 217, 131, 0.95); }
  100% { box-shadow: 0 0 0 rgba(255, 217, 131, 0); }
}

/* ── Left: who lives here. One row each, up to six; never two columns. ───────────────── */
.tc-overlay .hw-hearth .hw-hearth-keepers { display: flex; flex-direction: column; gap: 6px; flex: none; width: 100%; }
.tc-overlay .hw-hearth-keepers:empty { display: none; }
.tc-overlay .hw-hearth-keeper {
  display: flex; align-items: center; gap: 10px; text-align: left; cursor: pointer;
  font-family: var(--tc-font-body); color: var(--hw-ink); background: var(--hw-paper);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 2px 3px 0 var(--hw-ink-soft); padding: 2px 14px 2px 6px;
  width: 100%; min-width: 0; box-sizing: border-box;
}
.tc-overlay .hw-hearth-keeper:hover { background: var(--hw-parchment-hi); }
.tc-overlay .hw-hearth-keeper div { min-width: 0; }
.tc-overlay .hw-hearth-keeper b { display: block; font-size: 22px; line-height: 1.15; }
.tc-overlay .hw-hearth-keeper span {
  display: block; font-size: 19px; line-height: 1.15; opacity: 0.85;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
/* A full house: one line each, so the list stays clear of the prompt at the foot. */
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper img { width: 34px; height: 34px; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper div { display: flex; gap: 10px; align-items: baseline; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper b { font-size: 20px; flex: none; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper span { font-size: 18px; }
/* Needs something: gold, because it is yours to see to. */
.tc-overlay .hw-hearth-keeper[data-care] { border-left: 10px solid var(--hw-lantern); }
.tc-overlay .hw-hearth-keeper[data-care] span { opacity: 1; font-weight: 600; color: #7c3320; }

/* ── Bottom: the prompt, the buttons, the pack ───────────────────────────── */
.tc-overlay .hw-hearth-prompt {
  position: absolute; bottom: 150px;
  display: flex; flex-direction: column; align-items: center; gap: 10px;
}
/* The box is as wide as its words, so it says truly what it covers. */
.tc-overlay:not([data-input="touch"]) .hw-hearth-prompt {
  left: 50%; transform: translateX(calc(-50% + var(--aside, 0px))); width: max-content; max-width: 60%;
}
.tc-overlay .hw-hearth-prompt .hw-chip { font-size: 30px; padding: 10px 28px; position: relative; overflow: hidden; }
.tc-overlay .hw-hearth-prompt .hw-chip[hidden] { display: none; }
.tc-overlay .hw-hearth-prompt .hw-chip::after {
  content: ''; position: absolute; left: 0; bottom: 0; height: 8px;
  width: calc(100% * var(--hold, 0)); background: #d98a2b;
}
.tc-overlay .hw-hearth-prompt .hw-chip[data-tone="quiet"] {
  background: rgba(42, 33, 48, 0.86); color: var(--hw-text); font-weight: 500; font-size: 26px;
}
.tc-overlay .hw-hearth-prompt .hw-chip[data-tone="why"] {
  background: #e8d9b4; border-style: dashed; font-weight: 500; font-size: 26px;
}
.tc-overlay .hw-hearth-prompt .hw-chip[data-tone="cold"] {
  background: rgba(31, 26, 40, 0.94); color: ${PALETTE.frost}; border-color: ${PALETTE.frost};
  box-shadow: 0 0 18px rgba(191, 238, 230, 0.45); font-weight: 600; font-size: 27px;
}
/* A Hollow off the page: a frost arrowhead on the page's edge toward it. Frost, because it is
   harm. The element is a point (moved and turned by the HUD); the head inside it pulses. */
.tc-overlay .hw-hearth-arrow {
  position: absolute; left: 0; top: 0; width: 0; height: 0;
  filter: drop-shadow(0 0 2px var(--hw-ink)) drop-shadow(0 0 3px var(--hw-ink)) drop-shadow(0 0 16px rgba(191, 238, 230, 0.9));
}
.tc-overlay .hw-hearth-arrow i {
  position: absolute; left: -66px; top: -46px; width: 110px; height: 92px; background: ${PALETTE.frost};
  clip-path: polygon(0 0, 100% 50%, 0 100%, 26% 50%);
  animation: hw-hearth-arrow 900ms ease-in-out infinite;
}
/* The straw Hollow off the page while a try is asked for: the same arrowhead, smaller and gold,
   because it is yours and safe. */
.tc-overlay .hw-hearth-arrow[data-tone="gold"] {
  filter: drop-shadow(0 0 2px var(--hw-ink)) drop-shadow(0 0 3px var(--hw-ink)) drop-shadow(0 0 14px rgba(255, 217, 131, 0.9));
}
.tc-overlay .hw-hearth-arrow[data-tone="gold"] i {
  left: -56px; top: -38px; width: 90px; height: 76px; background: #f6b93b;
}
.tc-overlay .hw-hearth-arrow[hidden] { display: none; }
@keyframes hw-hearth-arrow {
  0%, 100% { transform: translateX(-14px) scale(0.9); opacity: 0.8; }
  50% { transform: translateX(10px) scale(1.08); opacity: 1; }
}
/* The chip that asks for a page of the book is a button: it glows. */
.tc-overlay .hw-objective[data-want] {
  pointer-events: auto; cursor: pointer;
  animation: hw-hearth-want 1600ms ease-in-out infinite;
}
.tc-overlay .hw-hearth[data-prompt="put-away"] .hw-hearth-prompt .hw-prompt { pointer-events: auto; cursor: pointer; }
@keyframes hw-hearth-want {
  0%, 100% { box-shadow: 4px 5px 0 var(--hw-ink-soft), 0 0 0 rgba(255, 217, 131, 0); }
  50% { box-shadow: 4px 5px 0 var(--hw-ink-soft), 0 0 34px rgba(255, 217, 131, 0.95); }
}
/* The road's action slots, in the road's place: foot of the page, in the middle. Eat is the
   last of them at home (nothing is carried, so there is no pack chip). */
.tc-overlay .hw-hearth-fight {
  position: absolute; left: 50%; transform: translateX(-50%); bottom: 30px; width: max-content;
  display: flex; align-items: center; gap: 18px;
}
.tc-overlay .hw-hearth-fight .hwx-bar[data-off] { opacity: 0.45; filter: grayscale(0.8); }
/* The prompt stands above the slots (by touch the slots are the thumb's buttons instead). */
.tc-overlay:not([data-input="touch"]) .hw-hearth[data-fight] .hw-hearth-prompt { bottom: 212px; }
.tc-overlay .hw-hearth-eat { gap: 8px; font-size: 24px; }
.tc-overlay .hw-hearth-eat .hw-key { min-width: 38px; height: 38px; font-size: 21px; }
.tc-overlay .hw-hearth-eat b { font-variant-numeric: tabular-nums; font-size: 28px; }
.tc-overlay .hw-hearth-eat[data-empty] { opacity: 0.85; border-style: dashed; }
.tc-overlay .hw-hearth-eat[data-bump] { animation: hw-hearth-bump 420ms ease-out; }
.tc-overlay .hw-hearth-pack-note { font-size: 19px; font-weight: 700; color: #5a4326; }
.tc-overlay[data-input="touch"] .hw-hearth-eat { display: none; }
.tc-overlay .hw-hearth-stock-label { align-self: center; font-size: 20px; font-weight: 700; color: var(--hw-text); text-shadow: 0 2px 0 rgba(42, 33, 48, 0.8); white-space: nowrap; }
.tc-overlay[data-reduced-motion] .hw-hearth * { animation: none !important; }
.tc-overlay[data-reduced-motion] .hw-home-panel * { animation: none !important; }

/* ── Panels ──────────────────────────────────────────────────────────────── */
.tc-overlay .hw-home-panel { max-width: 1640px; }
/* The panel itself scrolls (D-044): no second scroller inside it. */
.tc-overlay .hw-home-panel .hw-live { padding: 4px 14px 10px 4px; }
.tc-overlay .hw-home-panel .hw-said {
  margin: 10px 0 0; padding: 8px 18px; font-size: 24px; font-weight: 600;
  border-left: 10px solid var(--hw-lantern); background: rgba(255, 250, 232, 0.7);
  border-radius: 4px 14px 12px 4px; animation: hw-hearth-in 220ms ease-out;
}
.tc-overlay .hw-home-panel .hw-said[hidden] { display: none; }
.tc-overlay .hw-home-panel .hw-said[data-tone="good"] { border-left-color: var(--hw-sage); color: #46602f; }
.tc-overlay .hw-home-panel .hw-said[data-tone="why"] { border-left-color: #b0563a; color: #7c3320; }
.tc-overlay .hw-home-panel p { margin: 0 0 10px; }
.tc-overlay .hw-home-panel .hw-lead { font-size: 26px; opacity: 0.85; margin-bottom: 16px; }
.tc-overlay .hw-home-panel .hw-dim { opacity: 0.72; font-size: 23px; }
.tc-overlay .hw-home-panel .hw-why { font-size: 23px; color: #7c3320; font-weight: 600; }
.tc-overlay .hw-home-panel .hw-advice { font-size: 23px; color: #5a4326; font-weight: 600; }
.tc-overlay .hw-home-panel .hw-good { font-size: 23px; color: #46602f; font-weight: 600; }
.tc-overlay .hw-home-panel .tc-button { min-height: 54px; padding: 4px 24px; font-size: 25px; }
.tc-overlay .hw-home-panel img { display: block; flex: none; }
/* Two abreast where two fit, one column on a narrow panel: never a card cut off at the edge. */
.tc-overlay .hw-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 560px), 1fr)); gap: 14px; }
.tc-overlay .hw-cards[data-gear] { grid-template-columns: repeat(3, minmax(0, 1fr)); width: 1560px; max-width: 100%; }
.tc-overlay .hw-cards[data-gear] .hw-card { gap: 6px 14px; padding: 12px 14px; }
.tc-overlay .hw-cards[data-gear] .hw-card h4 { font-size: 30px; flex-direction: column; gap: 2px; }
.tc-overlay .hw-cards[data-gear] .hw-cost { font-size: 20px; }
.tc-overlay .hw-card {
  display: grid; grid-template-columns: auto 1fr; gap: 6px 18px; align-items: start;
  background: rgba(255, 250, 232, 0.55); border: 3px solid rgba(42, 33, 48, 0.75);
  border-radius: var(--hw-wobble-soft); padding: 14px 18px;
}
.tc-overlay .hw-card[data-off] { background: rgba(120, 104, 96, 0.14); border-style: dashed; }
.tc-overlay .hw-card h4 {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px;
  line-height: 1.1; display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap;
}
.tc-overlay .hw-card h4 small { font-family: var(--tc-font-body); font-style: normal; font-size: 20px; opacity: 0.7; }
.tc-overlay .hw-card-body { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tc-overlay .hw-card-body p { margin: 0; font-size: 23px; line-height: 1.3; }
.tc-overlay .hw-card .hw-row { gap: 12px; margin-top: 4px; }
.tc-overlay .hw-tag {
  display: inline-block; font-size: 18px; font-weight: 700; padding: 1px 12px; border-radius: 999px;
  background: var(--hw-lantern); border: 2px solid var(--hw-ink); font-family: var(--tc-font-body); font-style: normal;
}
.tc-overlay .hw-costs { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 22px; }
.tc-overlay .hw-cost {
  display: inline-flex; align-items: center; gap: 6px; padding: 2px 12px 2px 6px;
  border: 2px solid var(--hw-ink); border-radius: 999px; background: #f4ecd6; font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.tc-overlay .hw-cost[data-short] { background: #ecd0c0; border-style: dashed; color: #7c3320; }
.tc-overlay .hw-bar {
  position: relative; height: 16px; min-width: 200px; border: 2px solid var(--hw-ink); border-radius: 999px;
  background: #1f1a28; overflow: hidden;
}
.tc-overlay .hw-bar i {
  position: absolute; left: 0; top: 0; bottom: 0; width: calc(100% * var(--v, 0));
  background: linear-gradient(90deg, #d98a2b, var(--hw-lantern) 60%, var(--hw-glow));
}
.tc-overlay .hw-ledger { border-collapse: collapse; width: 100%; }
.tc-overlay .hw-ledger th {
  text-align: left; font-size: 20px; text-transform: none; opacity: 0.7; font-weight: 600; padding: 0 18px 6px 0;
}
.tc-overlay .hw-ledger td {
  padding: 10px 18px 10px 0; border-top: 2px solid rgba(185, 151, 102, 0.7); vertical-align: middle; font-size: 23px;
}
.tc-overlay .hw-ledger td:first-child { font-weight: 700; }
.tc-overlay .hw-who { display: flex; align-items: center; gap: 10px; }
.tc-overlay .hw-ledger .hw-seg .tc-button { min-height: 46px; padding: 2px 14px; font-size: 21px; }
.tc-overlay .hw-ledger td .hw-dim { font-size: 19px; margin: 6px 0 0; max-width: 430px; }
/* The chosen job is gold: yours, like every other choice made here. */
.tc-overlay .hw-home-panel .hw-seg .tc-button[aria-pressed="true"] {
  background: linear-gradient(168deg, var(--hw-glow) 0%, var(--hw-lantern) 70%);
  color: var(--hw-ink); border-color: var(--hw-ink); font-weight: 700;
}
.tc-overlay .hw-slots { display: grid; grid-template-columns: repeat(4, minmax(250px, 1fr)); gap: 12px; }
.tc-overlay .hw-slot {
  display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-height: 120px;
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft); padding: 12px 14px;
  background: rgba(255, 250, 232, 0.6);
}
.tc-overlay .hw-slot[data-state="carried"] { background: linear-gradient(168deg, rgba(255, 217, 131, 0.85), rgba(242, 181, 74, 0.5)); }
.tc-overlay .hw-slot[data-state="empty"] { border-style: dashed; border-color: #b9781e; }
.tc-overlay .hw-slot[data-state="shut"] { border-style: dashed; opacity: 0.6; }
.tc-overlay .hw-slot b { font-size: 26px; line-height: 1.1; }
.tc-overlay .hw-slot small { font-size: 20px; opacity: 0.8; }
.tc-overlay .hw-slot p { margin: 0; font-size: 21px; line-height: 1.25; }
.tc-overlay .hw-slot .tc-button { margin-top: auto; }
/* The store's card is a list (D-055): a picture, a name, how many of how many, what it is for. */
.tc-overlay .hw-store-list { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.tc-overlay .hw-store-row { display: grid; grid-template-columns: 44px 170px auto auto 1fr; gap: 12px; align-items: center; font-size: 24px; }
.tc-overlay .hw-store-row b { font-size: 30px; font-variant-numeric: tabular-nums; min-width: 2ch; text-align: right; }
.tc-overlay .hw-store-row[data-full] b { color: #8a5a10; }
.tc-overlay .hw-store-row .hw-store-what { font-size: 21px; opacity: 0.8; }
.tc-overlay .hw-home-panel .hw-supper, .tc-overlay .hw-home-panel .hw-road { margin: 4px 0; font-size: 23px; }
.tc-overlay .hw-home-panel .hw-road { font-weight: 600; }
/* The place card (menus.md §5): its parts sit in one column, always in the same order. */
.tc-overlay .hw-place-panel .hw-live, .tc-overlay .hw-store-panel .hw-live { display: flex; flex-direction: column; gap: 12px; max-width: 1180px; }
.tc-overlay .hw-home-panel .hw-makes { display: flex; align-items: center; gap: 12px; margin: 0; font-size: 25px; }
.tc-overlay .hw-home-panel .hw-card-work { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 23px; }
.tc-overlay .hw-home-panel [data-part="needs"] p { margin: 0; }
.tc-overlay .hw-home-panel h3[data-part="level"] { margin: 4px 0 0; }
.tc-overlay .hw-report { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.tc-overlay .hw-report li { padding: 8px 16px; border-left: 8px solid var(--hw-ochre); background: rgba(255, 250, 232, 0.55); border-radius: 4px 14px 12px 4px; max-width: 1100px; }
.tc-overlay .hw-report li { animation: hw-hearth-in 320ms ease-out backwards; animation-delay: calc(90ms * var(--i, 0)); }
.tc-overlay .hw-report li[data-tone="good"] { border-left-color: var(--hw-sage); }
.tc-overlay .hw-report li[data-tone="care"] { border-left-color: #b0563a; }
`;

/**
 * The places themselves, in CSS px (not scaled with the picture): the column's width, the
 * room the Menu button keeps, and what changes on a short screen or in the left hand.
 */
const PLACES = /* css */ `
.tc-overlay .hw-hearth { --hw-col: 340px; --hw-top-room: calc(100vw - 600px); }
.tc-overlay:not([data-input="touch"]) .hw-hearth .hw-hearth-home { right: calc(28 * var(--tc-unit, 1px) + var(--hw-menu-room, 0px)); }
@media (max-width: 899px) {
  .tc-overlay .hw-hearth { --hw-col: 300px; --hw-top-room: calc(100vw - 300px); }
  .tc-overlay .hw-hearth .hw-hearth-stock { gap: 3px; }
  .tc-overlay .hw-hearth .hw-hearth-stock .hw-chip { padding: 1px 6px 1px 3px; gap: 3px; }
  .tc-overlay .hw-hearth .hw-hearth-stock-label { display: none; }
}
/* By touch the Menu button is the touch layer's, 48 px in the top corner: the box stands beside it. */
.tc-overlay[data-input="touch"] .hw-hearth .hw-hearth-home { top: 8px; right: 64px; }
.tc-overlay[data-input="touch"] .hw-hearth .hw-hearth-goal { top: 8px; left: 8px; gap: 5px; }
.tc-overlay[data-input="touch"] .hw-hearth .hw-hearth-keepers[data-many] { display: flex; }
/* A short screen: the keepers are a row of faces, 44 px each. */
@media (max-height: 599px) {
  .tc-overlay .hw-hearth .hw-hearth-keepers.hw-hearth-keepers { flex-direction: row; gap: 4px; width: max-content; }
  .tc-overlay .hw-hearth .hw-hearth-keepers .hw-hearth-keeper {
    width: 44px; height: 44px; min-height: 44px; padding: 0; justify-content: center; position: relative;
  }
  .tc-overlay .hw-hearth .hw-hearth-keepers .hw-hearth-keeper div { display: none; }
  .tc-overlay .hw-hearth .hw-hearth-keepers .hw-hearth-keeper img { width: 32px; height: 32px; }
  .tc-overlay .hw-hearth .hw-hearth-keepers .hw-hearth-keeper[data-care] { border-left-width: 3px; }
  .tc-overlay .hw-hearth .hw-hearth-keepers .hw-hearth-keeper[data-care]::after {
    content: ''; position: absolute; right: -3px; top: -3px; width: 12px; height: 12px; border-radius: 50%;
    background: var(--hw-lantern); border: 2px solid var(--hw-ink);
  }
  .tc-overlay .hw-hearth .hw-hearth-rank-sub, .tc-overlay .hw-hearth .hw-hearth-day { display: none; }
}
/* The left hand: the whole screen mirrors, the columns with the stick. */
/* The Menu button keeps its corner in either hand, so the column stands beside it. */
.tc-overlay[data-input="touch"][data-hand="left"] .hw-hearth .hw-hearth-goal.hw-hearth-goal { left: auto; right: 68px; align-items: flex-end; }
.tc-overlay[data-input="touch"][data-hand="left"] .hw-hearth .hw-hearth-home { right: auto; left: 64px; }
`;

let injected: WeakSet<Document> | undefined;

/** Inject the hearth stylesheet once per document. */
export function ensureHearthStyles(doc: Document = document): void {
  injected ??= new WeakSet();
  if (injected.has(doc)) return;
  injected.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'hearth';
  el.textContent = `${toFrameUnits(scaleFontSizes(CSS))}\n${PLACES}`;
  doc.head.append(el);
}
