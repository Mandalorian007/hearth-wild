/**
 * The look of the gear panel and the "being made" chip (craft-r7). Design px, scoped under
 * `.tc-overlay`. Gold and ink on parchment: a cost the store cannot pay is outlined, never red
 * and never frost (frost is harm).
 */
import { ensureSceneCss } from '../../../game/scene-css';

const CSS = `
/* ── The chip under the objective: a piece is being made ─────────────────── */
.tc-overlay .hw-gearchip {
  display: flex; align-items: center; gap: 10px; align-self: flex-start;
  margin-top: 8px; padding: 4px 18px 4px 6px; max-width: 100%;
  background: rgba(255, 250, 232, 0.9); border: 3px solid var(--hw-ink);
  border-radius: var(--hw-wobble-soft); color: var(--hw-ink);
  font-size: 24px; font-weight: 600; line-height: 1.15;
}
.tc-overlay .hw-gearchip[hidden] { display: none; }
.tc-overlay .hw-gearchip-art { display: block; flex: none; }
.tc-overlay .hw-gearchip-art canvas { display: block; }
.tc-overlay .hw-gearchip-body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.tc-overlay .hw-gearchip .hw-bar { display: block; height: 10px; min-width: 200px; }

/* ── The gear panel ──────────────────────────────────────────────────────── */
.tc-overlay .hw-gear { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 18px; width: 1500px; max-width: 100%; }
.tc-overlay .hw-gear-me {
  display: flex; flex-direction: column; align-items: center; gap: 6px; align-self: start;
  padding: 10px 10px 12px; border: 3px solid rgba(42, 33, 48, 0.75); border-radius: var(--hw-wobble-soft);
  background: radial-gradient(circle at 50% 42%, rgba(255, 231, 166, 0.9), rgba(255, 250, 232, 0.5) 72%);
}
.tc-overlay .hw-gear-me small { font-size: 22px; opacity: 0.8; }
.tc-overlay .hw-gear canvas { display: block; flex: none; }
.tc-overlay .hw-gear-rows { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.tc-overlay .hw-gear-row {
  display: grid; grid-template-columns: auto minmax(0, 5fr) auto minmax(0, 9fr); gap: 4px 18px; align-items: center;
  background: rgba(255, 250, 232, 0.55); border: 3px solid rgba(42, 33, 48, 0.75);
  border-radius: var(--hw-wobble-soft); padding: 10px 18px 10px 10px;
}
.tc-overlay .hw-gear-row[data-here] { border-left: 12px solid var(--hw-lantern); }
.tc-overlay .hw-gear-row[data-state="best"] { grid-template-columns: auto minmax(0, 5fr) minmax(0, 9fr); }
.tc-overlay .hw-gear-art {
  border-radius: 50%; background: radial-gradient(circle, rgba(255, 231, 166, 0.85), rgba(255, 231, 166, 0) 70%);
}
.tc-overlay .hw-gear-now, .tc-overlay .hw-gear-next { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.tc-overlay .hw-gear-row b[data-role] {
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 32px; line-height: 1.1;
}
.tc-overlay .hw-gear-row span[data-role] { font-size: 25px; line-height: 1.2; }
.tc-overlay .hw-gear-row small { font-size: 20px; opacity: 0.7; }
.tc-overlay .hw-gear-row .hw-gear-num { color: #8a5a10; font-size: 30px; font-weight: 800; }
.tc-overlay .hw-gear-arrow { font-size: 44px; line-height: 1; opacity: 0.7; }
.tc-overlay .hw-gear-row p { margin: 0; }
.tc-overlay .hw-gear-facts, .tc-overlay .hw-gear-why { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.tc-overlay .hw-gear-row .hw-gear-state { font-size: 23px; font-weight: 600; color: #5a4326; }
.tc-overlay .hw-gear-row .hw-costs { font-size: 21px; }
.tc-overlay .hw-gear-row .hw-row { gap: 14px; margin-top: 2px; align-items: center; }
.tc-overlay .hw-gear-row .hw-bar { margin-top: 2px; }

/* A phone held sideways (design §4, 667 × 375): the traveller steps aside and each row is three
   lines: both names, the new number with its cost, and what is true of it now. */
@media (max-width: 900px), (max-height: 480px) {
  .tc-overlay .hw-gear { grid-template-columns: minmax(0, 1fr); }
  .tc-overlay .hw-gear-me { display: none; }
  .tc-overlay .hw-gear-panel .hw-lead { display: none; }
  .tc-overlay .hw-gear-row small, .tc-overlay .hw-gear-row [data-role="now"] { display: none; }
  .tc-overlay .hw-gear-rows { gap: 6px; }
  .tc-overlay .tc-panel.hw-gear-panel .hw-panel-body .hw-row[data-hw-foot] { margin-top: 0; padding-top: 10px; }
  .tc-overlay .hw-gear-panel .hw-live { padding-bottom: 0; }
  .tc-overlay .hw-gear-row .hw-why, .tc-overlay .hw-gear-row .hw-dim, .tc-overlay .hw-gear-row .hw-gear-state { font-size: 21px; }
  .tc-overlay .hw-gear-row, .tc-overlay .hw-gear-row[data-state="best"] {
    grid-template-columns: auto auto auto minmax(0, 1fr); gap: 0 12px; padding: 3px 14px 3px 8px;
  }
  .tc-overlay .hw-gear-now, .tc-overlay .hw-gear-next { display: contents; }
  .tc-overlay .hw-gear-art { grid-column: 1; grid-row: 1 / span 3; align-self: center; }
  .tc-overlay .hw-gear-art canvas { width: 92px !important; height: 92px !important; }
  .tc-overlay .hw-gear-arrow { font-size: 30px; }
  .tc-overlay .hw-gear-row b[data-role] { font-size: 29px; }
  .tc-overlay .hw-gear-next > :not([data-role="next-name"]) { grid-column: 2 / -1; }
  .tc-overlay .hw-gear-row[data-state="best"] .hw-gear-next > * { grid-column: 2 / -1; }
  .tc-overlay .hw-gear-facts, .tc-overlay .hw-gear-why {
    flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 16px;
  }
  .tc-overlay .hw-gear-why { justify-content: flex-start; }
  .tc-overlay .hw-gear-row .hw-row { margin-top: 0; }
  /* A piece that can be started: its button stands at the row's end, beside two lines. */
  .tc-overlay .hw-gear-row[data-state="can"] { grid-template-columns: auto auto auto minmax(0, 1fr) auto; }
  .tc-overlay .hw-gear-row[data-state="can"] .hw-gear-art { grid-row: 1 / span 2; }
  .tc-overlay .hw-gear-row[data-state="can"] .hw-gear-facts { grid-column: 2 / 5; grid-row: 2; justify-content: flex-start; }
  .tc-overlay .hw-gear-row[data-state="can"] .hw-gear-next > .hw-row { grid-column: 5; grid-row: 1 / span 2; align-self: center; }
  .tc-overlay .hw-gear-row[data-state="can"] .hw-row .hw-dim { display: none; }
  .tc-overlay .hw-gear-row .hw-bar { margin-top: 4px; }
}
`;

export function ensureGearStyles(doc: Document = document): void {
  ensureSceneCss('gear', CSS, doc);
}
