/**
 * The Plans page (docs/design/menus.md §2): what can be built, what standing can be made
 * better, and what is going up. Every row is the one upgrade row. "Set it down" closes the
 * book and goes to choose where the building stands; "Start it" pays and leaves it to the
 * hearth.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../../content/lines';
import { PLAN_BLURBS } from '../../../content/lines/hearth';
import type { GameCtx } from '../../../game/ctx';
import { upgradeBuilding } from '../../../rules/hearth';
import { pageOf, type UpgradeView, upgradesOf } from '../../../rules/hearth/upgrades';
import type { FrameHandle, FramePage } from '../../../ui/frame';
import { upgradeRow } from '../../../ui/upgrade-row';
import { box, icon, type MenuHost, resIcon } from './host';

export function plansPage(ctx: GameCtx, host: MenuHost, menu: () => FrameHandle): FramePage {
  const views = upgradesOf(host.state()).filter((v) => pageOf(v) === 'plans');
  const start = (view: UpgradeView): void => {
    if (view.act === 'setDown') {
      if (!view.building) return;
      // A different act: the player chooses where. The book steps aside for the meadow.
      menu().close();
      host.startPlacing(view.building);
      return;
    }
    if (view.placeUid === undefined) return;
    const r = upgradeBuilding(host.state(), view.placeUid);
    if (r.ok) {
      ctx.sfx('buildKnock');
      host.changed();
    } else {
      ctx.sfx('deny');
    }
    menu().refresh();
    ctx.panels.book?.retab();
  };
  const row = (view: UpgradeView): HTMLElement =>
    upgradeRow(view, start, {
      picture: view.building ? icon(ctx, `building:${view.building}`, 84) : null,
      resIcon: resIcon(ctx),
      blurb: view.building ? PLAN_BLURBS[view.building] : undefined,
    });
  const body = h('div', { class: 'hw-pg hw-pg-plans', 'data-page': 'plans' });
  const groups: [string, string, UpgradeView[]][] = [
    [
      'build',
      line('menu.plans.build'),
      views.filter((v) => v.state !== 'making' && v.id.startsWith('plan:')),
    ],
    [
      'better',
      line('menu.plans.better'),
      views.filter((v) => v.state !== 'making' && !v.id.startsWith('plan:')),
    ],
    ['goingUp', line('menu.plans.goingUp'), views.filter((v) => v.state === 'making')],
  ];
  for (const [id, heading, list] of groups) {
    if (list.length === 0) continue;
    const group = box(id, heading);
    for (const view of list) group.append(row(view));
    body.append(group);
  }
  if (views.length === 0) {
    body.append(h('p', { class: 'hw-pg-dim', 'data-role': 'none' }, line('menu.plans.none')));
  }
  return { body };
}
