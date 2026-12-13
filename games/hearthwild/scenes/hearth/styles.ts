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

/* ── Top left: the goal, then what the store holds ───────────────────────── */
.tc-overlay .hw-hearth-goal {
  position: absolute; left: 28px; top: 24px; max-width: 980px;
  display: flex; flex-direction: column; gap: 14px; align-items: flex-start;
}
.tc-overlay .hw-hearth-goal .hw-objective { font-size: 30px; padding: 12px 28px; }
.tc-overlay .hw-hearth-count {
  font-variant-numeric: tabular-nums; padding: 2px 14px; margin-left: 6px;
  background: var(--hw-dusk); color: var(--hw-text); border-radius: 999px; font-size: 24px;
}
.tc-overlay .hw-hearth-count:empty { display: none; }
.tc-overlay .hw-hearth-stock { display: flex; flex-wrap: wrap; gap: 10px; max-width: 900px; }
.tc-overlay .hw-hearth-stock .hw-chip {
  font-size: 22px; padding: 4px 16px 4px 8px; gap: 8px; box-shadow: 2px 3px 0 var(--hw-ink-soft);
}
.tc-overlay .hw-hearth-stock .hw-chip b { font-variant-numeric: tabular-nums; font-size: 26px; }
.tc-overlay .hw-hearth-stock .hw-chip small { font-size: 19px; font-weight: 500; opacity: 0.75; }
.tc-overlay .hw-hearth-stock .hw-chip[data-bump] { animation: hw-hearth-bump 420ms ease-out; }
@keyframes hw-hearth-bump {
  0% { transform: scale(1); background: var(--hw-glow); }
  40% { transform: scale(1.14); background: var(--hw-glow); }
  100% { transform: scale(1); }
}
.tc-overlay .hw-hearth-note {
  font-size: 26px; padding: 16px 24px; max-width: 700px;
  border-left: 10px solid var(--hw-lantern); animation: hw-hearth-in 260ms ease-out;
}
.tc-overlay .hw-hearth-note[hidden] { display: none; }
/* Who lives here, and beside them the note: neither is ever under the other. */
.tc-overlay .hw-hearth-side { display: flex; gap: 14px; align-items: flex-start; }
@keyframes hw-hearth-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; } }

