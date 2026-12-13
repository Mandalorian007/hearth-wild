/**
 * The Gear page (docs/design/menus.md §4): two boxes. "You wear" is what the traveller has: the
 * picture, one line a piece with the number it gives, the pack, the blessings carried. Nothing
 * in it can be pressed. "Can be made" is what can be had: one upgrade row a piece, each with
 * one button or one reason. On the road the page is read only: what you wear, and what is
 * being made at home.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { GEAR_DEFS } from '../../../content/gear';
import { line } from '../../../content/lines';
import { BLESSING_NAMES, RESOURCE_NAMES } from '../../../content/lines/hearth';
import type { GameCtx } from '../../../game/ctx';
import { type HearthState, packCapacity, queueUpgrade } from '../../../rules/hearth';
import { gearValue, pageOf, type UpgradeView, upgradesOf } from '../../../rules/hearth/upgrades';
import { GEAR, type GearId } from '../../../rules/types';
import type { FrameHandle, FramePage } from '../../../ui/frame';
import { upgradeRow } from '../../../ui/upgrade-row';
import { gearPicture, wearingPicture } from '../gear/picture';
import { gearName } from '../gear/words';
import { box, icon, type MenuHost, resIcon } from './host';

/** "2 berries, 1 tonic": what is in the pack. */
function packWords(state: HearthState): string {
  const parts: string[] = [];
  const { berries, tonics } = state.pack;
  if (berries > 0) parts.push(`${berries} ${RESOURCE_NAMES.berries[berries === 1 ? 0 : 1]}`);
  if (tonics > 0) parts.push(`${tonics} ${RESOURCE_NAMES.tonics[tonics === 1 ? 0 : 1]}`);
  return parts.join(', ');
}

function piece(gear: GearId, level: number): HTMLElement {
  const row = h(
    'p',
    { class: 'hw-wear-piece', 'data-wear': gear, 'data-level': String(level) },
    h('b', null, gearName(gear, level)),
    h('span', { 'data-role': 'now' }, line(`menu.gear.now.${gear}`, { n: gearValue(gear, level) })),
  );
  if (level >= GEAR_DEFS[gear].length) {
    row.append(h('small', { class: 'hw-wear-best' }, line('menu.gear.best')));
  }
  return row;
}

/** "You wear": the same on the road and at home, and never pressable. */
function wearBox(ctx: GameCtx, state: HearthState, road: boolean): HTMLElement {
  const pieces = h('div', { class: 'hw-wear-pieces' });
  for (const gear of GEAR) pieces.append(piece(gear, state.gear[gear]));
  const more = h('div', { class: 'hw-wear-more' });
  const lines = h('div', { class: 'hw-wear-lines' }, pieces, more);
  const have = state.pack.berries + state.pack.tonics;
  // The pack's food is a thing of the hearth with keepers (D-054): not said before it is true.
  if (!road && (have > 0 || state.keepers.length > 0)) {
    const need = packCapacity(state);
    const p = h(
      'p',
      { class: 'hw-wear-road', 'data-role': 'road' },
      line('menu.gear.road', { have, need }),
    );
    if (have > 0) p.append(h('small', null, ` ${line('menu.gear.inIt')} ${packWords(state)}`));
    more.append(p);
  }
  if (state.keepers.length > 0) {
    const carried = state.loadout.filter((b, i) => b && i < state.slots);
    const row = h('div', { class: 'hw-wear-bless', 'data-role': 'blessings' });
    if (carried.length === 0) {
      row.append(h('span', { class: 'hw-pg-dim' }, line('menu.gear.blessings.none')));
    } else {
      row.append(h('b', null, line('menu.gear.blessings')));
      for (const b of carried) {
        if (!b) continue;
        row.append(
          h(
            'span',
            { class: 'hw-wear-blessing' },
            icon(ctx, `blessing:${b}`, 36),
            BLESSING_NAMES[b],
          ),
        );
      }
    }
    more.append(row);
  }
  more.append(h('p', { class: 'hw-pg-dim', 'data-role': 'flame' }, line('menu.gear.flame')));
  // Whatever is worn or lent can be tried at once, on the same buttons as the road.
  more.append(h('p', { class: 'hw-pg-dim', 'data-role': 'try' }, line('menu.gear.try')));
  return box(
    'wear',
    line('menu.gear.wear'),
    h(
      'div',
      { class: 'hw-wear' },
      h('div', { class: 'hw-wear-pic' }, wearingPicture(state.gear, 190)),
      lines,
    ),
  );
}

/** With the clock waiting (the opening, the road), the only true "when" is the homecoming. */
function atRest(view: UpgradeView): UpgradeView {
  if (view.when === undefined) return view;
  return { ...view, when: 'home', maker: view.state === 'making' ? null : view.maker };
}

const gearViews = (state: HearthState): UpgradeView[] =>
  upgradesOf(state).filter((v) => pageOf(v) === 'gear');

/** The row's picture: the piece as it will be. */
const pictureOf = (view: UpgradeView): Node | null =>
  view.gear ? gearPicture(view.gear, view.level, 84) : null;

export function gearPage(ctx: GameCtx, host: MenuHost, menu: () => FrameHandle): FramePage {
  const state = host.state();
  const still = host.still();
  const views = gearViews(state);
  const start = (view: UpgradeView): void => {
    if (!view.gear) return;
    const r = queueUpgrade(host.state(), view.gear);
    if (!r.ok) {
      ctx.sfx('deny');
    } else {
      // The row itself turns to "being made": no second line under the page.
      ctx.sfx('buildKnock');
      host.changed();
    }
    menu().refresh();
    ctx.panels.book?.retab();
  };
  const make = box('make', line('menu.gear.make'));
  if (views.length === 0) {
    make.append(h('p', { class: 'hw-pg-dim', 'data-role': 'none' }, line('menu.gear.none')));
  }
  for (const view of views) {
    make.append(
      upgradeRow(still ? atRest(view) : view, start, {
        picture: pictureOf(view),
        resIcon: resIcon(ctx),
      }),
    );
  }
  return {
    body: h(
      'div',
      { class: 'hw-pg hw-pg-gear', 'data-page': 'gear' },
      wearBox(ctx, state, false),
      make,
    ),
  };
}

/** The road's Gear page: what you wear, and what is being made at home. No button. */
export function roadGearPage(ctx: GameCtx, state: HearthState): FramePage {
  const body = h(
    'div',
    { class: 'hw-pg hw-pg-gear', 'data-page': 'gear', 'data-road': '' },
    wearBox(ctx, state, true),
  );
  const making = gearViews(state).filter((v) => v.state === 'making');
  if (making.length > 0) {
    const made = box('making', line('menu.gear.beingMade'));
    for (const view of making) {
      made.append(upgradeRow(atRest(view), () => {}, { picture: pictureOf(view) }));
    }
    body.append(made);
  }
  return { body };
}
