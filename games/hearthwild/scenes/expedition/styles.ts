/** Styles of the expedition HUD and the befriending meadow (design px; scaled with the frame). */
import { scaleFontSizes, toFrameUnits } from '@thunderclap-engine/engine/ui';
import { PALETTE } from '../../art';

const CSS = `
/* The HUD never takes the mouse: a click on the field is a strike. */
.tc-overlay .hw-screen.hw-expedition, .tc-overlay .hw-screen.hw-befriend { pointer-events: none; }

/* A Warden's ground mending: the fight is over, so its buttons and its goal are put away. */
.tc-overlay .hw-expedition[data-glade="mending"] .hwx-bar,
.tc-overlay .hw-expedition[data-glade="ring"] .hwx-bar,
.tc-overlay .hw-expedition[data-glade="mending"] .hw-objective,
.tc-overlay .hw-expedition[data-glade="ring"] .hw-objective { visibility: hidden; }
/* The ring is still drawing: there is no creature to read yet, so no trust and no mood. */
.tc-overlay .hw-befriend[data-arriving] .hwm-trust,
.tc-overlay .hw-befriend[data-arriving] .hwm-why { visibility: hidden; }

.tc-overlay .hwx-tl { position: absolute; left: 44px; top: 36px; display: flex; flex-direction: column; gap: 14px; align-items: flex-start; }
.tc-overlay .hwx-tc { position: absolute; left: 460px; right: 460px; top: 36px; display: flex; flex-direction: column; gap: 12px; align-items: center; }
.tc-overlay .hwx-tr { position: absolute; right: 44px; top: 36px; display: flex; flex-direction: column; gap: 12px; align-items: flex-end; }
.tc-overlay .hwx-bottom { position: absolute; left: 0; right: 0; bottom: 30px; display: flex; flex-direction: column; gap: 14px; align-items: center; }
/* The blessing row carries its own label above it: room for it under the prompt. */
.tc-overlay .hwx-bottom > .hwx-bar { margin-top: 22px; }
/* On touch the prompt and the caption keep out of the thumbs' corners (either hand): the touch
   layer says how far its controls reach, in client px, on the overlay root. */
.tc-overlay[data-input="touch"] .hwx-bottom {
  left: calc(var(--hw-touch-left-w, 0px) + 12px); right: calc(var(--hw-touch-right-w, 0px) + 12px);
}
.tc-overlay[data-input="touch"] .hwx-bottom > *,
.tc-overlay[data-input="touch"] .hwx-prompt .hw-chip { max-width: 100%; box-sizing: border-box; }
/* The Eat button is the key on touch: no keyboard badge in the pack. */
.tc-overlay[data-input="touch"] .hwx-pack .hw-keys { display: none; }
.tc-overlay .hwx-row { display: flex; gap: 12px; align-items: center; }
.tc-overlay [data-hide] { display: none !important; }

.tc-overlay .hwx-flame-n { font-size: 26px; font-weight: 700; color: var(--hw-text); min-width: 96px; text-shadow: 0 2px 0 rgba(0,0,0,0.5); }
.tc-overlay .hwx-tl .hw-meter[data-low] .hw-flame { animation: hwx-gutter 0.5s steps(3) infinite; }
@keyframes hwx-gutter {
  0%, 100% { filter: brightness(1); transform: scale(0.72) skewX(0deg); }
  35% { filter: brightness(0.6); transform: scale(0.6) skewX(-8deg); }
  70% { filter: brightness(1.15); transform: scale(0.78) skewX(6deg); }
}

.tc-overlay .hwx-pack { padding: 6px 18px; gap: 16px; font-size: 24px; }
.tc-overlay .hwx-pack img { width: 40px; height: 40px; display: block; }
.tc-overlay .hwx-item { display: inline-flex; align-items: center; gap: 6px; }
.tc-overlay .hwx-item[data-none] { opacity: 0.45; }
.tc-overlay .hwx-item[data-next] { font-weight: 800; }
.tc-overlay .hwx-pack .hw-key { min-width: 38px; height: 38px; font-size: 21px; }

.tc-overlay .hwx-status { padding: 4px 16px; font-size: 22px; background: var(--hw-dusk); color: var(--hw-text); }
.tc-overlay .hwx-status[data-harm] { border-color: ${PALETTE.frost}; color: ${PALETTE.frost}; box-shadow: none; }

.tc-overlay .hwx-warden {
  display: flex; flex-direction: column; align-items: stretch; gap: 10px; padding: 12px 22px 14px;
  background: rgba(31, 26, 40, 0.84); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 3px 4px 0 var(--hw-ink-soft);
}
.tc-overlay .hwx-warden-head { display: flex; flex-direction: row; align-items: center; gap: 16px; }
.tc-overlay .hwx-warden-name { font-family: var(--tc-font-display); font-style: italic; font-size: 30px; line-height: 1; color: var(--hw-glow); text-shadow: 0 2px 0 rgba(0,0,0,0.6); white-space: nowrap; margin-right: auto; }
.tc-overlay .hwx-guard[data-chip] { transform: scale(1.03, 1.35); filter: brightness(1.5); }
.tc-overlay .hwx-guard { position: relative; width: 560px; height: 30px; transition: transform 90ms ease-out, filter 90ms ease-out; background: #1f1a28; border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble); overflow: hidden; --v: 1; }
.tc-overlay .hwx-guard > span { position: absolute; left: 0; top: 0; bottom: 0; width: calc(100% * var(--v)); background: ${PALETTE.frost}; transition: width 160ms ease-out; }
.tc-overlay .hwx-pips { display: flex; gap: 10px; }
.tc-overlay .hwx-pip { width: 20px; height: 20px; border-radius: 50%; border: 3px solid var(--hw-ink); background: ${PALETTE.frost}; }
.tc-overlay .hwx-pip[data-broken] { background: var(--hw-glow); }
.tc-overlay .hwx-pip[data-now] { outline: 3px solid ${PALETTE.frost}; outline-offset: 3px; }
.tc-overlay .hwx-round { font-size: 28px; font-weight: 700; line-height: 1; color: var(--hw-text); text-shadow: 0 2px 0 rgba(0,0,0,0.6); white-space: nowrap; }
/* A new round: the words light up for a moment, so a full bar again is plainly a new bar. */
.tc-overlay .hwx-round[data-new] { color: var(--hw-glow); animation: hwx-new-round 0.6s ease-out 3; }
@keyframes hwx-new-round { 0% { opacity: 0.35; } 100% { opacity: 1; } }
/* A guard that cannot be hurt is barred over in ink: plainly shut, and a blow on it shudders. */
.tc-overlay .hwx-guard[data-shut]::after {
  content: ''; position: absolute; inset: 0;
  background: repeating-linear-gradient(-55deg, rgba(31,26,40,0.82) 0 9px, transparent 9px 20px);
}
.tc-overlay .hwx-guard[data-shut] { outline: 3px solid var(--hw-text); outline-offset: 2px; }
.tc-overlay .hwx-guard[data-block] { animation: hwx-block 0.3s linear; }
/* Open: the one time the Warden carries gold. The bar is rimmed gold and a gold line under it
   runs out with the opening. */
.tc-overlay .hwx-guard[data-open] { outline: 4px solid var(--hw-glow); outline-offset: 2px; }
.tc-overlay .hwx-open { width: 560px; height: 8px; margin-top: -4px; background: #1f1a28; border-radius: 4px; overflow: hidden; --v: 0; }
.tc-overlay .hwx-open > span { display: block; height: 100%; width: calc(100% * var(--v)); background: var(--hw-glow); }
.tc-overlay .hwx-open[data-off] { opacity: 0; }
.tc-overlay[data-form-factor^="phone"] .hwx-open { width: 600px; height: 10px; }
.tc-overlay .hwx-guard-note[data-guard="closed"] { color: var(--hw-text); background: #1f1a28; border-color: #8b8494; }
.tc-overlay .hwx-guard-note[data-guard="snagged"] { padding: 0 6px; color: var(--hw-glow); background: none; border-color: transparent; }
/* A Warden's line, said in the top third under the strip. It never takes a tap. */
.tc-overlay .hwx-say-top { position: absolute; left: 0; right: 0; top: 232px; display: flex; justify-content: center; pointer-events: none; }
.tc-overlay[data-form-factor^="phone"] .hwx-say-top { top: 262px; }
.tc-overlay .hwx-say-top .hwx-caption { padding: 8px 26px; }
/* Hit numbers: gold, small, rising from where the strike landed. */
.tc-overlay .hwx-nums { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; }
.tc-overlay .hwx-num {
  position: absolute; left: 0; top: 0; --x: 0; --y: 0; white-space: nowrap;
  font-size: 34px; font-weight: 700; line-height: 1; color: var(--hw-glow);
  text-shadow: -2px -2px 0 #1f1a28, 2px -2px 0 #1f1a28, -2px 2px 0 #1f1a28, 2px 2px 0 #1f1a28, 0 3px 0 #1f1a28, 0 0 8px #1f1a28;
  opacity: 0;
}
.tc-overlay .hwx-num[data-heavy] { font-size: 40px; }
.tc-overlay[data-form-factor^="phone"] .hwx-num { font-size: 40px; }
.tc-overlay[data-form-factor^="phone"] .hwx-num[data-heavy] { font-size: 52px; }
.tc-overlay .hwx-num[data-go="a"] { animation: hwx-num-a 0.7s ease-out; }
.tc-overlay .hwx-num[data-go="b"] { animation: hwx-num-b 0.7s ease-out; }
@keyframes hwx-num-a {
  0% { opacity: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px) - 50%), calc(var(--y) * var(--tc-unit, 1px))); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px) - 50%), calc((var(--y) - 70) * var(--tc-unit, 1px))); }
}
@keyframes hwx-num-b {
  0% { opacity: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px) - 50%), calc(var(--y) * var(--tc-unit, 1px))); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px) - 50%), calc((var(--y) - 70) * var(--tc-unit, 1px))); }
}
@media (prefers-reduced-motion: reduce) { .tc-overlay .hwx-num { animation-duration: 0.5s; } }
@keyframes hwx-block { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 50% { transform: translateX(8px); } 80% { transform: translateX(-4px); } }
.tc-overlay .hwx-guard-note {
  align-self: center; font-size: 24px; font-weight: 700; line-height: 1.2; padding: 5px 18px; text-align: center; white-space: nowrap;
  color: var(--hw-ink); background: var(--hw-paper); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  transition: transform 90ms ease-out;
}
.tc-overlay .hwx-guard-note[data-guard="open"] { padding: 0 6px; font-size: 24px; font-weight: 700; color: var(--hw-glow); background: none; border-color: transparent; }
/* On a phone the strip is the one thing at the top that must be read mid-fight: it grows. */
.tc-overlay[data-form-factor^="phone"] .hwx-tc { left: 420px; right: 540px; top: 16px; }
.tc-overlay[data-form-factor^="phone"] .hwx-warden { padding: 10px 16px 12px; gap: 8px; }
.tc-overlay[data-form-factor^="phone"] .hwx-warden-name { font-size: 34px; }
.tc-overlay[data-form-factor^="phone"] .hwx-round { font-size: 32px; }
.tc-overlay[data-form-factor^="phone"] .hwx-pip { width: 26px; height: 26px; }
.tc-overlay[data-form-factor^="phone"] .hwx-guard { width: 600px; height: 34px; }
.tc-overlay[data-form-factor^="phone"] .hwx-guard-note { font-size: 32px; }
.tc-overlay .hwx-guard-note[data-block] { transform: scale(1.12); }
.tc-overlay .hwx-pack [data-busy] { opacity: 0.4; }
.tc-overlay .hwx-pack-note { font-size: 20px; font-weight: 700; white-space: nowrap; }
.tc-overlay .hwx-flame-gain { font-size: 24px; font-weight: 700; color: var(--hw-glow); text-shadow: 0 2px 0 rgba(0,0,0,0.6); animation: hwx-gain 1.1s ease-out; }
@keyframes hwx-gain { 0% { transform: translateY(8px); opacity: 0; } 20% { transform: translateY(0); opacity: 1; } 100% { transform: translateY(-6px); opacity: 0.85; } }
/* A stilled companion: a plain grey word, no gold and no frost. It is neither goal nor harm. */
.tc-overlay .hwx-down { position: absolute; left: 0; top: 0; width: 0; height: 0; --x: 0; --y: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px)), calc(var(--y) * var(--tc-unit, 1px))); }
.tc-overlay .hwx-down > span {
  position: absolute; left: 0; bottom: 6px; transform: translateX(-50%); white-space: nowrap;
  font-size: 17px; line-height: 1; padding: 3px 9px 4px; color: #d9d2c4; background: rgba(31, 26, 40, 0.78);
  border: 2px solid #8b8494; border-radius: var(--hw-wobble-soft);
}

.tc-overlay .hwx-where { font-size: 22px; padding: 6px 18px; }
.tc-overlay .hwx-carry { font-size: 22px; padding: 6px 18px; }
.tc-overlay .hwx-carry img { width: 34px; height: 34px; }
.tc-overlay .hwx-carry-label { font-weight: 700; }
.tc-overlay .hwx-flame-row[data-heal] .hw-meter { filter: drop-shadow(0 0 14px var(--hw-glow)) brightness(1.2); }
.tc-overlay .hwx-flame-row[data-heal] .hwx-flame-n { color: var(--hw-glow); }
.tc-overlay .hwx-flame-row .hw-meter { transition: filter 200ms ease-out; }

/* The Warden's name over the Warden: gold, because breaking its ring is your goal. */
.tc-overlay .hwx-goal { position: absolute; left: 0; top: 0; width: 0; height: 0; --x: 0; --y: 0; transform: translate(calc(var(--x) * var(--tc-unit, 1px)), calc(var(--y) * var(--tc-unit, 1px))); }
.tc-overlay .hwx-goal > span {
  position: absolute; left: 0; bottom: 14px; transform: translateX(-50%); white-space: nowrap;
  font-family: var(--tc-font-display); font-style: italic; font-size: 19px; line-height: 1; padding: 3px 10px 4px;
  color: var(--hw-ink); background: linear-gradient(168deg, var(--hw-glow), var(--hw-lantern));
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
}
.tc-overlay .hwx-goal::after {
  content: ''; position: absolute; left: -9px; bottom: 0; width: 0; height: 0;
  border-left: 9px solid transparent; border-right: 9px solid transparent; border-top: 13px solid var(--hw-glow);
  filter: drop-shadow(0 2px 0 var(--hw-ink));
}
.tc-overlay .hwx-carry[data-pulse] { animation: hwx-pulse 0.5s ease-out; }
@keyframes hwx-pulse { 0% { transform: scale(1.18); } 100% { transform: scale(1); } }

.tc-overlay .hwx-bar { display: flex; gap: 14px; align-items: flex-end; }
.tc-overlay .hwx-slot {
  position: relative; width: 104px; height: 104px; box-sizing: border-box;
  background: var(--hw-paper); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 3px 4px 0 var(--hw-ink-soft); --cd: 0;
  display: flex; align-items: center; justify-content: center;
}
/* Strike and Sidestep: the word on one line, the key under it in the flow, so neither is ever
   clipped or covered: at small sizes and large text the slot grows to fit them. */
.tc-overlay .hwx-slot[data-kind="act"] {
  width: max-content; min-width: 92px; height: auto; min-height: 92px;
  flex-direction: column; justify-content: flex-end; gap: 6px; padding: 10px 10px 0;
}
.tc-overlay .hwx-slot[data-kind="act"] .hwx-slot-word { white-space: nowrap; padding: 0; margin: auto 0; }
.tc-overlay .hwx-slot[data-kind="act"] .hw-keys { position: relative; left: auto; bottom: auto; transform: none; margin-bottom: -16px; }
.tc-overlay .hwx-slot img { width: 76px; height: 76px; display: block; }
.tc-overlay .hwx-slot-word { font-size: 20px; font-weight: 700; color: var(--hw-ink); text-align: center; line-height: 1.05; padding: 0 4px 12px; }
.tc-overlay .hwx-slot .hw-keys { position: absolute; left: 50%; bottom: -16px; transform: translateX(-50%); }
.tc-overlay .hwx-slot .hw-key { min-width: 36px; height: 34px; font-size: 19px; padding: 0 8px; box-shadow: 0 3px 0 var(--hw-ink); }
.tc-overlay .hwx-sweep {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: conic-gradient(rgba(42, 33, 48, 0.72) calc(360deg * var(--cd)), rgba(42, 33, 48, 0) 0);
}
.tc-overlay .hwx-slot[data-state="ready"] { box-shadow: 3px 4px 0 var(--hw-ink-soft), 0 0 22px rgba(255, 217, 131, 0.55); }
.tc-overlay .hwx-slot[data-dimmed] img { opacity: 0.6; filter: grayscale(0.7); }
.tc-overlay .hwx-slot[data-state="empty"] { border-style: dashed; box-shadow: none; opacity: 0.8; }
.tc-overlay .hwx-slot[data-state="shut"] { background: var(--hw-dusk); border-style: dashed; box-shadow: none; opacity: 0.8; }
.tc-overlay .hwx-slot[data-state="shut"] .hwx-slot-word { color: var(--hw-text); padding-bottom: 0; font-weight: 600; font-size: 18px; }
.tc-overlay .hwx-blessings { display: flex; flex-direction: column; align-items: center; gap: 22px; margin-left: 10px; }
.tc-overlay .hwx-blessings-label { font-size: 19px; font-weight: 700; color: var(--hw-text); text-shadow: 0 2px 0 rgba(0,0,0,0.6), 0 0 10px rgba(0,0,0,0.6); white-space: nowrap; }
.tc-overlay .hwx-slot[data-state="active"] { border-color: #6b5a3a; box-shadow: 0 0 0 5px var(--hw-glow), 3px 4px 0 var(--hw-ink-soft); }
/* The open ring is this blessing's own: warm gold, the lantern's, and it beats. Never frost. */
.tc-overlay .hwx-slot[data-ring] {
  border-color: #6b5a3a; background: #fff3c9; z-index: 1;
  box-shadow: 0 0 0 6px var(--hw-glow), 0 0 34px 10px rgba(255, 201, 77, 0.85);
  animation: hwx-ring-slot 0.7s ease-in-out infinite;
}
.tc-overlay .hwx-slot[data-ring] .hwx-slot-tag {
  background: linear-gradient(168deg, var(--hw-glow), var(--hw-lantern)); color: var(--hw-ink);
}
/* The light beats, the slot does not move (a moving button is hard to press). */
@keyframes hwx-ring-slot { 50% { box-shadow: 0 0 0 10px var(--hw-glow), 0 0 52px 20px rgba(255, 201, 77, 0.95); } }
@media (prefers-reduced-motion: reduce) { .tc-overlay .hwx-slot[data-ring] { animation: none; } }
.tc-overlay .hwx-slot-tag {
  position: absolute; left: 50%; top: -15px; transform: translateX(-50%); white-space: nowrap;
  font-size: 17px; font-weight: 700; padding: 1px 10px; border-radius: 10px;
  background: var(--hw-dusk); color: var(--hw-text); border: 2px solid var(--hw-ink);
}

.tc-overlay .hwx-prompt { min-height: 66px; display: flex; align-items: center; justify-content: center; max-width: 1300px; }
.tc-overlay .hwx-prompt .hw-chip { font-size: 26px; white-space: normal; max-width: 1300px; position: relative; overflow: hidden; }
.tc-overlay .hwx-prompt .hw-chip::after {
  content: ''; position: absolute; left: 0; bottom: 0; height: 8px;
  width: calc(100% * var(--hold, 0)); background: #d98a2b;
}
.tc-overlay .hwx-caption {
  max-width: 1200px; padding: 14px 30px; text-align: center;
  background: rgba(31, 26, 40, 0.86); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  color: var(--hw-text); font-size: 30px; line-height: 1.3;
}
.tc-overlay[data-form-factor^="phone"] .hwx-caption { font-size: 38px; max-width: 820px; padding: 10px 22px; }
.tc-overlay[data-form-factor^="phone"] .hwx-caption b { font-size: 30px; }
.tc-overlay .hwx-caption b { display: block; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 26px; color: var(--hw-glow); }

.tc-overlay .hwx-banner {
  position: absolute; left: 0; right: 0; top: 300px; display: flex; flex-direction: column; align-items: center; gap: 10px;
  text-align: center; color: var(--hw-text); text-shadow: 0 3px 0 rgba(0,0,0,0.55), 0 0 30px rgba(0,0,0,0.6);
  animation: hwx-rise 0.5s ease-out;
}
.tc-overlay .hwx-banner h2 { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 84px; margin: 0; color: var(--hw-glow); }
.tc-overlay .hwx-banner p { font-size: 32px; margin: 0; max-width: 1100px; padding: 4px 22px; background: rgba(31, 26, 40, 0.66); border-radius: var(--hw-wobble-soft); text-shadow: none; }
.tc-overlay[data-form-factor^="phone"] .hwx-banner p { font-size: 40px; max-width: 1240px; }
/* A Warden's last line up in the top third: the banner stands under it, never through it. */
.tc-overlay .hwx-say-top:has(.hwx-caption:not([data-hide])) ~ .hwx-banner { top: 410px; }
@keyframes hwx-rise { 0% { opacity: 0; transform: translateY(18px); } 100% { opacity: 1; transform: none; } }

.tc-overlay .hwx-chill { position: absolute; inset: 0; opacity: 0; pointer-events: none; transition: opacity 0.2s linear; box-shadow: inset 0 0 150px 40px ${PALETTE.frost}; }
.tc-overlay .hwx-lamps { display: inline-flex; gap: 10px; margin-left: 16px; vertical-align: middle; }
.tc-overlay .hwx-lamps[data-hide] { display: none; }
.tc-overlay .hwx-lamps i { width: 20px; height: 20px; border-radius: 50%; border: 3px solid var(--hw-ink); background: transparent; box-sizing: border-box; }
.tc-overlay .hwx-lamps i[data-hide] { display: none; }
.tc-overlay .hwx-lamps i[data-lit] { background: var(--hw-glow); box-shadow: 0 0 8px var(--hw-glow); }
.tc-overlay .hwx-veil { position: absolute; inset: 0; background: ${PALETTE.page}; opacity: 0; }

/* Low flame: the dark closes in. Dusk, not frost. */
.tc-overlay .hwx-dim { position: absolute; inset: 0; opacity: 0; transition: opacity 400ms ease-out; box-shadow: inset 0 0 260px 60px rgba(20, 14, 28, 0.9); }
.tc-overlay .hw-expedition[data-low] .hwx-dim { opacity: 1; animation: hwx-dim 1.8s ease-in-out infinite; }
.tc-overlay .hw-expedition[data-low] .hwx-flame-n { color: var(--hw-glow); }
@keyframes hwx-dim { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }

/* The way on, when it is off the page. */
.tc-overlay .hwx-arrow {
  position: absolute; left: 0; top: 0; width: 0; height: 0; margin: -22px 0 0 -20px; --x: 0; --y: 0; --a: 0;
  transform: translate(calc(var(--x) * var(--tc-unit, 1px)), calc(var(--y) * var(--tc-unit, 1px))) rotate(calc(var(--a) * 1rad));
  border-top: 22px solid transparent; border-bottom: 22px solid transparent; border-left: 40px solid var(--hw-glow);
  filter: drop-shadow(0 0 3px var(--hw-ink)) drop-shadow(0 0 10px rgba(255, 217, 131, 0.8));
}

/* The meadow. */
.tc-overlay .hwm-trust { display: flex; align-items: center; gap: 16px; padding: 8px 22px; background: rgba(31, 26, 40, 0.55); border-radius: var(--hw-wobble-soft); }
.tc-overlay .hwm-trust .hw-meter-track { width: 460px; }
.tc-overlay .hwm-pack { font-size: 22px; }
.tc-overlay .hw-befriend[data-berries="0"] .hwm-pack { opacity: 0.6; }
.tc-overlay .hwm-label { font-family: var(--tc-font-display); font-style: italic; font-size: 30px; color: var(--hw-text); text-shadow: 0 2px 0 rgba(0,0,0,0.55), 0 0 12px rgba(0,0,0,0.5); }
.tc-overlay .hwm-mood[data-mood="startled"] { background: var(--hw-dusk); color: var(--hw-text); }

.tc-overlay[data-reduced-motion] .hwx-banner,
.tc-overlay[data-reduced-motion] .hw-expedition[data-low] .hwx-dim,
.tc-overlay[data-reduced-motion] .hwx-carry[data-pulse],
.tc-overlay[data-reduced-motion] .hwx-tl .hw-meter[data-low] .hw-flame { animation: none; }
`;

let injected: WeakSet<Document> | undefined;

/** Inject the stylesheet once per document. */
export function ensureSceneStyles(doc: Document = document): void {
  injected ??= new WeakSet();
  if (injected.has(doc)) return;
  injected.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'expedition';
  el.textContent = toFrameUnits(scaleFontSizes(CSS));
  doc.head.append(el);
}
