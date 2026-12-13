/**
 * The parchment UI kit's stylesheet. Written in design px (1920×1080): `toFrameUnits` makes
 * every px scale with the canvas frame and `scaleFontSizes` makes font sizes follow
 * Settings → Text size. Procedural only: gradients, borders and shadows, no images, no fonts
 * fetched. Everything is scoped under `.tc-overlay`; game sheets load before the engine's, so
 * rules here carry one more class than the engine rule they restyle.
 */

import { scaleFontSizes, toFrameUnits } from '@thunderclap-engine/engine/ui';
import { PALETTE } from './theme';

const CSS = /* css */ `
.tc-overlay {
  --hw-dusk: ${PALETTE.dusk};
  --hw-sage: ${PALETTE.sage};
  --hw-ochre: ${PALETTE.ochre};
  --hw-parchment: ${PALETTE.parchment};
  --hw-parchment-hi: #f0e3c4;
  --hw-lantern: ${PALETTE.lantern};
  --hw-glow: ${PALETTE.lanternGlow};
  --hw-page: ${PALETTE.page};
  --hw-text: ${PALETTE.textOnDark};
  --hw-ink: ${PALETTE.ink};
  --hw-ink-soft: rgba(42, 33, 48, 0.62);
  --hw-wobble: 255px 15px 225px 15px / 15px 225px 15px 255px;
  --hw-wobble-soft: 26px 12px 30px 14px / 14px 28px 12px 26px;
  /* 0 at the normal text size, 0.5 at the largest: boxes give text room as it grows. */
  --hw-grow: calc(var(--tc-text-scale, 1) - 1);
  --hw-paper: linear-gradient(168deg, #efe2c0 0%, ${PALETTE.parchment} 46%, #dcc99d 100%);
}

/* ── Buttons ───────────────────────────────────────────────────────────── */
.tc-overlay .tc-button {
  font-family: var(--tc-font-body); font-size: 30px; font-weight: 600; letter-spacing: 0.4px;
  color: var(--hw-ink); background: var(--hw-paper);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble);
  box-shadow: 4px 5px 0 var(--hw-ink-soft);
  padding: 10px 34px; min-height: 68px;
  transition: transform 90ms ease-out, box-shadow 90ms ease-out, background 90ms ease-out;
}
.tc-overlay .tc-button:hover:not(:disabled) {
  border-color: var(--hw-ink); background: var(--hw-parchment-hi);
  transform: translate(-1px, -2px); box-shadow: 6px 8px 0 var(--hw-ink-soft);
}
.tc-overlay .tc-button:active:not(:disabled) {
  transform: translate(2px, 3px); box-shadow: 1px 2px 0 var(--hw-ink-soft);
}
.tc-overlay .tc-button:focus-visible {
  outline: 4px solid var(--hw-glow); outline-offset: 4px;
  background: var(--hw-parchment-hi);
  box-shadow: 4px 5px 0 var(--hw-ink-soft), 0 0 28px rgba(255, 217, 131, 0.55);
}
.tc-overlay .tc-button:disabled { opacity: 0.5; box-shadow: none; }
.tc-overlay .tc-button[data-variant="primary"] {
  background: linear-gradient(168deg, var(--hw-glow) 0%, var(--hw-lantern) 70%);
  color: var(--hw-ink); border-color: var(--hw-ink);
}
.tc-overlay .tc-button[data-variant="primary"]:hover:not(:disabled),
.tc-overlay .tc-button[data-variant="primary"]:focus-visible {
  background: linear-gradient(168deg, #ffe7a6 0%, var(--hw-glow) 70%);
}
.tc-overlay .tc-button[data-variant="ghost"] {
  background: transparent; border-color: transparent; box-shadow: none;
  color: inherit; font-weight: 500; text-decoration: underline;
  text-decoration-color: var(--hw-ochre); text-underline-offset: 6px; padding: 8px 18px;
}
.tc-overlay .tc-button[data-variant="ghost"]:hover:not(:disabled),
.tc-overlay .tc-button[data-variant="ghost"]:focus-visible {
  background: rgba(185, 151, 102, 0.22); box-shadow: none; transform: none;
}

/* ── Panels (ui.stack) ─────────────────────────────────────────────────── */
.tc-overlay .tc-panel.tc-card {
  background: var(--hw-paper); color: var(--hw-ink);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 9px 11px 0 rgba(20, 16, 26, 0.5);
  padding: 32px 48px 36px; font-family: var(--tc-font-body); font-size: 28px; line-height: 1.4;
}
.tc-overlay .tc-panel.tc-card .tc-panel-title {
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 50px;
  line-height: 1.1; margin: 0 0 16px; padding-bottom: 10px;
  border-bottom: 3px dashed rgba(185, 151, 102, 0.85);
}
.tc-overlay .hw-panel { min-width: 620px; }
/*
 * One shape for every panel (kit openPanel): the title stays at the top, the body scrolls, and
 * the body's last row of buttons is pinned to its foot (data-hw-foot), so Close and the main
 * action are always on screen. While there is more below, a fade and an arrow say so.
 */
.tc-overlay .tc-panel.hw-panel { display: flex; flex-direction: column; overflow: hidden; }
.tc-overlay .tc-panel.hw-panel > .tc-panel-title { flex: none; }
/* Close, in the top right corner of every panel but a question (kit openPanel). */
.tc-overlay .tc-panel.hw-panel { position: relative; }
.tc-overlay .tc-panel.hw-panel[data-closer] > .tc-panel-title { padding-right: 170px; }
.tc-overlay .tc-panel.hw-panel > .hw-panel-close { position: absolute; top: 22px; right: 34px; margin: 0; }
.tc-overlay .hw-panel-frame { position: relative; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.tc-overlay .hw-panel-body {
  flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;
  margin: 0 -14px; padding: 4px 14px 0;
}
.tc-overlay .tc-panel.hw-panel .hw-panel-body .hw-row[data-hw-foot] {
  position: sticky; bottom: 0; z-index: 3; margin: 16px -14px 0; padding: 14px 14px 6px;
  background: linear-gradient(180deg, rgba(222, 204, 163, 0) 0, #decca3 12px);
}
.tc-overlay .hw-panel-more {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 4; height: 78px; display: none;
  align-items: flex-end; justify-content: center; pointer-events: none;
  background: linear-gradient(180deg, rgba(222, 204, 163, 0) 0, rgba(222, 204, 163, 0.94) 62%);
}
.tc-overlay .tc-panel.hw-panel[data-more] .hw-panel-more { display: flex; }
.tc-overlay .hw-panel-more span {
  pointer-events: auto; cursor: pointer; display: inline-flex; align-items: center; gap: 10px; padding: 0 14px 4px;
  font-size: 21px; font-weight: 600; letter-spacing: 0.5px; color: rgba(42, 33, 48, 0.78);
}
.tc-overlay .hw-panel-more span::before {
  content: ''; width: 12px; height: 12px; margin-top: -6px;
  border-right: 3px solid currentColor; border-bottom: 3px solid currentColor; transform: rotate(45deg);
}
/* A panel that grows a nested scroller of its own (the hearth's) lets the body do the scrolling. */
.tc-overlay .tc-panel.hw-panel .hw-live { max-height: none; overflow: visible; }
.tc-overlay .tc-panel.hw-panel .hw-settings > .hw-touch-settings:first-child h3:first-child { margin-top: 0; }
.tc-overlay .hw-panel p { margin: 0 0 18px; }
.tc-overlay .hw-panel h3 {
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px;
  margin: 16px 0 6px;
}
.tc-overlay .hw-panel h3:first-child { margin-top: 0; }
.tc-overlay .hw-col { display: flex; flex-direction: column; gap: 16px; }
.tc-overlay .hw-row { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
.tc-overlay .hw-row[data-end] { justify-content: flex-end; margin-top: 16px; }
.tc-overlay .hw-row[data-split] { justify-content: space-between; margin-top: 22px; }
.tc-overlay .hw-menu { display: flex; flex-direction: column; gap: 16px; align-items: stretch; }
/*
 * One lit row in a menu. The first row is gold until the keys or the pad move the focus off it;
 * then only the focused row is lit, so a menu never shows two "you are here" rows at once.
 */
.tc-overlay .hw-menu:has(.tc-button:focus-visible) .tc-button[data-variant="primary"]:not(:focus-visible) {
  background: var(--hw-paper);
}

.tc-overlay .tc-card .tc-field { font-family: var(--tc-font-body); font-size: 28px; gap: 20px; min-height: 52px; }
.tc-overlay .hw-settings .hw-col { gap: 6px; }
.tc-overlay .tc-card .tc-field > span:first-child { min-width: 300px; }
/* A toggle reads label first, box second, in line with the sliders' controls. */
.tc-overlay .tc-card .tc-field > input[type="checkbox"] { order: 2; margin: 0; }
.tc-overlay .tc-card .tc-field > input[type="checkbox"] + span { order: 1; min-width: 300px; }
.tc-overlay .tc-card .tc-field input { accent-color: var(--hw-dusk); cursor: pointer; }
.tc-overlay .tc-card .tc-field input[type="checkbox"] { width: 36px; height: 36px; }
.tc-overlay .tc-card .tc-field output { min-width: 84px; text-align: right; font-variant-numeric: tabular-nums; }
.tc-overlay .hw-seg { display: flex; gap: 10px; }
.tc-overlay .hw-seg .tc-button { min-height: 54px; padding: 4px 20px; font-size: 26px; box-shadow: 2px 3px 0 var(--hw-ink-soft); }
.tc-overlay .hw-seg .tc-button[aria-pressed="true"] {
  background: var(--hw-dusk); color: var(--hw-text);
}

/* Settings: one group under another, each under its heading; the story's two doors last. */
.tc-overlay .hw-settings { display: flex; flex-direction: column; gap: 20px; }
.tc-overlay .hw-settings > .hw-stormwatch { margin-top: 6px; }
.tc-overlay .hw-set-story { display: flex; align-items: center; gap: 12px 28px; flex-wrap: wrap; margin-top: 12px; }
.tc-overlay .hw-set-story .tc-button { min-width: 11em; }
.tc-overlay .hw-set-story > span { flex: 1 1 300px; font-size: 25px; color: var(--hw-ink-soft); }

/* How to play: one column: the rule, each place in a few words, then the controls. */
.tc-overlay .hw-how { display: flex; flex-direction: column; }
.tc-overlay .hw-how-keys { margin-top: 8px; }
.tc-overlay .hw-how h3 { margin: 10px 0 4px; }
.tc-overlay .hw-how p { margin: 0 0 6px; font-size: 25px; line-height: 1.34; }
.tc-overlay .hw-controls { border-collapse: collapse; width: 100%; font-size: 25px; }
.tc-overlay .hw-controls .hw-key { min-width: 40px; height: calc(38px + var(--hw-grow) * 20px); font-size: 21px; padding: 0 10px; box-shadow: 0 3px 0 var(--hw-ink); }
.tc-overlay .hw-controls thead th {
  text-align: left; font-weight: 600; font-size: 21px; letter-spacing: 1px; text-transform: uppercase;
  color: rgba(42, 33, 48, 0.72); padding: 4px 24px 8px 0;
}
.tc-overlay .hw-controls tbody th, .tc-overlay .hw-controls td {
  padding: calc(7px - var(--hw-grow) * 8px) 24px calc(9px - var(--hw-grow) * 8px) 0; border-top: 2px solid rgba(185, 151, 102, 0.6); vertical-align: middle; text-align: left;
}
.tc-overlay .hw-controls tbody th { font-weight: 600; white-space: nowrap; }
.tc-overlay .hw-controls tr > :last-child { padding-right: 0; }
.tc-overlay .hw-controls .hw-key[data-pad-act] { border-radius: 999px; }
.tc-overlay .hw-keys-words { display: inline-flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.tc-overlay .hw-rule {
  background: rgba(242, 181, 74, 0.3); border-left: 8px solid var(--hw-lantern);
  border-radius: 6px 16px 14px 6px; padding: 12px 20px; margin: 0 0 8px;
}
.tc-overlay .hw-confirm { width: calc(760px + var(--hw-grow) * 700px); }
/* ── Toasts ────────────────────────────────────────────────────────────── */
.tc-overlay .tc-toasts .tc-toast {
  background: var(--hw-paper); color: var(--hw-ink);
  border: 3px solid var(--hw-ink); border-left: 12px solid var(--hw-ochre);
  border-radius: var(--hw-wobble-soft); box-shadow: 4px 5px 0 var(--hw-ink-soft);
  font-family: var(--tc-font-body); font-size: 26px; padding: 14px 28px; max-width: 1100px;
}
.tc-overlay .tc-toasts .tc-toast[data-tone="success"] { border-left-color: var(--hw-sage); }
.tc-overlay .tc-toasts .tc-toast[data-tone="warn"] { border-left-color: var(--hw-lantern); }
.tc-overlay .tc-toasts .tc-toast[data-tone="danger"] { border-left-color: #a4503c; }

/* ── Chips, notes, glyphs ──────────────────────────────────────────────── */
.tc-overlay .hw-chip {
  display: inline-flex; align-items: center; gap: 12px; width: max-content; max-width: 100%;
  font-family: var(--tc-font-body); font-size: 26px; font-weight: 600; line-height: 1.2;
  color: var(--hw-ink); background: var(--hw-paper);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble);
  box-shadow: 3px 4px 0 var(--hw-ink-soft); padding: 8px 24px;
}
.tc-overlay .hw-chip[data-tone="dusk"] { background: var(--hw-dusk); color: var(--hw-text); }
.tc-overlay .hw-chip[data-tone="lantern"] { background: linear-gradient(168deg, var(--hw-glow), var(--hw-lantern)); }
.tc-overlay .hw-chip[data-tone="sage"] { background: var(--hw-sage); color: #f4ecd6; }

.tc-overlay .hw-note {
  font-family: var(--tc-font-body); font-size: 28px; line-height: 1.4; color: var(--hw-ink);
  background: var(--hw-paper); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 6px 7px 0 var(--hw-ink-soft); padding: 26px 34px; max-width: 760px;
}
.tc-overlay .hw-note h3 {
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 42px;
  line-height: 1.15; margin: 0 0 10px;
}
.tc-overlay .hw-note p { margin: 0 0 12px; }
.tc-overlay .hw-note p:last-child { margin-bottom: 0; }

.tc-overlay .hw-key {
  display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box;
  min-width: 46px; height: 46px; padding: 0 12px;
  font-family: var(--tc-font-body); font-size: 24px; font-weight: 700; line-height: 1;
  color: var(--hw-ink); background: var(--hw-parchment-hi);
  border: 3px solid var(--hw-ink); border-radius: 11px 13px 10px 14px;
  box-shadow: 0 4px 0 var(--hw-ink); white-space: nowrap;
}
.tc-overlay .hw-key[data-for="pad"] { border-radius: 999px; }
.tc-overlay .hw-keys { display: inline-flex; align-items: center; gap: 8px; }
.tc-overlay[data-device="gamepad"] .hw-keys:not([data-single]) .hw-key[data-for="keys"],
.tc-overlay:not([data-device="gamepad"]) .hw-key[data-for="pad"] { display: none; }
/* Touch (ui/touch.ts sets data-input): the name on the button, round and gold like the button. */
.tc-overlay .hw-key[data-for="touch"] {
  border-radius: 999px; background: linear-gradient(168deg, var(--hw-glow) 0%, var(--hw-lantern) 80%);
}
.tc-overlay:not([data-input="touch"]) .hw-key[data-for="touch"],
.tc-overlay[data-input="touch"] .hw-key[data-for="keys"],
.tc-overlay[data-input="touch"] .hw-key[data-for="pad"] { display: none; }
/* The page-turn button is the thing to tap: a "Use" chip beside it names nothing on the glass. */
.tc-overlay[data-input="touch"] .hw-turn .hw-key[data-for="touch"] { display: none; }
.tc-overlay:not([data-input="touch"]) .hw-controls [data-col="touch"],
.tc-overlay[data-input="touch"] .hw-controls [data-col="keys"],
.tc-overlay[data-input="touch"] .hw-controls [data-col="pad"] { display: none; }
/* The controls of the device in hand, and only those (D-047). */
.tc-overlay[data-device="gamepad"] .hw-controls [data-col="keys"],
.tc-overlay:not([data-device="gamepad"]) .hw-controls [data-col="pad"] { display: none; }

.tc-overlay .hw-objective::before {
  content: ''; width: 16px; height: 16px; flex: none; transform: rotate(45deg);
  background: var(--hw-lantern); border: 3px solid var(--hw-ink); border-radius: 3px;
}
.tc-overlay .hw-objective[data-done] { background: var(--hw-sage); color: #f4ecd6; }
.tc-overlay .hw-objective[data-done] > span { text-decoration: line-through; text-decoration-thickness: 2px; }
.tc-overlay .hw-objective[data-done]::before { background: #f4ecd6; }

/* ── Lantern meter ─────────────────────────────────────────────────────── */
.tc-overlay .hw-meter { display: inline-flex; align-items: center; gap: 14px; --v: 1; }
.tc-overlay .hw-flame {
  width: 34px; height: 46px; flex: none;
  border-radius: 50% 50% 50% 50% / 64% 64% 36% 36%;
  background: radial-gradient(ellipse at 50% 72%, #fff3c9 0%, var(--hw-glow) 34%, var(--hw-lantern) 70%, #d98a2b 100%);
  border: 3px solid var(--hw-ink);
  box-shadow: 0 0 calc(26px * var(--v)) rgba(255, 217, 131, calc(0.25 + 0.6 * var(--v)));
  transform-origin: 50% 100%; transform: scale(calc(0.62 + 0.38 * var(--v)));
  animation: hw-flicker 2.4s ease-in-out infinite;
}
.tc-overlay .hw-meter[data-out] .hw-flame { background: #5a5068; box-shadow: none; animation: none; }
.tc-overlay .hw-meter-track {
  position: relative; width: 300px; height: 30px; overflow: hidden;
  background: #1f1a28; border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble);
  box-shadow: 3px 4px 0 var(--hw-ink-soft);
}
.tc-overlay .hw-meter-fill {
  position: absolute; left: 0; top: 0; bottom: 0; width: calc(100% * var(--v));
  background: linear-gradient(90deg, #d98a2b 0%, var(--hw-lantern) 45%, var(--hw-glow) 100%);
  transition: width 220ms ease-out;
}
.tc-overlay .hw-meter[data-low] .hw-meter-fill { background: linear-gradient(90deg, #a4503c, #d98a2b); }
.tc-overlay .hw-meter-label {
  font-family: var(--tc-font-body); font-size: 24px; font-weight: 600; color: var(--hw-text);
}
@keyframes hw-flicker {
  0%, 100% { filter: brightness(1); }
  40% { filter: brightness(1.12); }
  70% { filter: brightness(0.94); }
}

/* ── Screens (full-frame scene DOM on the HUD layer) ───────────────────── */
.tc-overlay .hw-screen {
  position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden;
  color: var(--hw-text); font-family: var(--tc-font-body); font-size: 28px;
  pointer-events: auto;
}
.tc-overlay .hw-screen[data-backdrop] {
  background:
    radial-gradient(ellipse 980px 640px at 50% 44%, rgba(242, 181, 74, 0.3) 0%, rgba(242, 181, 74, 0.1) 46%, rgba(242, 181, 74, 0) 74%),
    linear-gradient(180deg, #2a2433 0%, ${PALETTE.dusk} 58%, #2f2940 100%);
}

/* ── Title: the book cover ─────────────────────────────────────────────── */
.tc-overlay .hw-title { display: flex; flex-direction: column; align-items: center; }
.tc-overlay .hw-title::before {
  content: ''; position: absolute; inset: 34px; pointer-events: none;
  border: 3px solid rgba(185, 151, 102, 0.75); border-radius: var(--hw-wobble-soft);
  box-shadow: inset 0 0 0 10px rgba(42, 36, 51, 0.001), inset 0 0 0 13px rgba(185, 151, 102, 0.28);
}
.tc-overlay .hw-title[data-backdrop]::after {
  content: ''; position: absolute; left: -10%; right: -10%; bottom: -190px; height: 420px; pointer-events: none;
  background:
    radial-gradient(ellipse 46% 100% at 24% 100%, #4c5a40 0%, #4c5a40 60%, transparent 61%),
    radial-gradient(ellipse 52% 86% at 74% 100%, #3d4a37 0%, #3d4a37 60%, transparent 61%);
  opacity: 0.85;
}
.tc-overlay .hw-title-head { margin-top: 96px; text-align: center; position: relative; z-index: 1; }
.tc-overlay .hw-title-head .hw-flame { width: 44px; height: 60px; margin: 0 auto 6px; display: block; --v: 1; }
.tc-overlay .hw-title h1 {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500;
  font-size: 196px; line-height: 1.05; letter-spacing: 2px; color: #f6e6bd;
  text-shadow: 0 5px 0 var(--hw-ink), 0 0 70px rgba(255, 217, 131, 0.55);
}
.tc-overlay .hw-title .hw-tagline {
  margin: 4px 0 0; font-family: var(--tc-font-display); font-style: italic; font-size: 46px;
  color: var(--hw-text);
}
.tc-overlay .hw-title .hw-menu { margin-top: 62px; width: 440px; position: relative; z-index: 1; }
.tc-overlay .hw-release {
  position: absolute; right: 70px; bottom: 58px; margin: 0; z-index: 1;
  font-size: 22px; color: rgba(234, 220, 189, 0.72);
}

/* ── Story pages ───────────────────────────────────────────────────────── */
.tc-overlay .hw-story { display: grid; place-items: center; }
.tc-overlay .hw-page {
  box-sizing: border-box; width: calc(1200px + var(--hw-grow) * 480px); min-height: 860px; max-height: 1030px;
  display: flex; flex-direction: column; gap: 22px;
  background: var(--hw-paper); color: var(--hw-ink);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 10px 12px 0 rgba(20, 16, 26, 0.5); padding: 46px 64px 34px;
}
.tc-overlay .hw-plate {
  position: relative; flex: 1 1 380px; min-height: 220px; overflow: hidden;
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  background:
    radial-gradient(ellipse 30% 46% at 50% 62%, rgba(255, 217, 131, 0.95) 0%, rgba(242, 181, 74, 0.5) 38%, rgba(242, 181, 74, 0) 72%),
    radial-gradient(ellipse 60% 70% at 18% 108%, #4c5a40 0%, #4c5a40 60%, transparent 61%),
    radial-gradient(ellipse 66% 60% at 82% 112%, #3d4a37 0%, #3d4a37 60%, transparent 61%),
    linear-gradient(180deg, #2a2433 0%, ${PALETTE.dusk} 70%, #4a4060 100%);
}
.tc-overlay .hw-plate > * { position: absolute; inset: 0; width: 100%; height: 100%; }
.tc-overlay .hw-page h2 {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500;
  font-size: 58px; line-height: 1.1;
}
.tc-overlay .hw-page-kicker { margin: 0; font-size: 22px; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(42, 33, 48, 0.66); }
.tc-overlay .hw-page-sub { margin: -6px 0 0; font-size: 26px; font-style: italic; color: rgba(42, 33, 48, 0.72); }
.tc-overlay .hw-page-closing { font-family: var(--tc-font-display, serif); font-style: italic; font-size: 36px; padding-top: 8px; }
.tc-overlay .hw-page-body { display: flex; flex-direction: column; gap: 12px; }
.tc-overlay .hw-page-body p { margin: 0; font-size: 34px; line-height: 1.38; }
.tc-overlay .hw-page-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-top: auto;
  padding-top: 14px; border-top: 3px dashed rgba(185, 151, 102, 0.85);
}
.tc-overlay .hw-page-count { font-size: 24px; color: rgba(42, 33, 48, 0.72); min-width: 220px; }
.tc-overlay .hw-page-foot .tc-button[data-variant="ghost"] { min-width: 220px; text-align: right; }
.tc-overlay .hw-turn { display: inline-flex; align-items: center; gap: 14px; }

/* ── The kit page (dev) ────────────────────────────────────────────────── */
.tc-overlay .hw-kit { padding: 30px 60px; box-sizing: border-box; display: grid;
  grid-template-columns: 1fr 1fr 1fr; gap: 16px 44px; align-content: start; overflow-y: auto; }
.tc-overlay .hw-kit h2 {
  grid-column: 1 / -1; margin: 0; font-family: var(--tc-font-display); font-style: italic;
  font-weight: 500; font-size: 50px; color: #f6e6bd;
}
.tc-overlay .hw-kit section { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; }
.tc-overlay .hw-kit h4 {
  margin: 0; font-size: 22px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase;
  color: rgba(234, 220, 189, 0.75);
}

/* ── The frame (ui/frame.ts): tabs or a title, Close at the top right, body, foot ───────── */
.tc-overlay .tc-panel.hw-frame { width: 1320px; max-width: 100%; padding: 24px 40px 26px; }
.tc-overlay .tc-panel.hw-frame[data-tabs] { height: 900px; max-height: 100%; }
/* The stack's heading names the sheet for a screen reader; the top row shows it. */
.tc-overlay .tc-panel.hw-frame > .tc-panel-title {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
  white-space: nowrap; margin: 0; padding: 0; border: 0;
}
.tc-overlay .hw-frame-head { flex: none; }
.tc-overlay .hw-frame-top {
  display: flex; align-items: flex-end; gap: 16px; padding-bottom: 8px; margin-bottom: 12px;
  border-bottom: 3px dashed rgba(185, 151, 102, 0.85);
}
.tc-overlay .hw-frame-title {
  flex: 1 1 auto; min-width: 0; font-family: var(--tc-font-display); font-style: italic;
  font-weight: 500; font-size: 46px; line-height: 1.1;
}
/* Tabs that do not fit one line (big text, six pages) take a second: never under Close. */
.tc-overlay .hw-frame-tabs { flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 6px; }
.tc-overlay .hw-frame-tab {
  position: relative; display: inline-flex; align-items: center; gap: 10px; cursor: pointer;
  padding: 8px 16px 10px; min-height: 60px; box-sizing: border-box; white-space: nowrap;
  font-size: 26px; font-weight: 600; color: var(--hw-ink-soft);
  border-bottom: 5px solid transparent; border-radius: 12px 12px 0 0; outline: none;
}
.tc-overlay .hw-frame-tab:hover { color: var(--hw-ink); background: rgba(185, 151, 102, 0.18); }
/* The selected tab is the sheet's title: bigger, in the book's hand, underlined in gold. */
.tc-overlay .hw-frame-tab[aria-selected="true"] {
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 40px;
  color: var(--hw-ink); border-bottom-color: var(--hw-lantern); cursor: default; background: none;
}
.tc-overlay .hw-frame-tab:focus-visible {
  outline: 4px solid var(--hw-glow); outline-offset: 2px; background: var(--hw-parchment-hi);
  box-shadow: 0 0 28px rgba(255, 217, 131, 0.55);
}
.tc-overlay .hw-frame-tab-pic { display: inline-flex; width: 40px; height: 40px; flex: none; }
.tc-overlay .hw-frame-tab-pic > * { width: 100%; height: 100%; }
.tc-overlay .hw-frame-dot {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  min-width: 30px; height: 30px; padding: 0 6px; box-sizing: border-box; border-radius: 999px;
  font-family: var(--tc-font-body); font-style: normal; font-size: 20px; font-weight: 700; line-height: 1;
  color: var(--hw-ink); background: var(--hw-lantern); border: 2px solid var(--hw-ink);
  box-shadow: 0 0 14px rgba(255, 217, 131, 0.8);
}
.tc-overlay .hw-frame-dot:empty { min-width: 18px; width: 18px; height: 18px; padding: 0; }
.tc-overlay .hw-frame-close {
  flex: none; margin-left: auto; align-self: center; display: inline-flex; align-items: center; gap: 12px;
  min-width: 60px; min-height: 60px; padding: 6px 12px; box-sizing: border-box; cursor: pointer;
  color: var(--hw-ink); background: transparent; border: 3px solid transparent; border-radius: 16px;
  font: inherit;
}
.tc-overlay .hw-frame-close:hover { background: rgba(185, 151, 102, 0.22); }
.tc-overlay .hw-frame-close:focus-visible {
  outline: 4px solid var(--hw-glow); outline-offset: 2px; background: var(--hw-parchment-hi);
  box-shadow: 0 0 28px rgba(255, 217, 131, 0.55);
}
.tc-overlay .hw-frame-x { position: relative; width: 30px; height: 30px; flex: none; }
.tc-overlay .hw-frame-x::before, .tc-overlay .hw-frame-x::after {
  content: ''; position: absolute; left: -3px; right: -3px; top: 13px; height: 4px; border-radius: 2px;
  background: currentColor; transform: rotate(45deg);
}
.tc-overlay .hw-frame-x::after { transform: rotate(-45deg); }
.tc-overlay .hw-frame-strip { margin: 0 0 10px; }
.tc-overlay .hw-frame-strip[hidden], .tc-overlay .hw-frame-tabs[hidden], .tc-overlay .hw-frame-title[hidden] { display: none; }
.tc-overlay .hw-frame-page { display: flex; flex-direction: column; gap: 14px; padding-bottom: 8px; }
.tc-overlay .hw-frame-foot {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 18px;
  padding-top: 12px; margin-top: 6px; border-top: 3px dashed rgba(185, 151, 102, 0.55);
}
.tc-overlay .hw-frame-hints { display: flex; align-items: center; gap: 22px; font-size: 21px; color: var(--hw-ink-soft); }
.tc-overlay .hw-frame-hint { display: inline-flex; align-items: center; gap: 8px; }
.tc-overlay .hw-frame-hints .hw-key { min-width: 34px; height: 34px; font-size: 18px; padding: 0 8px; }
.tc-overlay[data-device="gamepad"] .hw-frame-hint[data-for="keys"],
.tc-overlay:not([data-device="gamepad"]) .hw-frame-hint[data-for="pad"] { display: none; }
.tc-overlay .hw-frame-acts { display: flex; align-items: center; gap: 18px; margin-left: auto; }
/* By touch nothing is pressed on a keyboard: no hints, and no foot without a button in it. */
.tc-overlay[data-input="touch"] .hw-frame-hints { display: none; }
.tc-overlay[data-input="touch"] .hw-frame-foot:not([data-buttons]) { display: none; }

/* ── The Menu button (ui/panels.ts; by touch it is the touch layer's own) ─────────────── */
.tc-overlay .hw-menu-btn {
  position: absolute; right: 28px; top: 24px; z-index: 6; pointer-events: auto; cursor: pointer;
  display: inline-flex; align-items: center; gap: 10px; min-height: 72px; padding: 0 18px; box-sizing: border-box;
  font-family: var(--tc-font-body); font-size: 25px; font-weight: 700; color: var(--hw-ink);
  background: var(--hw-paper); border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 4px 5px 0 rgba(20, 16, 26, 0.5);
}
/*
 * Room for it. Each scene's HUD places its own top right corner; until it does so by this
 * measure, the two boxes that stand there today step aside here (lane B, the road: yours).
 */
.tc-overlay { --hw-menu-room: 0px; }
.tc-overlay:not([data-input="touch"]) { --hw-menu-room: 236px; }
.tc-overlay:not([data-input="touch"]) .hw-hearth-home.hw-hearth-home { right: calc(28px + var(--hw-menu-room)); }
.tc-overlay:not([data-input="touch"]) .hwx-tr.hwx-tr { top: 120px; }
.tc-overlay .hw-menu-btn:hover { background: var(--hw-parchment-hi); }
.tc-overlay .hw-menu-btn[hidden], .tc-overlay[data-input="touch"] .hw-menu-btn { display: none; }
.tc-overlay .hw-menu-btn .hw-key { min-width: 38px; height: 38px; font-size: 19px; padding: 0 8px; }
.tc-overlay .hw-ink-icon { width: 38px; height: 38px; flex: none; display: block; }
.tc-overlay .hw-ink-icon path { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.tc-overlay .hw-frame-tab-pic .hw-ink-icon { width: 100%; height: 100%; }
/* Something in the book is ready: a gold dot on its corner. */
.tc-overlay .hw-menu-dot {
  position: absolute; top: -9px; right: -9px; width: 24px; height: 24px; box-sizing: border-box; border-radius: 50%;
  background: var(--hw-lantern); border: 3px solid var(--hw-ink); box-shadow: 0 0 14px rgba(255, 217, 131, 0.9);
}
.tc-overlay .hw-menu-dot[hidden] { display: none; }

/* ── The upgrade row (ui/upgrade-row.ts) ───────────────────────────────── */
.tc-overlay .hw-up {
  display: flex; align-items: center; gap: 20px; padding: 14px 18px;
  border: 3px solid rgba(42, 33, 48, 0.3); border-radius: var(--hw-wobble-soft);
  background: rgba(240, 227, 196, 0.55);
}
/* Ready is yours to take: a warm edge. */
.tc-overlay .hw-up[data-state="ready"] { border-color: var(--hw-ink); background: var(--hw-parchment-hi); box-shadow: 0 0 22px rgba(255, 217, 131, 0.5); }
.tc-overlay .hw-up-pic { flex: none; width: 84px; height: 84px; display: flex; align-items: center; justify-content: center; }
.tc-overlay .hw-up-pic > * { max-width: 100%; max-height: 100%; }
.tc-overlay .hw-up-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.tc-overlay .hw-up-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px 24px; flex-wrap: wrap; }
.tc-overlay .hw-up-name { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px; line-height: 1.15; }
.tc-overlay .hw-up-gives { font-size: 26px; font-weight: 600; }
.tc-overlay .hw-up-costs { display: flex; align-items: center; gap: 8px 14px; flex-wrap: wrap; font-size: 24px; }
.tc-overlay .hw-up-costs-word { color: var(--hw-ink-soft); }
.tc-overlay .hw-up-cost {
  display: inline-flex; align-items: center; gap: 8px; padding: 2px 12px; border-radius: 999px;
  border: 2px solid rgba(42, 33, 48, 0.35); background: rgba(255, 255, 255, 0.25); font-weight: 600;
}
.tc-overlay .hw-up-cost-pic { display: inline-flex; width: 30px; height: 30px; }
.tc-overlay .hw-up-cost-pic > * { width: 100%; height: 100%; }
.tc-overlay .hw-up-cost-word { font-weight: 500; }
.tc-overlay .hw-up-mark { width: 18px; height: 18px; box-sizing: border-box; border-radius: 50%; border: 3px solid rgba(42, 33, 48, 0.55); flex: none; }
.tc-overlay .hw-up-cost[data-ok] { border-color: var(--hw-ink); background: rgba(255, 217, 131, 0.55); }
.tc-overlay .hw-up-cost[data-ok] .hw-up-mark {
  width: 12px; height: 20px; border-radius: 0; border: solid var(--hw-ink); border-width: 0 4px 4px 0;
  transform: rotate(45deg) translate(-2px, -3px); margin: 0 5px 0 3px;
}
.tc-overlay .hw-up-line { margin: 0; font-size: 24px; line-height: 1.3; color: rgba(42, 33, 48, 0.82); }
.tc-overlay .hw-panel .hw-up-line { margin: 0; }
.tc-overlay .hw-up-bar { height: 16px; border: 2px solid var(--hw-ink); border-radius: 999px; overflow: hidden; background: rgba(42, 33, 48, 0.12); max-width: 520px; }
.tc-overlay .hw-up-bar > i { display: block; height: 100%; background: linear-gradient(90deg, var(--hw-lantern), var(--hw-glow)); }
.tc-overlay .hw-up-act { flex: none; display: flex; align-items: center; justify-content: flex-end; min-width: 190px; }
.tc-overlay .hw-up-notyet { font-size: 24px; font-style: italic; color: var(--hw-ink-soft); padding: 0 10px; }

/* ── Comfort ───────────────────────────────────────────────────────────── */
.tc-overlay[data-reduced-motion] *, .tc-overlay[data-reduced-motion] *::before, .tc-overlay[data-reduced-motion] *::after {
  animation: none !important; transition: none !important;
}
.tc-overlay .hw-sr {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}
`;

