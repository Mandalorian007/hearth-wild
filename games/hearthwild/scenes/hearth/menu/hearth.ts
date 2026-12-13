/**
 * The Hearth page (docs/design/menus.md §2): the hearth's level and what the next one opens;
 * the blessings carried and the ones waiting here, each with one button; the next blessing
 * slot; and "Rest until morning" in the foot.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { SLOT_RANKS } from '../../../content/hearth';
import { line } from '../../../content/lines';
import { BLESSING_NAMES, KEEPER_NAMES } from '../../../content/lines/hearth';
import { blessingBlurb } from '../../../content/lines/ui';
import type { GameCtx } from '../../../game/ctx';
import { type HearthState, setLoadout } from '../../../rules/hearth';
import { upgradesOf } from '../../../rules/hearth/upgrades';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  KEEPER_OF_BLESSING,
  MAX_SLOTS,
} from '../../../rules/types';
import type { FrameHandle, FramePage } from '../../../ui/frame';
import { upgradeRow } from '../../../ui/upgrade-row';
import { box, icon, type MenuHost } from './host';

/** The blessings carried, in slot order (only the slots that are open count). */
const carriedOf = (state: HearthState): BlessingId[] =>
  state.loadout.filter((b, i): b is BlessingId => b !== null && i < state.slots);

function roomLine(state: HearthState): string {
  const n = state.slots;
  let text = n === 1 ? line('menu.hearth.room.1') : line('menu.hearth.room', { n });
  const level = SLOT_RANKS[n - 1];
  if (n < MAX_SLOTS && level !== undefined) {
    text += ` ${line(`menu.hearth.room.next.${n + 1}`, { level })}`;
  }
  return text;
}

export function hearthPage(ctx: GameCtx, host: MenuHost, menu: () => FrameHandle): FramePage {
  const state = host.state();
  const views = upgradesOf(state);
  const body = h('div', { class: 'hw-pg hw-pg-hearth', 'data-page': 'hearth' });

  // What you have: the level. What comes next: its own row, filled by warmth, never bought.
  const next = views.find((v) => v.kind === 'hearth');
  const level = box('level', null);
  level.append(
    h(
      'p',
      { class: 'hw-hearth-level', 'data-role': 'level' },
      line('menu.hearth.level', { level: state.rank }),
    ),
  );
  if (next) level.append(upgradeRow(next, () => {}, { picture: icon(ctx, 'building:hearth', 84) }));
  else level.append(h('p', { class: 'hw-pg-dim', 'data-role': 'top' }, line('menu.hearth.top')));
  body.append(level);

  if (state.keepers.length > 0) {
    const carried = carriedOf(state);
    const put = (list: (BlessingId | null)[]): void => {
      const r = setLoadout(host.state(), list);
      if (r.ok) {
        ctx.sfx('chip');
        host.changed();
      } else {
        ctx.sfx('deny');
      }
      menu().refresh();
      ctx.panels.book?.retab();
    };
    const row = (b: BlessingId, has: boolean, free: boolean): HTMLElement => {
      const name = BLESSING_NAMES[b];
      const el = h(
        'div',
        { class: 'hw-bl', 'data-blessing': b },
        h('span', { class: 'hw-bl-pic', 'aria-hidden': 'true' }, icon(ctx, `blessing:${b}`, 64)),
        h(
          'div',
          { class: 'hw-bl-main' },
          h(
            'div',
            { class: 'hw-bl-head' },
            h('b', { class: 'hw-bl-name' }, name),
            h(
              'span',
              { class: 'hw-bl-from' },
              line('menu.hearth.from', { keeper: KEEPER_NAMES[KEEPER_OF_BLESSING[b]] }),
            ),
          ),
          h('p', { class: 'hw-up-line' }, line(blessingBlurb(b))),
        ),
      );
      if (has) el.dataset.carried = '';
      if (has || free) {
        const btn = h(
          'button',
          {
            class: 'tc-button hw-bl-act',
            type: 'button',
            'data-variant': has ? 'ghost' : 'primary',
            'data-key': `blessing:${b}`,
            'data-act': has ? 'setDown' : 'carry',
            'aria-label': line(has ? 'menu.hearth.setDown.named' : 'menu.hearth.carry.named', {
              name,
            }),
          },
          line(has ? 'menu.hearth.setDown' : 'menu.hearth.carry'),
        );
        btn.addEventListener('click', () => {
          const now = host.state();
          const list = now.loadout.slice();
          if (has) {
            const i = list.indexOf(b);
            if (i >= 0) list[i] = null;
          } else {
            let i = 0;
            while (i < now.slots && list[i]) i += 1;
            if (i >= now.slots) {
              ctx.sfx('deny');
              return;
            }
            list[i] = b;
          }
          put(list);
        });
        el.append(h('div', { class: 'hw-up-act' }, btn));
      }
      return el;
    };

    const have = box('carried', line('menu.hearth.carried'));
    if (carried.length === 0) {
      have.append(h('p', { class: 'hw-pg-dim' }, line('menu.hearth.carried.none')));
    }
    for (const b of carried) have.append(row(b, true, false));
    body.append(have);

    const free = carried.length < state.slots;
    const rest = state.keepers
      .map((k) => BLESSING_OF_KEEPER[k.id])
      .filter((b) => !carried.includes(b));
    const waiting = box('waiting', rest.length > 0 ? line('menu.hearth.waiting') : null);
    for (const b of rest) waiting.append(row(b, false, free));
    // How many can be carried, and when one more: said once, where "Carry" would be.
    waiting.append(h('p', { class: 'hw-pg-dim', 'data-role': 'room' }, roomLine(state)));
    body.append(waiting);

    const slot = views.find((v) => v.kind === 'slot');
    if (slot)
      body.append(
        box(
          'slot',
          null,
          upgradeRow(slot, () => {}),
        ),
      );
  }

  const page: FramePage = { body };
  const rest = host.rest;
  if (rest && !host.still()) {
    const btn = h(
      'button',
      {
        class: 'tc-button',
        type: 'button',
        'data-variant': 'primary',
        'data-action': 'rest',
        'data-key': 'rest',
      },
      line('menu.hearth.rest'),
    );
    btn.addEventListener('click', () => {
      menu().close();
      rest.call(host);
    });
    page.foot = [btn];
  }
  return page;
}
