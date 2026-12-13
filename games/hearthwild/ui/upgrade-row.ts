/**
 * One row for one thing that gets better (docs/design/menus.md §3, D-059), drawn the same on
 * every page of the menu and on every place card: a picture and the next step's name; what the
 * step gives, as a number the player feels; what it costs against what the store holds; one
 * line saying who makes it and when, or the one thing in the way; and one button, or "Not yet"
 * in its place. A button is there only when pressing it works.
 *
 * The facts come from `upgradesOf` (rules/hearth/upgrades.ts); this file only words and draws
 * them. Gold marks what is enough. Nothing here is ever frost: short is a hollow ring.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../content/lines';
import {
  BUILDING_NAMES,
  GEAR_NAMES,
  KEEPER_CRAFT,
  KEEPER_NAMES,
  RESOURCE_LABELS,
  RESOURCE_NAMES,
} from '../content/lines/hearth';
import type { UpgradeOpens, UpgradeView } from '../rules/hearth/upgrades';
import { RESOURCES, type ResourceId } from '../rules/types';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The name of the step a row is about: "Bound staff", "Sawmill, level 2", "Nest for Pailican". */
export function upgradeName(view: UpgradeView): string {
  if (view.kind === 'gear' && view.gear) {
    const names: readonly string[] = GEAR_NAMES[view.gear];
    return names[view.level] ?? names[names.length - 1] ?? view.gear;
  }
  if (view.kind === 'building' && view.building) {
    if (view.building === 'nest' && view.keeper) {
      return line('menu.name.nest', { keeper: KEEPER_NAMES[view.keeper] });
    }
    const name = cap(BUILDING_NAMES[view.building]);
    return view.level <= 1
      ? name
      : line('menu.name.building', { Building: name, level: view.level });
  }
  if (view.kind === 'hearth') return line('menu.name.hearth', { level: view.level });
  if (view.kind === 'slot') return line(`menu.name.slot.${view.level}`);
  return line('menu.name.mastery', {
    keeper: view.keeper ? KEEPER_NAMES[view.keeper] : '',
    level: view.level,
  });
}

function opensWord(o: UpgradeOpens): string {
  if (o.what === 'slot') return line(`menu.opens.slot.${o.slots}`);
  return line(`menu.opens.${o.what}`, { building: BUILDING_NAMES[o.building] });
}

/** "a better sawmill, a trough": what a hearth level opens, or '' when it opens nothing named. */
export function opensList(opens: readonly UpgradeOpens[] | undefined): string {
  return (opens ?? []).map(opensWord).join(', ');
}

/** What the step gives: "Strike hits for 14 (now 12)". '' when there is nothing true to say. */
export function upgradeGives(view: UpgradeView, blurb?: string): string {
  const making = view.state === 'making';
  const p = { now: view.now, next: view.next, res: view.res ? RESOURCE_NAMES[view.res][1] : '' };
  switch (view.gives) {
    case 'new':
      if (view.building === 'nest' && view.keeper) {
        return line('menu.gives.nest', { keeper: KEEPER_NAMES[view.keeper] });
      }
      return blurb ?? '';
    case 'hearth': {
      const list = opensList(view.opens);
      return list ? line('menu.opens', { list }) : '';
    }
    case 'slot':
      return line('menu.gives.slot', p);
    case 'mastery':
      return view.keeper ? line('menu.gives.mastery', { craft: KEEPER_CRAFT[view.keeper] }) : '';
    default:
      return line(making ? `menu.gives.${view.gives}.making` : `menu.gives.${view.gives}`, p);
  }
}

/** The row's one line: who makes it and when, or the one thing in the way. */
export function upgradeLine(view: UpgradeView): string {
  const keeper = view.maker ? KEEPER_NAMES[view.maker] : '';
  const when = view.when ? line(`menu.when.${view.when}`) : '';
  const gear = view.kind === 'gear';
  switch (view.state) {
    case 'ready':
      if (gear) {
        if (keeper) return line('menu.made.keeper', { keeper, when });
        return line('menu.made.bench', { place: view.at ? BUILDING_NAMES[view.at] : '', when });
      }
      return keeper
        ? line('menu.built.keeper', { keeper, when })
        : line('menu.built.free', { when });
    case 'making':
      if (gear) {
        return keeper
          ? line('menu.making.keeper', { keeper, when })
          : line('menu.making.bench', { when });
      }
      return keeper ? line('menu.making.building', { keeper, when }) : line('menu.making.waiting');
    case 'short': {
      const m = view.missing;
      if (!m) return '';
      return line('menu.short', {
        n: m.n,
        res: RESOURCE_NAMES[m.res][m.n === 1 ? 0 : 1],
        where: line(`menu.where.${m.res}`),
      });
    }
    case 'locked':
      if (view.needsPlace) {
        return line('menu.locked.place', {
          place: BUILDING_NAMES[view.needsPlace.building],
          level: view.needsPlace.level,
        });
      }
      if (view.bar) {
        return line('menu.locked.rank', {
          level: view.needsRank ?? 0,
          have: view.bar.now,
          need: view.bar.of,
        });
      }
      return line('menu.locked.rankOnly', { level: view.needsRank ?? 0 });
    case 'earned':
      if (view.kind === 'hearth') {
        return line('menu.earned.hearth', { have: view.bar?.now ?? 0, need: view.bar?.of ?? 0 });
      }
      if (view.kind === 'slot') {
        return line('menu.earned.slot', { have: view.bar?.now ?? 0, need: view.bar?.of ?? 0 });
      }
      return line('menu.earned.mastery');
  }
}

