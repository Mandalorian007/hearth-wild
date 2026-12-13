/**
 * The line that is always on screen while a piece is being made (craft-r7, D-049.5): a small
 * picture of the piece and "Bound staff: ready when you come home", under the objective chip.
 *
 * It is a plain row in the HUD's goal column, added here so the HUD file is not touched. Updated
 * at the HUD's cadence; the DOM is written only when the words change.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../../content/lines';
import type { HearthState } from '../../../rules/hearth';
import { gearProgress, gearSecondsLeft, gearWhen } from '../../../rules/hearth';
import { GEAR, type GearId } from '../../../rules/types';
import { gearPicture } from './picture';
import { gearName, whenWords } from './words';

const WHEN = ['minute1', 'minute2', 'nightfall', 'morning', 'tomorrow'] as const;

export class GearChip {
  readonly el: HTMLElement;
  private readonly art: HTMLElement;
  private readonly text: HTMLElement;
  private readonly bar: HTMLElement;
  private sig = -1;
  private fill = -1;

  /** `root`: the hearth HUD's screen. The chip is the first line of the news box. */
  constructor(root: HTMLElement) {
    this.art = h('span', { class: 'hw-gearchip-art' });
    this.text = h('span', { class: 'hw-gearchip-text' });
    this.bar = h('span', { class: 'hw-bar' }, h('i'));
    this.el = h(
      'div',
      { class: 'hw-gearchip', role: 'status', 'data-gear-making': '' },
      this.art,
      h('span', { class: 'hw-gearchip-body' }, this.text, this.bar),
    );
    this.el.hidden = true;
    // Its place is the news box, first (menus.md §6).
    const news = root.querySelector('.hw-hearth-news');
    if (news) news.prepend(this.el);
    else root.append(this.el);
  }

  /** `still`: the clock is not running (the opening), so the piece is ready "when you come home". */
  update(state: HearthState, still: boolean): void {
    let gear: GearId | null = null;
    for (let i = 0; i < GEAR.length; i++) {
      if (gearProgress(state, GEAR[i]!) >= 0) {
        gear = GEAR[i]!;
        break;
      }
    }
    if (gear === null) {
      if (this.sig !== 0) {
        this.sig = 0;
        this.el.hidden = true;
        this.el.dataset.gearMaking = '';
      }
      return;
    }
    const level = state.gear[gear] + 1;
    const when = still
      ? 9
      : WHEN.indexOf(gearWhen(state, Math.max(0, gearSecondsLeft(state, gear))));
    const sig = 1 + GEAR.indexOf(gear) * 100 + level * 10 + when;
    if (this.sig !== sig) {
      this.sig = sig;
      this.el.hidden = false;
      this.el.dataset.gearMaking = gear;
      this.el.dataset.when = still ? 'home' : WHEN[when]!;
      this.text.textContent = line('gear.chip.making', {
        gear: gearName(gear, level),
        when: whenWords(state, gear, still),
      });
      this.art.replaceChildren(gearPicture(gear, level, 56));
    }
    const fill = Math.round(gearProgress(state, gear) * 50);
    if (fill !== this.fill) {
      this.fill = fill;
      this.bar.style.setProperty('--v', String(fill / 50));
    }
  }
}
