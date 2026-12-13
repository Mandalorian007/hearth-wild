/**
 * The hands, as the HUD shows them: Strike, Sidestep and the four blessing slots, with their
 * keys, cooldown sweeps and tags. The road's own markup and classes (`.hwx-bar`, `.hwx-slot`:
 * styled by the expedition stylesheet, mirrored by the touch buttons), built from the same
 * state, so the slots look and behave the same wherever the kit is in hand.
 *
 * Every write is cached: a quiet frame touches nothing.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { blessingName } from '../../content/lines/ui';
import type { Action } from '../../game/actions';
import type { GameCtx } from '../../game/ctx';
import type { Traveller } from '../../rules/combat';
import { MAX_SLOTS } from '../../rules/types';
import { keyGlyph } from '../../ui/kit';
import { ensureSceneStyles } from '../expedition/styles';

export const SLOT_ACTIONS: readonly Action[] = ['blessing1', 'blessing2', 'blessing3', 'blessing4'];

interface SlotEl {
  root: HTMLElement;
  tag: HTMLElement;
  state: string;
  dimmed: boolean;
  cd: number;
}

function setAttr(el: HTMLElement, name: string, on: boolean): void {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

export class ActionBar {
  readonly el = h('div', { class: 'hwx-bar', role: 'group' });
  private slots: SlotEl[] = [];
  private sidestep: SlotEl | null = null;
  /** What the bar was last built for: rebuilt only when the carried blessings change. */
  private built = '';

  constructor(private readonly ctx: GameCtx) {
    ensureSceneStyles(document);
  }

  /**
   * Build (or rebuild) the slots for what the traveller carries. Cheap when nothing changed.
   * `shut` false: draw only the slots that are open (the hearth, D-054).
   */
  fit(t: Traveller, shut = true): void {
    let key = `${shut ? 's' : 'o'}${t.slots.length}`;
    for (let i = 0; i < t.slots.length; i++) key += `,${t.slots[i]?.blessing ?? '-'}`;
    if (key === this.built) return;
    this.built = key;
    const ctx = this.ctx;
    const art = ctx.art;
    this.slots = [];
    this.el.replaceChildren();
    this.el.append(this.act('strike', line('expedition.action.strike')).root);
    this.sidestep = this.act('sidestep', line('expedition.action.sidestep'));
    this.el.append(this.sidestep.root);
    const slots = t.slots;
    const row = h('div', { class: 'hwx-row' });
    let carried = 0;
    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = slots[i] ?? null;
      const open = i < slots.length;
      // Nothing is shown before it works (D-054): where the caller says so, a slot the hearth
      // has not opened is not drawn at all.
      if (!open && !shut) continue;
      const tag = h('span', { class: 'hwx-slot-tag', 'data-hide': '' });
      const root = h(
        'div',
        { class: 'hwx-slot', 'data-kind': 'blessing', 'data-slot': String(i) },
        slot
          ? art
            ? h('img', { src: art.iconUrl(`blessing:${slot.blessing}`, 152), alt: '' })
            : h('span')
          : h(
              'span',
              { class: 'hwx-slot-word' },
              line(open ? 'expedition.slot.empty.word' : 'expedition.slot.shut.word'),
            ),
        h('span', { class: 'hwx-sweep' }),
        tag,
      );
      if (open) root.append(keyGlyph(ctx, SLOT_ACTIONS[i]!));
      else root.dataset.state = 'shut';
      root.title = slot
        ? line(blessingName(slot.blessing))
        : line(open ? 'expedition.slot.empty' : 'expedition.slot.shut');
      root.setAttribute('aria-label', root.title);
      if (slot) {
        root.dataset.blessing = slot.blessing;
        carried++;
      }
      row.append(root);
      if (open) this.slots.push({ root, tag, state: '', dimmed: false, cd: -1 });
    }
    const blessings = h(
      'div',
      { class: 'hwx-blessings', role: 'group' },
      h(
        'span',
        { class: 'hwx-blessings-label' },
        line(carried > 0 ? 'expedition.slots' : 'expedition.slots.none'),
      ),
      row,
    );
    blessings.dataset.carried = String(carried);
    blessings.dataset.open = String(slots.length);
    blessings.hidden = !shut && slots.length === 0;
    this.el.append(blessings);
  }

  private act(action: Action, word: string): SlotEl {
    const root = h(
      'div',
      { class: 'hwx-slot', 'data-kind': 'act', 'data-act': action },
      h('span', { class: 'hwx-slot-word' }, word),
      h('span', { class: 'hwx-sweep' }),
      keyGlyph(this.ctx, action),
    );
    return { root, tag: root, state: '', dimmed: false, cd: -1 };
  }

  /**
   * Ready, cooling (a sweep) or active, from the traveller as the rules have them now. Call
   * `fit` first, and again whenever what is carried may have changed.
   */
  update(t: Traveller): void {
    for (let i = 0; i < this.slots.length; i++) {
      const el = this.slots[i]!;
      const slot = t.slots[i];
      let state = 'empty';
      let cd = 0;
      const dimmed = !!slot?.dimmed;
      if (slot) {
        const up = slot.blessing === 'stoneSkin' && t.shieldHits > 0;
        if (up) state = 'active';
        else if (slot.cooldown > 0) {
          state = 'cooling';
          cd = Math.ceil((slot.cooldown / Math.max(0.01, slot.cooldownMax)) * 48) / 48;
        } else state = 'ready';
      }
      if (state !== el.state || dimmed !== el.dimmed) {
        el.state = state;
        el.dimmed = dimmed;
        el.root.dataset.state = state;
        setAttr(el.root, 'data-dimmed', dimmed);
        const word =
          state === 'active'
            ? line('expedition.slot.active')
            : dimmed
              ? line('ui.hud.blessingDimmed')
              : '';
        el.tag.textContent = word;
        setAttr(el.tag, 'data-hide', word === '');
      }
      if (cd !== el.cd) {
        el.cd = cd;
        el.root.style.setProperty('--cd', String(cd));
      }
    }
    const side = this.sidestep;
    if (!side) return;
    const sc =
      t.sidestepCooldown > 0
        ? Math.ceil((t.sidestepCooldown / Math.max(0.01, t.sidestepCooldownMax)) * 24) / 24
        : 0;
    if (sc !== side.cd) {
      side.cd = sc;
      side.root.style.setProperty('--cd', String(sc));
    }
  }
}
