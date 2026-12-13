/**
 * The look and the motion of the "you got something" moment (ui/moment.ts). Design px, scoped
 * under `.tc-overlay`, injected the first time a moment shows (`ensureMomentStyles`).
 *
 * Every beat is a CSS animation with a delay counted from the moment the node is added, so
 * nothing runs per frame in script. `--h` is the hush before the burst; the rest of the
 * storyboard hangs off it (docs/workstreams/moment-r7.md has the times). `--k` scales how far the
 * motes fly for the smaller sizes. Gold and ink only: frost is harm and has no place here.
 *
 * With less motion (`data-reduced`) the burst, rays and motes are not in the DOM at all and
 * every animation is off but one plain fade.
 */
import { ensureSceneCss } from '../game/scene-css';

const CSS = `
@property --hw-moment-n { syntax: '<integer>'; inherits: false; initial-value: 0; }

/* The panel the stack gives a moment that pauses the world: the whole picture, no chrome. */
.tc-overlay .tc-panel.hw-moment-panel {
  position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none;
  overflow: hidden; animation: none; background: none; border: 0; padding: 0; box-shadow: none;
}
.tc-overlay .tc-panel-host:has(> .hw-moment-panel) > .tc-backdrop { background: transparent; animation: none; }
/* A moment owns the screen whether or not it pauses: the touch buttons step out as under a panel. */
.tc-overlay[data-hw-moment="medium"] .hw-touch,
.tc-overlay[data-hw-moment="large"] .hw-touch { visibility: hidden; }

.tc-overlay .hw-moment {
  --h: 220ms; --k: 1;
  position: absolute; inset: 0; overflow: hidden; pointer-events: auto; outline: none;
  color: #fff3d0; font-family: var(--tc-font-body); text-align: center;
  background: radial-gradient(ellipse 75% 85% at 50% 40%, rgba(66, 46, 40, 0.8) 0%, rgba(24, 18, 30, 0.92) 100%);
  animation: hw-moment-fade 200ms ease-out both;
}
.tc-overlay .hw-moment[data-size="medium"] { --h: 120ms; --k: 0.72; }
.tc-overlay .hw-moment[data-state="out"] { animation: hw-moment-out 160ms ease-in both; }
.tc-overlay .hw-moment-stage {
  position: absolute; inset: 0; box-sizing: border-box; padding: 34px 80px 30px;
  display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center;
  grid-template-rows: minmax(0, 430px); grid-auto-rows: auto;
}
.tc-overlay .hw-moment[data-size="medium"] .hw-moment-stage { grid-template-rows: minmax(0, 310px); }

/* The words stand in front of the light and the motes, never behind them. */
.tc-overlay .hw-moment-stage > :not(.hw-moment-pic) { position: relative; z-index: 1; }

/* ── the picture and its light ─────────────────────────────────────────── */
.tc-overlay .hw-moment-pic {
  /* The one part that gives: the picture takes what the words leave, and is never cut. */
  min-height: 0; height: 100%; width: 100%; display: grid; place-items: center;
  container-type: size;
}
.tc-overlay .hw-moment-art {
  position: relative; width: min(100cqw, 100cqh); height: min(100cqw, 100cqh);
}
.tc-overlay .hw-moment-art canvas {
  position: relative; display: block; width: 100%; height: 100%;
  animation: hw-moment-rise 560ms cubic-bezier(0.2, 0.9, 0.3, 1) calc(var(--h) + 60ms) both;
}
.tc-overlay .hw-moment-burst, .tc-overlay .hw-moment-rays, .tc-overlay .hw-moment-ring {
  position: absolute; inset: -62%; border-radius: 50%; pointer-events: none;
}
.tc-overlay .hw-moment-burst {
  background: radial-gradient(circle, rgba(255, 243, 208, 0.95) 0%, rgba(255, 217, 131, 0.72) 20%, rgba(242, 181, 74, 0.3) 44%, rgba(242, 181, 74, 0) 68%);
  animation: hw-moment-burst 700ms ease-out var(--h) both;
}
.tc-overlay .hw-moment-rays {
  background: repeating-conic-gradient(from 0deg, rgba(255, 217, 131, 0.3) 0deg 8deg, rgba(255, 217, 131, 0) 8deg 30deg);
  -webkit-mask-image: radial-gradient(circle, #000 16%, transparent 68%);
  mask-image: radial-gradient(circle, #000 16%, transparent 68%);
  animation: hw-moment-pop 640ms cubic-bezier(0.2, 0.9, 0.3, 1.2) var(--h) both, hw-moment-turn 60s linear infinite;
}
.tc-overlay .hw-moment-ring {
  inset: 0; border: 7px solid rgba(255, 231, 166, 0.95);
  animation: hw-moment-ring 720ms ease-out var(--h) both;
}
.tc-overlay .hw-moment-motes { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; }
.tc-overlay .hw-moment-motes i {
  position: absolute; left: 0; top: 0; width: calc(var(--s) * 1px); height: calc(var(--s) * 1px);
  margin: calc(var(--s) * -0.5px); border-radius: 50%;
  background: radial-gradient(circle, #fff3d0 0%, #ffd983 40%, rgba(242, 181, 74, 0) 72%);
  animation:
    hw-moment-fly 900ms cubic-bezier(0.15, 0.8, 0.3, 1) calc(var(--h) + var(--t)) both,
    hw-moment-twinkle 2600ms ease-in-out calc(var(--h) + var(--t) + 900ms) infinite;
}

/* ── the words ─────────────────────────────────────────────────────────── */
.tc-overlay .hw-moment-kind {
  flex: none; margin: 12px 0 0; font-size: 28px; font-weight: 700; line-height: 1.2; color: var(--hw-glow);
  animation: hw-moment-up 300ms ease-out calc(var(--h) + 360ms) both;
}
.tc-overlay .hw-moment-title {
  flex: none; margin: 2px 0 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500;
  font-size: 92px; line-height: 1.08; text-shadow: 0 4px 0 rgba(20, 16, 26, 0.6);
  animation: hw-moment-up 360ms ease-out calc(var(--h) + 440ms) both;
}
.tc-overlay .hw-moment[data-size="medium"] .hw-moment-title { font-size: 72px; }
.tc-overlay .hw-moment-changes {
  flex: none; list-style: none; margin: 12px 0 0; padding: 0; font-size: 30px; line-height: 1.32;
}
.tc-overlay .hw-moment-changes li {
  animation: hw-moment-up 280ms ease-out calc(var(--h) + 600ms + var(--i) * 130ms) both;
}
.tc-overlay .hw-moment-num {
  position: relative; display: inline-block; color: var(--hw-glow); font-weight: 700;
  font-variant-numeric: tabular-nums;
}
/* A number that changed counts from the old value to the new; the real text waits under it. */
.tc-overlay .hw-moment-roll {
  position: absolute; left: 50%; top: 0; translate: -50% 0; font-style: normal; white-space: nowrap;
  counter-reset: hw-moment-n var(--hw-moment-n);
  animation:
    hw-moment-count 520ms ease-out calc(var(--h) + 760ms + var(--i) * 130ms) both,
    hw-moment-hide 1ms linear calc(var(--h) + 1280ms + var(--i) * 130ms) both;
}
.tc-overlay .hw-moment-roll::after { content: counter(hw-moment-n); }
.tc-overlay .hw-moment-roll + span {
  animation: hw-moment-show 1ms linear calc(var(--h) + 1280ms + var(--i) * 130ms) both;
}
.tc-overlay .hw-moment-was { opacity: 0.75; }

/* ── the one button: there once the guard is down ──────────────────────── */
.tc-overlay .hw-moment-go { flex: none; margin-top: 24px; display: flex; justify-content: center; }
.tc-overlay .hw-moment-go .tc-button {
  display: inline-flex; align-items: center; gap: 14px;
  opacity: 0; visibility: hidden; transition: opacity 220ms ease-out;
}
.tc-overlay .hw-moment[data-armed] .hw-moment-go .tc-button {
  opacity: 1; visibility: visible; box-shadow: 0 5px 0 var(--hw-ink), 0 0 30px rgba(255, 217, 131, 0.8);
}

/* ── small: a flourish at the top that never takes a press ─────────────── */
.tc-overlay .hw-moment-small {
  position: absolute; left: 50%; top: 22px; translate: -50% 0; box-sizing: border-box; max-width: 54%;
  display: flex; align-items: center; gap: 16px; padding: 8px 30px 8px 12px; pointer-events: none;
  background: var(--hw-paper); color: var(--hw-ink); font-family: var(--tc-font-body); text-align: left;
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 0 5px 0 rgba(20, 16, 26, 0.5), 0 0 34px rgba(255, 217, 131, 0.85);
  animation: hw-moment-drop 340ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
}
.tc-overlay .hw-moment-small[data-state="out"] { animation: hw-moment-out 300ms ease-in both; }
.tc-overlay .hw-moment-small .hw-moment-art { flex: none; width: 84px; height: 84px; }
.tc-overlay .hw-moment-small .hw-moment-art canvas {
  animation: hw-moment-rise 420ms cubic-bezier(0.2, 0.9, 0.3, 1) 120ms both;
}
.tc-overlay .hw-moment-small .hw-moment-burst { inset: -18%; animation-delay: 80ms; }
.tc-overlay .hw-moment-small .hw-moment-kind {
  margin: 0; font-size: 22px; color: #8a5a1c; animation: none;
}
.tc-overlay .hw-moment-small .hw-moment-title {
  margin: 0; font-size: 40px; text-shadow: none; animation: none;
}
.tc-overlay .hw-moment-small .hw-moment-changes { margin: 0; font-size: 24px; }
.tc-overlay .hw-moment-small .hw-moment-changes li { animation: none; }
.tc-overlay .hw-moment-small .hw-moment-num { color: inherit; }

/* ── less motion: one fade, nothing moves ──────────────────────────────── */
.tc-overlay .hw-moment[data-reduced] *, .tc-overlay .hw-moment-small[data-reduced] * { animation: none; }
.tc-overlay .hw-moment-small[data-reduced] { animation: hw-moment-fade 200ms ease-out both; }
.tc-overlay .hw-moment[data-reduced] .hw-moment-go .tc-button { transition: none; }

@keyframes hw-moment-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes hw-moment-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes hw-moment-up { from { opacity: 0; translate: 0 22px; } to { opacity: 1; translate: 0 0; } }
@keyframes hw-moment-rise {
  0% { opacity: 0; translate: 0 70px; scale: 0.5; }
  60% { opacity: 1; translate: 0 -10px; scale: 1.07; }
  100% { opacity: 1; translate: 0 0; scale: 1; }
}
@keyframes hw-moment-burst {
  0% { opacity: 0; scale: 0.05; }
  35% { opacity: 1; scale: 1.2; }
  100% { opacity: 0.9; scale: 1; }
}
@keyframes hw-moment-pop { from { opacity: 0; scale: 0.2; } to { opacity: 1; scale: 1; } }
@keyframes hw-moment-turn { from { rotate: 0deg; } to { rotate: 360deg; } }
@keyframes hw-moment-ring { from { opacity: 0.95; scale: 0.3; } to { opacity: 0; scale: 2.5; } }
@keyframes hw-moment-fly {
  0% { opacity: 0; translate: 0 0; scale: 0.4; }
  25% { opacity: 1; }
  100% { opacity: 0.85; translate: calc(var(--x) * var(--k) * 1px) calc(var(--y) * var(--k) * 1px); scale: 1; }
}
@keyframes hw-moment-twinkle { 0%, 100% { opacity: 0.85; } 50% { opacity: 0.25; } }
@keyframes hw-moment-count { from { --hw-moment-n: var(--from); } to { --hw-moment-n: var(--to); } }
@keyframes hw-moment-hide { from { visibility: visible; } to { visibility: hidden; } }
@keyframes hw-moment-show { from { visibility: hidden; } to { visibility: visible; } }
@keyframes hw-moment-drop {
  from { opacity: 0; translate: -50% -46px; scale: 0.9; }
  to { opacity: 1; translate: -50% 0; scale: 1; }
}
`;

/**
 * In CSS px on purpose (the frame unit cannot shrink it): under touch or a coarse pointer the
 * moment's button is never under 44 px (D-044).
 */
const TOUCH_FLOOR = `
.tc-overlay[data-input="touch"] .hw-moment .tc-button { min-height: 44px; min-width: 44px; }
@media (pointer: coarse) {
  .tc-overlay .hw-moment .tc-button { min-height: 44px; min-width: 44px; }
}
`;

const floored = new WeakSet<Document>();

/** Inject the moment's stylesheet once per document. */
export function ensureMomentStyles(doc: Document): void {
  ensureSceneCss('moment', CSS, doc);
  if (floored.has(doc) && doc.head.querySelector('style[data-hw="moment-floor"]')) return;
  floored.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'moment-floor';
  el.textContent = TOUCH_FLOOR;
  doc.head.append(el);
}
