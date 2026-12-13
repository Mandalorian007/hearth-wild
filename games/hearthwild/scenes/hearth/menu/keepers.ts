/**
 * The Keepers page (docs/design/menus.md §2): one row a keeper, each row one button that opens
 * that keeper's place. Its picture and name, what it is doing, how it is (in gold when it needs
 * something), and its mastery as a small bar. Work is chosen at the place, never here.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../../content/lines';
import { hearthLine, KEEPER_NAMES } from '../../../content/lines/hearth';
import type { GameCtx } from '../../../game/ctx';
import { ledgerRows } from '../../../rules/hearth';
import type { FramePage } from '../../../ui/frame';
import { bar, box, icon, type MenuHost } from './host';

export function keepersPage(ctx: GameCtx, host: MenuHost): FramePage {
  const state = host.state();
  const open = host.openKeeper;
  const list = box('keepers', null);
  for (const row of ledgerRows(state)) {
    const id = row.keeper;
    const how = h('span', { class: 'hw-kp-how' }, hearthLine(row.state.id, row.state.params));
    if (row.fix) how.dataset.need = '';
    const mastery = h(
      'span',
      {
        class: 'hw-kp-mastery',
        role: 'img',
        'aria-label': line('menu.keepers.mastery', { level: row.blessing.tier }),
      },
      bar(row.skillProgress),
    );
    const parts = [
      h('span', { class: 'hw-kp-pic', 'aria-hidden': 'true' }, icon(ctx, `keeper:${id}`, 60)),
      h('b', { class: 'hw-kp-name' }, KEEPER_NAMES[id]),
      h(
        'span',
        { class: 'hw-kp-doing' },
        host.doing(id, hearthLine(row.doing.id, row.doing.params)),
      ),
      how,
      mastery,
    ];
    if (open) {
      const btn = h(
        'button',
        {
          class: 'tc-button hw-kp',
          type: 'button',
          'data-variant': 'ghost',
          'data-key': `keeper:${id}`,
          'data-keeper': id,
        },
        ...parts,
        h('span', { class: 'hw-kp-go', 'aria-hidden': 'true' }, '›'),
      );
      btn.addEventListener('click', () => open.call(host, id));
      list.append(btn);
    } else {
      list.append(h('div', { class: 'hw-kp', 'data-keeper': id }, ...parts));
    }
  }
  const body = h('div', { class: 'hw-pg hw-pg-keepers', 'data-page': 'keepers' }, list);
  if (open) {
    body.append(h('p', { class: 'hw-pg-dim', 'data-role': 'note' }, line('menu.keepers.note')));
  }
  return { body };
}