export interface UpgradeRowOptions {
  /** The picture at the row's left (the page knows the art). */
  picture?: Node | null;
  /** A small picture for a good, before its numbers. Without it the good is named. */
  resIcon?: (res: ResourceId) => Node | null;
  /** For a new building: what it is for, said where a number would be. */
  blurb?: string;
}

function costChip(view: UpgradeView, res: ResourceId, opts: UpgradeRowOptions): HTMLElement {
  const need = view.cost[res] ?? 0;
  const have = view.have[res] ?? 0;
  const ok = have >= need;
  const icon = opts.resIcon?.(res) ?? null;
  const el = h(
    'span',
    { class: 'hw-up-cost', 'data-res': res, role: 'listitem' },
    icon
      ? h('span', { class: 'hw-up-cost-pic', 'aria-hidden': 'true' }, icon)
      : h('span', { class: 'hw-up-cost-word', 'aria-hidden': 'true' }, RESOURCE_LABELS[res]),
    h('span', { 'aria-hidden': 'true' }, line('menu.have', { have, need })),
    // A gold tick for enough, a hollow ring for not yet. Never the cold colour.
    h('i', { class: 'hw-up-mark', 'aria-hidden': 'true' }),
  );
  if (ok) el.dataset.ok = '';
  el.setAttribute(
    'aria-label',
    line(ok ? 'menu.cost.enough' : 'menu.cost.short', { res: RESOURCE_LABELS[res], have, need }),
  );
  return el;
}

/**
 * The row. `onStart` runs when its button is pressed; the button is there only for a `ready`
 * row. The button carries `data-key` (the view's id), so a frame that draws the page again
 * keeps the focus on it.
 */
export function upgradeRow(
  view: UpgradeView,
  onStart: (view: UpgradeView) => void,
  opts: UpgradeRowOptions = {},
): HTMLElement {
  const name = upgradeName(view);
  const gives = upgradeGives(view, opts.blurb);
  const text = upgradeLine(view);
  const main = h(
    'div',
    { class: 'hw-up-main' },
    h(
      'div',
      { class: 'hw-up-head' },
      h('span', { class: 'hw-up-name' }, name),
      gives ? h('span', { class: 'hw-up-gives' }, gives) : null,
    ),
  );
  const bought = view.state === 'ready' || view.state === 'short' || view.state === 'locked';
  const goods = RESOURCES.filter((res) => (view.cost[res] ?? 0) > 0);
  if (bought && goods.length > 0) {
    main.append(
      h(
        'div',
        { class: 'hw-up-costs', role: 'list', 'aria-label': line('menu.costs') },
        h('span', { class: 'hw-up-costs-word', 'aria-hidden': 'true' }, line('menu.costs')),
        ...goods.map((res) => costChip(view, res, opts)),
      ),
    );
  }
  if (!bought && view.progress !== undefined) {
    const pct = Math.round(Math.max(0, Math.min(1, view.progress)) * 100);
    main.append(
      h('div', { class: 'hw-up-bar', 'aria-hidden': 'true' }, h('i', { style: `width: ${pct}%` })),
    );
  }
  if (text) main.append(h('p', { class: 'hw-up-line' }, text));

  const row = h(
    'div',
    { class: 'hw-up', 'data-up': view.id, 'data-state': view.state, 'data-kind': view.kind },
    opts.picture ? h('div', { class: 'hw-up-pic', 'aria-hidden': 'true' }, opts.picture) : null,
    main,
  );
  if (view.state === 'ready' && view.act) {
    const set = view.act === 'setDown';
    const btn = h(
      'button',
      {
        class: 'tc-button hw-up-start',
        type: 'button',
        'data-variant': 'primary',
        'data-key': view.id,
        'data-act': view.act,
        'aria-label': line(set ? 'menu.setDown.named' : 'menu.start.named', { name }),
      },
      line(set ? 'menu.setDown' : 'menu.start'),
    );
    btn.addEventListener('click', () => onStart(view));
    row.append(h('div', { class: 'hw-up-act' }, btn));
  } else if (view.state === 'short' || view.state === 'locked') {
    row.append(
      h('div', { class: 'hw-up-act' }, h('span', { class: 'hw-up-notyet' }, line('menu.notYet'))),
    );
  }
  return row;
}