/*
 * The finger floor, in real CSS px (not run through toFrameUnits, so a tablet's small frame
 * unit cannot shrink it): played by touch, or on a coarse pointer, anything pressable in a panel
 * is at least 44 px tall. A toggle's whole row is its label, so the row is the target.
 */
const TOUCH_FLOOR = `
.tc-overlay[data-input="touch"] .tc-panel.hw-panel .tc-button,
.tc-overlay[data-input="touch"] .tc-panel.hw-panel .tc-field,
.tc-overlay[data-input="touch"] .tc-panel.hw-panel input[type="range"] { min-height: 44px; }
.tc-overlay[data-input="touch"] .tc-panel.hw-panel .tc-button { min-width: 44px; }
.tc-overlay[data-input="touch"] .tc-panel.hw-panel .tc-field input[type="checkbox"] { width: 28px; height: 28px; }
@media (pointer: coarse) {
  .tc-overlay .tc-panel.hw-panel.tc-card .tc-button,
  .tc-overlay .tc-panel.hw-panel.tc-card .tc-field,
  .tc-overlay .tc-panel.hw-panel.tc-card input[type="range"] { min-height: 44px; }
  .tc-overlay .tc-panel.hw-panel.tc-card .tc-button { min-width: 44px; }
  .tc-overlay .tc-panel.hw-panel.tc-card .tc-field input[type="checkbox"] { width: 28px; height: 28px; }
}

/* The frame on a small screen: the sheet fills it, and tabs with a picture drop their words. */
@media (max-width: 899px) {
  .tc-overlay .tc-panel.hw-frame, .tc-overlay .tc-panel.hw-frame[data-tabs] { width: 100%; height: 100%; max-width: 100%; max-height: 100%; }
  .tc-overlay .hw-frame-tab[data-pic]:not([aria-selected="true"]) .hw-frame-tab-word { display: none; }
}
.tc-overlay[data-input="touch"] .hw-frame-close, .tc-overlay[data-input="touch"] .hw-frame-tab { min-width: 44px; min-height: 44px; }
/* By touch Close shows no key: the cross is the whole button. */
.tc-overlay[data-input="touch"] .hw-frame-close > .hw-keys { display: none; }
@media (pointer: coarse) {
  .tc-overlay .hw-frame-close, .tc-overlay .hw-frame-tab { min-width: 44px; min-height: 44px; }
}
`;

let injected: WeakSet<Document> | undefined;

/** Inject the game stylesheet once per document (`createGame({ styles })`). */
export function ensureGameStyles(doc: Document = document): void {
  injected ??= new WeakSet();
  if (injected.has(doc)) return;
  injected.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'game';
  el.textContent = toFrameUnits(scaleFontSizes(CSS)) + TOUCH_FLOOR;
  doc.head.append(el);
}

/** `n` design px as a CSS length on the frame's layers (for inline styles). */
export const dpx = (n: number): string => `calc(${n} * var(--tc-unit, 1px))`;
