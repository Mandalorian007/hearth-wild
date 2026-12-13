/**
 * The look of the hearth's pages of the book (docs/design/menus.md). Design px, scoped under
 * `.tc-overlay`. Ink and gold on parchment; nothing here is ever frost (frost is harm).
 */
import { scaleFontSizes, toFrameUnits } from '@thunderclap-engine/engine/ui';

const CSS = `
.tc-overlay .hw-pg { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.tc-overlay .hw-pg-box { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.tc-overlay .hw-panel .hw-pg-head, .tc-overlay .hw-pg-head {
  margin: 0; font-family: var(--tc-font-body); font-style: normal; font-size: 22px; font-weight: 700;
  letter-spacing: 1.5px; text-transform: uppercase; color: var(--hw-ink-soft);
}
.tc-overlay .hw-panel .hw-pg-dim, .tc-overlay .hw-pg-dim { margin: 0; font-size: 24px; line-height: 1.3; color: rgba(42, 33, 48, 0.82); }

/* ── Gear: what you wear beside what can be made ─────────────────────────── */
.tc-overlay .hw-pg-gear { flex-direction: row; align-items: flex-start; gap: 26px; }
.tc-overlay .hw-pg-gear > [data-box="wear"] {
  flex: 0 0 470px; padding-right: 24px; border-right: 3px dashed rgba(185, 151, 102, 0.85);
}
.tc-overlay .hw-pg-gear > [data-box="make"], .tc-overlay .hw-pg-gear > [data-box="making"] { flex: 1 1 0; }
.tc-overlay .hw-wear { display: flex; align-items: flex-start; gap: 16px; }
.tc-overlay .hw-wear-pic {
  flex: none; padding: 4px; border: 3px solid rgba(42, 33, 48, 0.75); border-radius: var(--hw-wobble-soft);
  background: radial-gradient(circle at 50% 42%, rgba(255, 231, 166, 0.9), rgba(255, 250, 232, 0.5) 72%);
}
.tc-overlay .hw-wear-pic canvas { display: block; }
.tc-overlay .hw-wear-lines { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
.tc-overlay .hw-wear-pieces, .tc-overlay .hw-wear-more { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.tc-overlay .hw-panel .hw-wear-piece, .tc-overlay .hw-wear-piece { margin: 0; display: flex; flex-direction: column; gap: 0 14px; font-size: 24px; line-height: 1.25; }
.tc-overlay .hw-wear-piece b { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 28px; }
.tc-overlay .hw-wear-piece span { font-weight: 600; }
.tc-overlay .hw-wear-best { font-size: 20px; color: var(--hw-ink-soft); }
.tc-overlay .hw-panel .hw-wear-road, .tc-overlay .hw-wear-road { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 600; }
.tc-overlay .hw-wear-road small { font-size: 22px; font-weight: 400; }
.tc-overlay .hw-wear-bless { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 14px; font-size: 24px; line-height: 1.25; }
.tc-overlay .hw-wear-bless b { font-weight: 600; }
.tc-overlay .hw-wear-blessing { display: inline-flex; align-items: center; gap: 8px; }

/* ── Hearth: its level, the blessings carried and waiting ─────────────────── */
.tc-overlay .hw-panel .hw-hearth-level, .tc-overlay .hw-hearth-level {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 38px; line-height: 1.1;
}
.tc-overlay .hw-bl {
  display: flex; align-items: center; gap: 18px; padding: 10px 18px;
  border: 3px solid rgba(42, 33, 48, 0.3); border-radius: var(--hw-wobble-soft);
  background: rgba(240, 227, 196, 0.55);
}
/* Carried is yours: a warm edge. */
.tc-overlay .hw-bl[data-carried] { border-color: var(--hw-ink); background: var(--hw-parchment-hi); box-shadow: 0 0 22px rgba(255, 217, 131, 0.5); }
.tc-overlay .hw-bl-pic { flex: none; display: inline-flex; }
.tc-overlay .hw-bl-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.tc-overlay .hw-bl-head { display: flex; align-items: baseline; gap: 4px 18px; flex-wrap: wrap; }
.tc-overlay .hw-bl-name { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px; line-height: 1.15; }
.tc-overlay .hw-bl-from { font-size: 24px; color: var(--hw-ink-soft); }

/* ── Keepers: one button a keeper ─────────────────────────────────────────── */
.tc-overlay .hw-pg-keepers [data-box="keepers"] { gap: 12px; }
.tc-overlay .tc-panel .tc-button.hw-kp, .tc-overlay .hw-kp {
  display: flex; align-items: center; justify-content: flex-start; gap: 18px; width: 100%;
  padding: 8px 18px; text-align: left; font-size: 26px; font-weight: 400; line-height: 1.2; text-decoration: none;
}
.tc-overlay .hw-kp-pic { flex: none; display: inline-flex; }
.tc-overlay .hw-kp-name { flex: 0 0 190px; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px; }
.tc-overlay .hw-kp-doing { flex: 1 1 0; min-width: 0; }
.tc-overlay .hw-kp-how { flex: 0 1 300px; min-width: 0; color: var(--hw-ink-soft); }
/* It needs something: gold, the colour of what is yours to do. Never the cold one. */
.tc-overlay .hw-kp-how[data-need] { color: var(--hw-ink); font-weight: 600; background: rgba(255, 217, 131, 0.7); border-radius: 10px; padding: 2px 10px; }
.tc-overlay .hw-kp-mastery { flex: 0 0 110px; }
.tc-overlay .hw-kp-go { flex: none; font-size: 36px; line-height: 1; }

/* "Ready now": one gold line under the tabs, a button to the row it names. */
.tc-overlay .hw-panel .hw-ready {
  display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%;
  box-sizing: border-box; padding: 8px 18px; text-align: left; text-decoration: none;
  font-family: var(--tc-font-body); font-size: 26px; font-weight: 700; color: var(--hw-ink);
  background: rgba(255, 217, 131, 0.42); border: 3px solid var(--hw-ink); border-radius: 14px;
}
.tc-overlay .hw-panel .hw-ready[data-ready="0"] { background: transparent; border-style: dashed; border-color: rgba(42, 33, 48, 0.55); font-weight: 400; }
.tc-overlay .hw-panel .hw-ready:focus-visible { outline: 4px solid var(--hw-glow); outline-offset: 2px; box-shadow: 0 0 28px rgba(255, 217, 131, 0.55); }
.tc-overlay .hw-ready-go { font-size: 34px; line-height: 0.8; }
`;

