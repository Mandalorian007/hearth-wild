/**
 * The ending's stylesheet (design px, scoped under `.tc-overlay`; `ensureSceneCss` scales it).
 * The flourish lives here, not in the frame loop: the light rolling out over the valley is one
 * animated gradient stop, the embers are a fixed handful of elements moved by keyframes, and
 * the book closes with one transform. With reduced motion on, every animation is off and each
 * element rests in its final state (the dark is gone, the embers are hidden, the book is shut).
 * Warm colours only: nothing here is frost.
 */
import { FINALE_LIGHT } from '../../art/finale';

const LX = `${(FINALE_LIGHT.x * 100).toFixed(1)}%`;
const LY = `${(FINALE_LIGHT.y * 100).toFixed(1)}%`;

export const ENDING_CSS = /* css */ `
@property --hw-roll { syntax: '<percentage>'; inherits: false; initial-value: 130%; }

.tc-overlay .hw-ending { display: grid; place-items: center; }
.tc-overlay .hw-ending .hw-page { gap: 18px; }
.tc-overlay .hw-ending .hw-plate { flex: 1 1 300px; min-height: calc(220px - var(--hw-grow) * 200px); }
.tc-overlay .hw-ending .hw-page-foot .tc-button { white-space: nowrap; }
.tc-overlay .hw-ending .hw-page-body p { font-size: 31px; }
.tc-overlay .hw-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
.tc-overlay .hw-choice {
  display: flex; flex-direction: column; gap: 8px; align-items: stretch; text-align: left;
  font-family: var(--tc-font-body); color: var(--hw-ink); cursor: pointer;
  background: var(--hw-parchment-hi); border: 3px solid var(--hw-ink);
  border-radius: var(--hw-wobble-soft); padding: 18px 24px 20px;
  box-shadow: 5px 6px 0 var(--hw-ink-soft);
  transition: transform 90ms ease-out, box-shadow 90ms ease-out;
}
.tc-overlay .hw-choice:hover, .tc-overlay .hw-choice:focus-visible { transform: translate(-2px, -3px); box-shadow: 8px 10px 0 var(--hw-ink-soft); }
.tc-overlay .hw-choice:focus-visible { outline: 4px solid var(--hw-lantern); outline-offset: 4px; }
.tc-overlay .hw-choice[data-choice="mend"] { background: linear-gradient(170deg, #ffe7a6 0%, var(--hw-lantern) 130%); }
.tc-overlay .hw-choice[data-choice="keep"] { background: linear-gradient(170deg, #e9dfc6 0%, #c9bfa6 130%); }
.tc-overlay .hw-choice b { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 46px; line-height: 1.1; }
.tc-overlay .hw-choice span { font-size: 26px; line-height: 1.3; }
.tc-overlay .hw-choice span[data-role="then"] { font-weight: 600; border-top: 3px dashed rgba(42, 33, 48, 0.4); padding-top: 8px; }
.tc-overlay .hw-ending-note { margin: 0; font-size: 24px; color: rgba(42, 33, 48, 0.8); }
/* How to answer, for the hand in use: no answer starts focused, so the page says how to pick. */
.tc-overlay .hw-ending-keys { margin: 0; font-size: 24px; font-weight: 600; color: var(--hw-ink); }
.tc-overlay .hw-ending-keys > span { display: flex; align-items: center; gap: 10px; }
.tc-overlay .hw-ending-keys .hw-key { min-width: 36px; height: 36px; font-size: 19px; }
.tc-overlay:not([data-input="touch"]) .hw-ending-keys > [data-for="touch"],
.tc-overlay[data-input="touch"] .hw-ending-keys > [data-for="keys"] { display: none; }

/* A page that has just opened reads nothing for a moment: its buttons say so by waiting, dim. */
.tc-overlay .hw-ending :is(.hw-turn, .hw-next-row) { transition: opacity 260ms ease-out; }
.tc-overlay .hw-ending[data-settling] :is(.hw-turn, .hw-next-row, .hw-page-foot .tc-button) { opacity: 0.45; }
.tc-overlay .hw-ending .hw-page-foot .tc-button[data-variant="ghost"] { text-align: left; min-width: 0; }

/* ── The last picture: your hearth at first light ─────────────────────── */
.tc-overlay .hw-ending[data-phase="home"] { display: block; background: #2a2433; }
.tc-overlay .hw-finale { position: absolute; inset: 0; overflow: hidden; }
.tc-overlay .hw-finale-picture {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 30% 34% at ${LX} ${LY}, rgba(255, 224, 165, 0.95) 0%, rgba(242, 181, 74, 0.4) 46%, rgba(242, 181, 74, 0) 100%),
    linear-gradient(180deg, #f1d9a4 0%, #e3c48a 34%, #9aa46c 36%, #7f9458 100%);
}
.tc-overlay .hw-finale-picture canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
.tc-overlay .hw-finale-dark {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(circle farthest-corner at ${LX} ${LY},
    rgba(42, 36, 51, 0) calc(var(--hw-roll) - 16%),
    rgba(42, 36, 51, 0.6) calc(var(--hw-roll) - 6%),
    rgba(42, 36, 51, 0.95) var(--hw-roll));
  animation: hw-finale-roll 7.5s cubic-bezier(0.5, 0.05, 0.3, 1) backwards;
}
@keyframes hw-finale-roll {
  0%, 10% { --hw-roll: 8%; opacity: 1; }
  90% { --hw-roll: 130%; opacity: 1; }
  100% { --hw-roll: 130%; opacity: 0; }
}
.tc-overlay .hw-finale-embers { position: absolute; left: ${LX}; top: ${LY}; width: 0; height: 0; pointer-events: none; }
.tc-overlay .hw-finale-embers i {
  position: absolute; left: 0; top: 0; width: 9px; height: 9px; border-radius: 50%; opacity: 0;
  background: #fff0bf; box-shadow: 0 0 14px 5px rgba(255, 217, 131, 0.6);
  animation: hw-finale-ember var(--d, 6s) linear var(--w, 0s) infinite;
}
@keyframes hw-finale-ember {
  0% { transform: translate(calc(var(--x, 0) * 1.4px), 0) scale(0.5); opacity: 0; }
  14% { opacity: 0.95; }
  70% { opacity: 0.7; }
  100% { transform: translate(calc(var(--x, 0) * 10px), -430px) scale(1.1); opacity: 0; }
}
.tc-overlay .hw-finale-caption {
  position: absolute; left: 0; right: 0; top: 30px; margin: 0 auto; box-sizing: border-box;
  width: calc(1240px + var(--hw-grow) * 420px); padding: 14px 44px 18px; text-align: center;
  color: var(--hw-ink); background: var(--hw-paper); border: 3px solid var(--hw-ink);
  border-radius: var(--hw-wobble-soft); box-shadow: 5px 6px 0 var(--hw-ink-soft);
  animation: hw-finale-words 1.4s ease-out 2.6s backwards;
}
.tc-overlay .hw-finale-caption h2 { margin: 0 0 2px; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 50px; line-height: 1.1; }
.tc-overlay .hw-finale-caption p { margin: 2px 0 0; font-size: 28px; line-height: 1.3; }
@keyframes hw-finale-words { from { opacity: 0; } to { opacity: 1; } }
.tc-overlay .hw-finale-foot { position: absolute; right: 44px; bottom: 38px; }
.tc-overlay .hw-finale-foot .tc-button { white-space: nowrap; }

/* ── Your story, in numbers ───────────────────────────────────────────── */
.tc-overlay .hw-ending-numbers h2 { margin-bottom: 0; }
.tc-overlay .hw-numbers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px 20px; margin: 0; }
.tc-overlay .hw-numbers > div {
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  padding: 20px 14px 22px; background: var(--hw-parchment-hi); border: 3px solid rgba(42, 33, 48, 0.78);
  border-radius: var(--hw-wobble-soft);
  animation: hw-number-in 420ms ease-out backwards;
}
.tc-overlay .hw-numbers > div:nth-child(2) { animation-delay: 70ms; }
.tc-overlay .hw-numbers > div:nth-child(3) { animation-delay: 140ms; }
.tc-overlay .hw-numbers > div:nth-child(4) { animation-delay: 210ms; }
.tc-overlay .hw-numbers > div:nth-child(5) { animation-delay: 280ms; }
.tc-overlay .hw-numbers > div:nth-child(6) { animation-delay: 350ms; }
.tc-overlay .hw-numbers > div:nth-child(7) { animation-delay: 420ms; }
.tc-overlay .hw-numbers > div:nth-child(8) { animation-delay: 490ms; }
.tc-overlay .hw-numbers > div:nth-child(9) { animation-delay: 560ms; }
@keyframes hw-number-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.tc-overlay .hw-numbers dd { margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 66px; line-height: 1.08; color: var(--hw-ink); }
.tc-overlay .hw-numbers dt { font-size: 25px; line-height: 1.22; color: rgba(42, 33, 48, 0.86); }

/* ── The book closes ──────────────────────────────────────────────────── */
.tc-overlay .hw-ending[data-phase="thanks"] { perspective: 2800px; }
.tc-overlay .hw-cover {
  box-sizing: border-box; width: calc(1560px + var(--hw-grow) * 440px); max-width: 1860px;
  min-height: 820px; max-height: 1040px; padding: 60px 70px 56px;
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 60px; align-items: center;
  color: var(--hw-text);
  background:
    radial-gradient(ellipse 60% 70% at 26% 40%, rgba(242, 181, 74, 0.24) 0%, rgba(242, 181, 74, 0) 72%),
    linear-gradient(160deg, #4b3b53 0%, #3a2d44 55%, #2e2438 100%);
  border: 4px solid #1c1622; border-radius: 12px 30px 30px 12px;
  box-shadow: inset 0 0 0 12px #3a2d44, inset 0 0 0 15px rgba(185, 151, 102, 0.75), 14px 18px 0 rgba(20, 14, 26, 0.55);
  transform-origin: left center;
  animation: hw-cover-close 1.25s cubic-bezier(0.3, 0.7, 0.2, 1) backwards;
}
@keyframes hw-cover-close { from { transform: rotateY(-94deg); } to { transform: none; } }
.tc-overlay .hw-cover-words { display: flex; flex-direction: column; gap: 16px; text-align: center; align-items: center; }
.tc-overlay .hw-cover-words h2 {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500;
  font-size: 116px; line-height: 1.05; color: var(--hw-glow); text-shadow: 0 0 44px rgba(242, 181, 74, 0.5);
}
.tc-overlay .hw-cover-words p { margin: 0; }
.tc-overlay .hw-cover-thanks { font-family: var(--tc-font-display); font-style: italic; font-size: 52px; line-height: 1.15; color: var(--hw-parchment-hi); }
.tc-overlay .hw-cover-makers { font-size: 29px; line-height: 1.4; max-width: 640px; }
.tc-overlay .hw-cover-note { font-size: 25px; line-height: 1.35; max-width: 640px; color: rgba(234, 220, 189, 0.86); }
.tc-overlay .hw-cover-credits {
  display: flex; flex-direction: column; gap: 4px; font-size: 22px; line-height: 1.3; color: rgba(234, 220, 189, 0.8);
  padding-top: 16px; border-top: 3px dashed rgba(185, 151, 102, 0.6); max-width: 640px;
}
.tc-overlay .hw-next {
  display: flex; flex-direction: column; gap: 16px; box-sizing: border-box; padding: 26px 34px 30px;
  color: var(--hw-ink); background: var(--hw-paper); border: 3px solid var(--hw-ink);
  border-radius: var(--hw-wobble-soft); box-shadow: 5px 6px 0 rgba(20, 14, 26, 0.6);
  /* A filled Stormwatch slot may make the card taller than the cover: it scrolls inside itself. */
  max-height: 920px; overflow-y: auto;
}
.tc-overlay .hw-next-title { margin: 0; font-family: var(--tc-font-display); font-style: italic; font-size: 40px; line-height: 1.1; }
.tc-overlay .hw-next-row { display: flex; flex-direction: column; gap: 6px; }
.tc-overlay .hw-next-row > p { margin: 0; font-size: 23px; line-height: 1.3; color: rgba(42, 33, 48, 0.86); }
.tc-overlay .hw-next-row .tc-button { width: 100%; box-sizing: border-box; }
.tc-overlay .hw-next-slot:empty { display: none; }
/* The one link out: a button like the others, marked as leading away before it is pressed. */
.tc-overlay .hw-discord { align-items: stretch; }
.tc-overlay .hw-discord .tc-link-row { display: block; }
.tc-overlay .hw-discord .tc-link-copy { display: none; }
.tc-overlay .hw-discord .tc-link-anchor {
  display: flex; align-items: center; justify-content: center; gap: 12px; text-decoration: none; cursor: pointer;
}
.tc-overlay .hw-discord .tc-link-anchor::after { content: '\\2197'; font-size: 28px; line-height: 1; }
`;
