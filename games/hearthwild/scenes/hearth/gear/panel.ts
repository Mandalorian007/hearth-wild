/**
 * The gear panel's body (craft-r7; docs/design/gear-and-craft.md §4): the traveller wearing what
 * they have, and one row a piece. A row says what the piece is and does now, what the next step
 * is and does ("Strike hits for 16, was 14"), what it costs against what the store holds, and
 * then exactly one of: a button to start it, why it cannot be started and where the missing
 * good is found, how the making goes and when it is ready, or that it is as good as it gets.
 *
 * The panel shell (title, close, focus, redraw) is `HomePanels.show` in ../panels.ts.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { GEAR_DEFS } from '../../../content/gear';
import { line } from '../../../content/lines';
import { GEAR_NOW, GEAR_WHERE } from '../../../content/lines/gear';
import type { GearRow, HearthState } from '../../../rules/hearth';
import { gearNumber, gearRows } from '../../../rules/hearth';
import type { GearId, Stock } from '../../../rules/types';
import { gearPicture, wearingPicture } from './picture';
import { ensureGearStyles } from './styles';
import { benchName, firstShort, gearName, makingLine, nowLine, rowState, stateLine } from './words';

export interface GearPanelEnv {
  state: HearthState;
  /** The clock is not running (the opening): a piece is ready "when you come home". */
  still: boolean;
  /** The piece whose bench the traveller stands at, if any: its row is marked. */
  here: GearId | null;
  /** A panel button with `data-action`. */
  button(id: string, label: string, run: () => void, primary: boolean): HTMLElement;
  /** Cost chips, have against need. */
  costs(cost: Partial<Stock>): HTMLElement;
  /** Start the next step of this piece (pays, tells the scene, redraws). */
  start(gear: GearId): void;
}

/** "Strike hits for <b>16</b>, was 14": the new number stands out. */
function nextNodes(gear: GearId, level: number): Node[] {
  const [before, after] = line(GEAR_NOW[gear], { n: '\u0001' }).split('\u0001');
  return [
    document.createTextNode(before ?? ''),
    h('b', { class: 'hw-gear-num' }, String(gearNumber(gear, level))),
    document.createTextNode((after ?? '') + line('gear.was', { was: gearNumber(gear, level - 1) })),
  ];
}

function bar(v: number): HTMLElement {
  const el = h('div', { class: 'hw-bar' }, h('i'));
  el.style.setProperty('--v', String(Math.max(0, Math.min(1, v))));
  return el;
}

function row(env: GearPanelEnv, r: GearRow): HTMLElement {
  const state = rowState(r);
  const max = GEAR_DEFS[r.gear].length;
  const el = h('div', { class: 'hw-gear-row', 'data-gear-row': r.gear, 'data-state': state });
  if (env.here === r.gear) el.dataset.here = '';

  const now = h(
    'div',
    { class: 'hw-gear-now' },
    h('b', { 'data-role': 'name' }, gearName(r.gear, r.level)),
    h('span', { 'data-role': 'now' }, nowLine(r.gear, r.level)),
    h('small', null, line('gear.level', { n: r.level, max })),
  );
  el.append(h('div', { class: 'hw-gear-art' }, gearPicture(r.gear, r.level, 132)), now);

  const next = h('div', { class: 'hw-gear-next' });
  if (state === 'best') {
    next.append(h('p', { class: 'hw-good', 'data-role': 'state' }, line('gear.state.best')));
    el.append(next);
    return el;
  }
  const to = r.level + 1;
  el.append(h('div', { class: 'hw-gear-arrow', 'aria-hidden': 'true' }, '→'));
  // The number and its cost share a line where the screen is short (styles.ts).
  const facts = h(
    'div',
    { class: 'hw-gear-facts' },
    h('span', { 'data-role': 'next' }, ...nextNodes(r.gear, to)),
  );
  next.append(h('b', { 'data-role': 'next-name' }, gearName(r.gear, to)), facts);
  if (state === 'making') {
    next.append(
      bar(r.progress ?? 0),
      h(
        'p',
        { class: 'hw-gear-state', 'data-role': 'state' },
        makingLine(env.state, r.gear, env.still),
      ),
    );
  } else if (r.next) {
    facts.append(env.costs(r.next.cost));
    if (state === 'can') {
      next.append(
        h(
          'div',
          { class: 'hw-row' },
          env.button(`gear-${r.gear}`, line('gear.start'), () => env.start(r.gear), true),
          h('span', { class: 'hw-dim' }, line('gear.made.at', { building: benchName(r.next.at) })),
        ),
      );
    } else {
      const why = h(
        'div',
        { class: 'hw-gear-why' },
        h('p', { class: 'hw-why', 'data-role': 'state' }, stateLine(r)),
      );
      const res = state === 'short' ? firstShort(r.next.short) : null;
      if (res) why.append(h('p', { class: 'hw-dim', 'data-role': 'where' }, line(GEAR_WHERE[res])));
      next.append(why);
    }
  }
  el.append(next);
  return el;
}

/** Fill `root` with the gear panel's body. */
export function renderGear(root: HTMLElement, env: GearPanelEnv): void {
  ensureGearStyles();
  const rows = h('div', { class: 'hw-gear-rows' });
  for (const r of gearRows(env.state)) rows.append(row(env, r));
  root.append(
    h('p', { class: 'hw-lead' }, line('gear.panel.lead')),
    h(
      'div',
      { class: 'hw-gear', 'data-gear': '' },
      h(
        'div',
        { class: 'hw-gear-me' },
        wearingPicture(env.state.gear, 250),
        h('small', null, line('gear.panel.wearing')),
      ),
      rows,
    ),
  );
}