/** Real CSS px: the breakpoint is the screen's, not the frame's. On a phone the boxes stack. */
const NARROW = `
@media (max-width: 899px) {
  .tc-overlay .hw-pg-gear { flex-direction: column; align-items: stretch; }
  .tc-overlay .hw-pg-gear > [data-box="wear"] {
    flex: none; padding-right: 0; border-right: 0; padding-bottom: 0.6em;
    border-bottom: 3px dashed rgba(185, 151, 102, 0.85);
  }
  .tc-overlay .hw-pg-gear > [data-box="make"], .tc-overlay .hw-pg-gear > [data-box="making"] { flex: none; }
  .tc-overlay .hw-wear-lines { flex-direction: row; gap: 0 1.4em; }
  .tc-overlay .hw-wear-pieces { flex: 1.15 1 0; gap: 0.25em; }
  .tc-overlay .hw-wear-more { flex: 1 1 0; gap: 0.12em; }
  /* Five lines beside a 76 px picture: set close, so the first thing to make keeps its button on the first screen (667x375). */
  .tc-overlay .hw-panel .hw-wear-more .hw-pg-dim, .tc-overlay .hw-wear-more .hw-pg-dim { line-height: 1.2; }
  .tc-overlay .hw-panel .hw-wear-piece, .tc-overlay .hw-wear-piece { flex-direction: row; align-items: baseline; justify-content: space-between; flex-wrap: wrap; }
  .tc-overlay .hw-wear-pic canvas { width: 76px !important; height: 76px !important; }
  .tc-overlay .hw-pg-gear { gap: 0.6em; }
  .tc-overlay .hw-kp-how { flex-basis: 30%; }
  .tc-overlay .hw-kp-mastery { flex-basis: 3.2em; }
}
`;

let done: WeakSet<Document> | undefined;

export function ensureMenuStyles(doc: Document = document): void {
  done ??= new WeakSet();
  if (done.has(doc)) return;
  done.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'hearth-menu';
  el.textContent = toFrameUnits(scaleFontSizes(CSS)) + NARROW;
  doc.head.append(el);
}