/* ── Top right: the day and the hearth ───────────────────────────────────── */
.tc-overlay .hw-hearth-home {
  position: absolute; right: 28px; top: 24px;
  display: flex; flex-direction: column; gap: 12px; align-items: flex-end;
}
.tc-overlay .hw-hearth-clock { gap: 14px; }
.tc-overlay .hw-hearth-sun {
  width: 30px; height: 30px; border-radius: 50%; border: 3px solid var(--hw-ink); flex: none;
  background: var(--hw-lantern);
}
.tc-overlay .hw-hearth-clock[data-phase="dawn"] .hw-hearth-sun { background: linear-gradient(0deg, #d98a2b 50%, #fff3c9 50%); }
.tc-overlay .hw-hearth-clock[data-phase="dusk"] .hw-hearth-sun { background: linear-gradient(180deg, #d98a2b 50%, #6a5a7a 50%); }
.tc-overlay .hw-hearth-clock[data-phase="night"] .hw-hearth-sun {
  background: #f4ecd6; box-shadow: inset -9px -3px 0 #6a5a7a;
}
.tc-overlay .hw-hearth-day {
  width: 120px; height: 12px; border: 2px solid var(--hw-ink); border-radius: 999px; overflow: hidden;
  background: linear-gradient(90deg, #f0e3c4 0%, #f0e3c4 60%, #d9a05a 60%, #d9a05a 70%, #5a5068 70%);
  position: relative;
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
.tc-overlay .hw-hearth-rank-title { font-size: 28px; font-weight: 700; color: var(--hw-ink); }
.tc-overlay .hw-hearth-rank-sub { font-size: 21px; color: var(--hw-ink); font-weight: 600; }
.tc-overlay .hw-hearth-rank[data-bump] { animation: hw-hearth-glow 1400ms ease-out; }
@keyframes hw-hearth-glow {
  0% { box-shadow: 0 0 0 rgba(255, 217, 131, 0); }
  25% { box-shadow: 0 0 46px rgba(255, 217, 131, 0.95); }
  100% { box-shadow: 0 0 0 rgba(255, 217, 131, 0); }
}

/* ── Left: who lives here ────────────────────────────────────────────────── */
.tc-overlay .hw-hearth-keepers { display: flex; flex-direction: column; gap: 8px; flex: none; }
.tc-overlay .hw-hearth-keepers:empty { display: none; }
.tc-overlay .hw-hearth-keeper {
  display: flex; align-items: center; gap: 10px; text-align: left; cursor: pointer;
  font-family: var(--tc-font-body); color: var(--hw-ink); background: var(--hw-paper);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 2px 3px 0 var(--hw-ink-soft); padding: 4px 16px 4px 6px; min-width: 300px;
}
.tc-overlay .hw-hearth-keeper:hover { background: var(--hw-parchment-hi); }
.tc-overlay .hw-hearth-keeper b { display: block; font-size: 23px; line-height: 1.15; }
.tc-overlay .hw-hearth-keeper span { display: block; font-size: 19px; line-height: 1.15; opacity: 0.85; }
/* A full house: one line each, so the list stays clear of the prompt at the foot. */
.tc-overlay .hw-hearth-keepers[data-many] { gap: 5px; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper { padding: 1px 14px 1px 4px; min-width: 0; max-width: 470px; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper img { width: 34px; height: 34px; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper div { display: flex; gap: 10px; align-items: baseline; min-width: 0; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper b { font-size: 20px; flex: none; }
.tc-overlay .hw-hearth-keepers[data-many] .hw-hearth-keeper span {
  font-size: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.tc-overlay .hw-hearth-keeper[data-care] { border-left: 10px solid #b0563a; }
.tc-overlay .hw-hearth-keeper[data-care] span { opacity: 1; font-weight: 600; color: #7c3320; }

/* ── Bottom: the prompt, the buttons, the pack ───────────────────────────── */
.tc-overlay .hw-hearth-prompt {
  position: absolute; left: 0; right: 0; bottom: 150px;
  display: flex; flex-direction: column; align-items: center; gap: 10px;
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
@keyframes hw-hearth-arrow {
  0%, 100% { transform: translateX(-14px) scale(0.9); opacity: 0.8; }
  50% { transform: translateX(10px) scale(1.08); opacity: 1; }
}
/* By touch the pack chip sits on the stick's side at mid-height: the arrow stands beside it. */
.tc-overlay[data-input="touch"]:not([data-hand="left"]) .hw-hearth-arrow[data-edge="left"] { margin-left: 250px; }
.tc-overlay[data-input="touch"][data-hand="left"] .hw-hearth-arrow[data-edge="right"] { margin-left: -250px; }
.tc-overlay .hw-hearth-bar {
  position: absolute; left: 28px; bottom: 26px; display: flex; gap: 14px; align-items: center;
}
.tc-overlay .hw-hearth-bar .tc-button {
  min-height: 60px; padding: 4px 22px; font-size: 26px; display: inline-flex; align-items: center; gap: 12px;
}
.tc-overlay .hw-hearth-bar .hw-key { min-width: 38px; height: 38px; font-size: 20px; box-shadow: 0 3px 0 var(--hw-ink); }
.tc-overlay .hw-hearth-bar .tc-button[data-want] {
  background: linear-gradient(168deg, var(--hw-glow) 0%, var(--hw-lantern) 70%);
  animation: hw-hearth-want 1600ms ease-in-out infinite;
}
@keyframes hw-hearth-want {
  0%, 100% { box-shadow: 4px 5px 0 var(--hw-ink-soft), 0 0 0 rgba(255, 217, 131, 0); }
  50% { box-shadow: 4px 5px 0 var(--hw-ink-soft), 0 0 34px rgba(255, 217, 131, 0.95); }
}
/* The road's action slots, in the road's place: foot of the page, in the middle. */
.tc-overlay .hw-hearth-fight {
  position: absolute; left: 0; right: 0; bottom: 30px; display: flex; justify-content: center;
}
.tc-overlay .hw-hearth-fight .hwx-bar[data-off] { opacity: 0.45; filter: grayscale(0.8); }
/* The prompt stands above the slots (by touch the slots are the thumb's buttons instead). */
.tc-overlay:not([data-input="touch"]) .hw-hearth[data-fight] .hw-hearth-prompt { bottom: 212px; }
.tc-overlay .hw-hearth-pack { position: absolute; right: 28px; bottom: 30px; }
.tc-overlay .hw-hearth-pack .hw-key { min-width: 38px; height: 38px; font-size: 21px; }
.tc-overlay .hw-hearth-pack-note { font-size: 19px; font-weight: 700; color: #5a4326; }
.tc-overlay[data-input="touch"] .hw-hearth-pack .hw-keys { display: none; }
.tc-overlay .hw-hearth-pack .hw-chip { gap: 10px; }
.tc-overlay .hw-hearth-pack-words { display: flex; flex-direction: column; line-height: 1.1; }
.tc-overlay .hw-hearth-heal { display: flex; align-items: center; gap: 7px; font-size: 19px; font-weight: 600; color: #7c3320; }
.tc-overlay .hw-hearth-heal i {
  font-style: normal; font-weight: 800; font-size: 18px; line-height: 1; width: 22px; height: 22px;
  display: inline-flex; align-items: center; justify-content: center; border-radius: 50%;
  background: var(--hw-lantern); border: 2px solid var(--hw-ink); color: var(--hw-ink);
}
.tc-overlay .hw-hearth-stock-label { align-self: center; font-size: 20px; font-weight: 700; color: var(--hw-text); text-shadow: 0 2px 0 rgba(42, 33, 48, 0.8); }
.tc-overlay .hw-hearth-pack .hw-chip[data-empty] { opacity: 0.85; border-style: dashed; }
.tc-overlay .hw-hearth-pack .hw-chip[data-bump] { animation: hw-hearth-bump 420ms ease-out; }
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

let injected: WeakSet<Document> | undefined;

/** Inject the hearth stylesheet once per document. */
export function ensureHearthStyles(doc: Document = document): void {
  injected ??= new WeakSet();
  if (injected.has(doc)) return;
  injected.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'hearth';
  el.textContent = toFrameUnits(scaleFontSizes(CSS));
  doc.head.append(el);
}
